import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BattleHud } from './components/BattleHud';
import { MatchHistoryScreen } from './components/MatchHistoryScreen';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { UpgradeShop } from './components/UpgradeShop';
import type { AppSettings } from './config/appDefaults';
import { getGenreForStage, soundFx } from './game/audio';
import { preloadStageBackground } from './game/backgrounds';
import {
  ARROW_TYPE_MAP,
  BASE_UPGRADE_CAP,
  COSMETIC_THEME_MAP,
  MAX_CAMPAIGN_STAGE,
  PLAYER_UNITS,
  PLAYER_UNIT_MAP,
  SECRET_UPGRADE_CAP,
  SPECIAL_POWER_MAP,
  getUpgradeCost,
} from './game/data';
import { CartoonWarsEngine } from './game/engine';
import { computeViewport, renderBattleCanvas } from './game/renderer';
import {
  appendMatchRecord,
  clearMatchHistory,
  loadFeedbackReports,
  loadMatchHistory,
  loadProgress,
  loadSettings,
  resetProgress,
  saveFeedbackReports,
  saveProgress,
  saveSettings,
} from './game/storage';
import type {
  ArrowTypeId,
  BattleHudSnapshot,
  BattleResult,
  CosmeticThemeId,
  DifficultyId,
  FeedbackReport,
  GameMode,
  MatchRecord,
  PlayerUnitId,
  SaveProgress,
  ScreenMode,
  SpecialPowerId,
} from './game/types';

export const App: React.FC = () => {
  const [screen, setScreen] = useState<ScreenMode>('title');
  const [progress, setProgress] = useState<SaveProgress>(() => loadProgress());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [reports, setReports] = useState<FeedbackReport[]>(() => loadFeedbackReports());
  const [matchHistory, setMatchHistory] = useState<MatchRecord[]>(() => loadMatchHistory());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [previewTheme, setPreviewTheme] = useState<CosmeticThemeId | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CartoonWarsEngine | null>(null);
  const keysHeldRef = useRef<Set<string>>(new Set());
  const pointerDownRef = useRef(false);
  const meteorHoverRef = useRef<number | null>(null);
  const lastBattleModeRef = useRef<{ mode: GameMode; stage: number }>({ mode: 'campaign', stage: 1 });

  const handleBattleEnd = useCallback((result: BattleResult) => {
    setProgress((prev) => {
      const next: SaveProgress = {
        ...prev,
        gold: prev.gold + result.goldEarned,
        highestStageCleared:
          result.outcome === 'victory' && result.mode === 'campaign'
            ? Math.max(prev.highestStageCleared, result.stage)
            : prev.highestStageCleared,
        selectedStage:
          result.outcome === 'victory' && result.mode === 'campaign'
            ? Math.min(MAX_CAMPAIGN_STAGE, Math.max(prev.selectedStage, result.stage + 1))
            : prev.selectedStage,
        bestEndlessWave:
          result.mode === 'endless'
            ? Math.max(prev.bestEndlessWave, result.endlessWave)
            : prev.bestEndlessWave,
        stats: {
          totalKills: prev.stats.totalKills + result.kills,
          totalVictories: prev.stats.totalVictories + (result.outcome === 'victory' ? 1 : 0),
          totalBossesDefeated: prev.stats.totalBossesDefeated + result.stats.bossesDefeated,
        },
      };
      saveProgress(next);
      return next;
    });

    const record: MatchRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      playedAt: new Date().toISOString(),
      outcome: result.outcome,
      mode: result.mode,
      stage: result.stage,
      endlessWave: result.endlessWave,
      stageName: result.stageName,
      difficulty: result.difficulty,
      elapsedSec: result.elapsedSec,
      goldEarned: result.goldEarned,
      killGold: result.killGold,
      stageBonus: result.stageBonus,
      hpBonus: result.hpBonus,
      timeBonus: result.timeBonus,
      stats: result.stats,
    };
    setMatchHistory((prev) => appendMatchRecord(record, prev));
  }, []);

  const handleSecretUnlock = useCallback(() => {
    setProgress((prev) => {
      if (prev.secretUnlocked) return prev;
      const next: SaveProgress = {
        ...prev,
        secretUnlocked: true,
        secretTabSeen: false,
      };
      saveProgress(next);
      return next;
    });
    if (engineRef.current) {
      setHud(engineRef.current.getHudSnapshot());
    }
  }, []);

  const handleMarkSecretTabSeen = useCallback(() => {
    setProgress((prev) => {
      if (!prev.secretUnlocked || prev.secretTabSeen) return prev;
      const next: SaveProgress = { ...prev, secretTabSeen: true };
      saveProgress(next);
      return next;
    });
  }, []);

  if (!engineRef.current) {
    const eng = new CartoonWarsEngine(progress, handleBattleEnd, handleSecretUnlock);
    eng.startTitleSkirmish();
    engineRef.current = eng;
  }

  const [hud, setHud] = useState<BattleHudSnapshot>(() => engineRef.current!.getHudSnapshot());

  // Sync audio & music enabled
  useEffect(() => {
    soundFx.setEnabled(settings.soundEnabled);
    soundFx.setMusicEnabled(settings.musicEnabled);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveProgress(progress);
    engineRef.current?.updateProgressRef(progress);
    preloadStageBackground(progress.selectedStage);
    preloadStageBackground(Math.min(MAX_CAMPAIGN_STAGE, progress.selectedStage + 1));
    if (screen !== 'battle' && engineRef.current) {
      engineRef.current.stage = progress.selectedStage;
    }
  }, [progress, screen]);

  // Dynamic multi-genre background music controller
  const effectiveBattleStage = hud.mode === 'endless' ? hud.endlessWave : hud.stage;
  const hasBossActive = Boolean(hud.bossActive);
  useEffect(() => {
    if (screen !== 'battle') {
      soundFx.setMusicGenre('title');
    } else if (hasBossActive) {
      soundFx.setMusicGenre('boss');
    } else {
      soundFx.setMusicGenre(getGenreForStage(effectiveBattleStage));
    }
    if (screen === 'battle') {
      preloadStageBackground(effectiveBattleStage);
      preloadStageBackground(effectiveBattleStage + 1);
    }
  }, [screen, effectiveBattleStage, hasBossActive]);

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const unlock = () => soundFx.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const activeThemeId: CosmeticThemeId = previewTheme ?? progress.selectedTheme;

  // Main 60fps requestAnimationFrame loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const eng = engineRef.current!;
      const keys = keysHeldRef.current;

      if (screen === 'battle' && !settingsOpen && !eng.paused) {
        if (keys.has('ArrowLeft') || keys.has('KeyA')) {
          eng.panCamera(-680 * dt);
        }
        if (keys.has('ArrowRight') || keys.has('KeyD')) {
          eng.panCamera(680 * dt);
        }
        if (keys.has('Space') && !eng.targetingMeteor) {
          eng.fireBow();
        }
      }

      if (!settingsOpen || screen !== 'battle') {
        eng.step(dt);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.max(1, Math.round(rect.width * dpr));
        const h = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderBattleCanvas(ctx, eng, activeThemeId, rect.width, rect.height, now / 1000, meteorHoverRef.current);
          ctx.restore();
        }
      }

      hudAccum += dt;
      if (screen === 'battle' && hudAccum >= 0.06) {
        hudAccum = 0;
        setHud(eng.getHudSnapshot());
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [screen, settingsOpen, activeThemeId]);

  // Keyboard shortcuts during battle
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (settingsOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      keysHeldRef.current.add(e.code);

      if (screen !== 'battle') return;
      const eng = engineRef.current!;
      if (eng.secretUnlockPopupOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!eng.targetingMeteor) eng.fireBow();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (eng.targetingMeteor) {
          eng.cancelMeteorTargeting();
        } else if (!eng.result) {
          eng.togglePause();
          setHud(eng.getHudSnapshot());
        }
      } else if (e.key >= '1' && e.key <= '8') {
        const idx = Number(e.key) - 1;
        const unit = PLAYER_UNITS[idx];
        if (unit) {
          eng.summonUnit(unit.id);
          setHud(eng.getHudSnapshot());
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [screen, settingsOpen]);

  // Canvas pointer helpers (tap/drag to aim & release to fire bow; or tap to drop Meteor Strike)
  const screenToWorld = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    const eng = engineRef.current;
    if (!canvas || !eng) return null;
    const rect = canvas.getBoundingClientRect();
    const vp = computeViewport(rect.width, rect.height);
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return {
      x: (localX - vp.offsetX) / vp.scale + eng.cameraX,
      y: (localY - vp.offsetY) / vp.scale,
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (screen !== 'battle' || settingsOpen) return;
    const eng = engineRef.current!;
    if (eng.paused || eng.result) return;
    const world = screenToWorld(e.clientX, e.clientY);
    if (!world) return;

    if (eng.targetingMeteor) {
      eng.triggerSpecialPower('meteor', world.x);
      meteorHoverRef.current = null;
      setHud(eng.getHudSnapshot());
      return;
    }

    pointerDownRef.current = true;
    (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
    eng.updateAim(world.x, world.y, true);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (screen !== 'battle' || settingsOpen) return;
    const eng = engineRef.current!;
    const world = screenToWorld(e.clientX, e.clientY);
    if (!world) return;

    if (eng.targetingMeteor) {
      meteorHoverRef.current = world.x;
      return;
    }

    if (pointerDownRef.current) {
      eng.updateAim(world.x, world.y, true);
    } else if (e.pointerType === 'mouse') {
      // Desktop hover updates bow angle subtly so Spacebar shoots toward cursor
      eng.updateAim(world.x, world.y, false);
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointerDownRef.current) return;
    pointerDownRef.current = false;
    const eng = engineRef.current!;
    const world = screenToWorld(e.clientX, e.clientY);
    if (world && !eng.paused && !eng.result) {
      eng.fireBow(world.x, world.y);
      setHud(eng.getHudSnapshot());
    }
    eng.aim.active = false;
  };

  // Screen transitions
  const startBattle = (mode: GameMode, stage: number) => {
    soundFx.unlock();
    setPreviewTheme(null);
    lastBattleModeRef.current = { mode, stage };
    if (mode === 'campaign') {
      setProgress((prev) => ({ ...prev, selectedStage: stage }));
    }
    const eng = engineRef.current!;
    eng.startBattle(mode, stage);
    setHud(eng.getHudSnapshot());
    setScreen('battle');
  };

  const returnToTitle = () => {
    setPreviewTheme(null);
    engineRef.current?.startTitleSkirmish();
    setScreen('title');
  };

  const openShop = () => {
    engineRef.current?.startTitleSkirmish();
    setScreen('shop');
  };

  const openHistory = () => {
    engineRef.current?.startTitleSkirmish();
    setScreen('history');
  };

  // Upgrade Shop actions
  const spendGoldAndUpdate = (cost: number, updater: (prev: SaveProgress) => SaveProgress) => {
    setProgress((prev) => {
      if (prev.gold < cost) return prev;
      soundFx.playShopBuy();
      return updater({ ...prev, gold: prev.gold - cost });
    });
  };

  const resolveAllowedCap = (requestedMax?: number) => {
    const cap = requestedMax ?? BASE_UPGRADE_CAP;
    return progress.secretUnlocked ? Math.min(SECRET_UPGRADE_CAP, cap) : Math.min(BASE_UPGRADE_CAP, cap);
  };

  const handleUpgradeCastle = (maxLevel?: number) => {
    const cap = resolveAllowedCap(maxLevel);
    if (progress.castleHpLevel >= cap) return;
    const cost = getUpgradeCost(65, progress.castleHpLevel);
    spendGoldAndUpdate(cost, (p) => ({ ...p, castleHpLevel: p.castleHpLevel + 1 }));
  };

  const handleUpgradeMana = (maxLevel?: number) => {
    const cap = resolveAllowedCap(maxLevel);
    if (progress.manaEconLevel >= cap) return;
    const cost = getUpgradeCost(75, progress.manaEconLevel);
    spendGoldAndUpdate(cost, (p) => ({ ...p, manaEconLevel: p.manaEconLevel + 1 }));
  };

  const handleUpgradeBowDmg = (maxLevel?: number) => {
    const cap = resolveAllowedCap(maxLevel);
    if (progress.bowDamageLevel >= cap) return;
    const cost = getUpgradeCost(60, progress.bowDamageLevel);
    spendGoldAndUpdate(cost, (p) => ({ ...p, bowDamageLevel: p.bowDamageLevel + 1 }));
  };

  const handleUpgradeBowReload = (maxLevel?: number) => {
    const cap = resolveAllowedCap(maxLevel);
    if (progress.bowReloadLevel >= cap) return;
    const cost = getUpgradeCost(70, progress.bowReloadLevel);
    spendGoldAndUpdate(cost, (p) => ({ ...p, bowReloadLevel: p.bowReloadLevel + 1 }));
  };

  const handleUnlockUnit = (id: PlayerUnitId) => {
    const def = PLAYER_UNIT_MAP[id];
    if (progress.unlockedUnits.includes(id)) return;
    spendGoldAndUpdate(def.unlockCost, (p) => ({
      ...p,
      unlockedUnits: [...p.unlockedUnits, id],
    }));
  };

  const handleUpgradeUnit = (id: PlayerUnitId, maxLevel?: number) => {
    const def = PLAYER_UNIT_MAP[id];
    const lv = progress.unitLevels[id] ?? 1;
    const cap = resolveAllowedCap(maxLevel);
    if (lv >= cap) return;
    const cost = getUpgradeCost(45 + def.tier * 18, lv);
    spendGoldAndUpdate(cost, (p) => ({
      ...p,
      unitLevels: { ...p.unitLevels, [id]: lv + 1 },
    }));
  };

  const handleUnlockOrSelectArrow = (id: ArrowTypeId) => {
    if (progress.unlockedArrows.includes(id)) {
      setProgress((p) => ({ ...p, selectedArrow: id }));
      soundFx.playShopBuy();
      return;
    }
    const def = ARROW_TYPE_MAP[id];
    spendGoldAndUpdate(def.unlockCost, (p) => ({
      ...p,
      unlockedArrows: [...p.unlockedArrows, id],
      selectedArrow: id,
    }));
  };

  const handleUnlockPower = (id: SpecialPowerId) => {
    if (progress.unlockedPowers.includes(id)) return;
    const def = SPECIAL_POWER_MAP[id];
    if (def.secretOnly && !progress.secretUnlocked) return;
    spendGoldAndUpdate(def.unlockCost, (p) => ({
      ...p,
      unlockedPowers: [...p.unlockedPowers, id],
    }));
  };

  const handleUnlockOrSelectTheme = (id: CosmeticThemeId) => {
    if (settings.unlockAllCosmetics || progress.unlockedThemes.includes(id)) {
      setProgress((p) => ({ ...p, selectedTheme: id }));
      setPreviewTheme(null);
      soundFx.playShopBuy();
      return;
    }
    const def = COSMETIC_THEME_MAP[id];
    spendGoldAndUpdate(def.unlockCost, (p) => ({
      ...p,
      unlockedThemes: [...p.unlockedThemes, id],
      selectedTheme: id,
    }));
    setPreviewTheme(null);
  };

  const handleSubmitReport = async (
    draft: Omit<FeedbackReport, 'id' | 'createdAt' | 'deliveryStatus'>,
  ) => {
    let deliveryStatus: FeedbackReport['deliveryStatus'] = 'local_only';
    if (settings.parentWebhookUrl) {
      try {
        const res = await fetch(settings.parentWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            game: 'Cartoon Wars',
            ...draft,
            createdAt: new Date().toISOString(),
          }),
        });
        deliveryStatus = res.ok ? 'sent' : 'failed';
      } catch {
        deliveryStatus = 'failed';
      }
    }

    const report: FeedbackReport = {
      ...draft,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      deliveryStatus,
    };

    setReports((prev) => {
      const next = [report, ...prev].slice(0, 50);
      saveFeedbackReports(next);
      return next;
    });
  };

  const handleClearReports = () => {
    setReports([]);
    saveFeedbackReports([]);
  };

  return (
    <div className="app-shell">
      <canvas
        ref={canvasRef}
        className={`battle-canvas ${screen === 'battle' ? 'interactive' : ''} ${hud.targetingMeteor ? 'meteor-cursor' : ''}`}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={() => {
          pointerDownRef.current = false;
          if (engineRef.current) engineRef.current.aim.active = false;
        }}
      />

      {screen === 'title' && (
        <TitleScreen
          progress={progress}
          matchCount={matchHistory.length}
          unlockAllStages={settings.unlockAllStages}
          soundEnabled={settings.soundEnabled}
          musicEnabled={settings.musicEnabled}
          onToggleSound={() => setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }))}
          onToggleMusic={() => setSettings((s) => ({ ...s, musicEnabled: !s.musicEnabled }))}
          onSelectDifficulty={(diff: DifficultyId) => setProgress((p) => ({ ...p, difficulty: diff }))}
          onSelectStage={(stage: number) => setProgress((p) => ({ ...p, selectedStage: stage }))}
          onStartBattle={startBattle}
          onOpenShop={openShop}
          onOpenHistory={openHistory}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {screen === 'shop' && (
        <UpgradeShop
          progress={progress}
          unlockAllCosmetics={settings.unlockAllCosmetics}
          onUpgradeCastle={handleUpgradeCastle}
          onUpgradeMana={handleUpgradeMana}
          onUpgradeBowDmg={handleUpgradeBowDmg}
          onUpgradeBowReload={handleUpgradeBowReload}
          onUnlockUnit={handleUnlockUnit}
          onUpgradeUnit={handleUpgradeUnit}
          onUnlockOrSelectArrow={handleUnlockOrSelectArrow}
          onUnlockPower={handleUnlockPower}
          onUnlockOrSelectTheme={handleUnlockOrSelectTheme}
          onPreviewTheme={setPreviewTheme}
          onMarkSecretTabSeen={handleMarkSecretTabSeen}
          onBackToTitle={returnToTitle}
          onStartNextBattle={() => startBattle('campaign', progress.selectedStage)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {screen === 'history' && (
        <MatchHistoryScreen
          records={matchHistory}
          themeId={progress.selectedTheme}
          bestEndlessWave={progress.bestEndlessWave}
          onClearHistory={() => setMatchHistory(clearMatchHistory())}
          onBackToTitle={returnToTitle}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {screen === 'battle' && (
        <BattleHud
          hud={hud}
          progress={progress}
          soundEnabled={settings.soundEnabled}
          musicEnabled={settings.musicEnabled}
          onToggleSound={() => setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }))}
          onToggleMusic={() => setSettings((s) => ({ ...s, musicEnabled: !s.musicEnabled }))}
          onTogglePause={() => {
            engineRef.current?.togglePause();
            if (engineRef.current) setHud(engineRef.current.getHudSnapshot());
          }}
          onToggleSpeed={() => {
            engineRef.current?.toggleSpeed();
            if (engineRef.current) setHud(engineRef.current.getHudSnapshot());
          }}
          onToggleAutoFollow={() => {
            engineRef.current?.toggleAutoFollow();
            if (engineRef.current) setHud(engineRef.current.getHudSnapshot());
          }}
          onPanCamera={(dx) => {
            engineRef.current?.panCamera(dx);
            if (engineRef.current) setHud(engineRef.current.getHudSnapshot());
          }}
          onSeekMinimap={(x) => {
            engineRef.current?.setCameraX(x, true);
            if (engineRef.current) setHud(engineRef.current.getHudSnapshot());
          }}
          onUpgradeMana={() => {
            engineRef.current?.upgradeManaInMatch();
            if (engineRef.current) setHud(engineRef.current.getHudSnapshot());
          }}
          onSummonUnit={(id) => {
            engineRef.current?.summonUnit(id);
            if (engineRef.current) setHud(engineRef.current.getHudSnapshot());
          }}
          onSelectArrow={(id) => {
            engineRef.current?.selectArrow(id);
            setProgress((p) => ({ ...p, selectedArrow: id }));
            if (engineRef.current) setHud(engineRef.current.getHudSnapshot());
          }}
          onTriggerPower={(id) => {
            engineRef.current?.triggerSpecialPower(id);
            if (engineRef.current) setHud(engineRef.current.getHudSnapshot());
          }}
          onCancelMeteor={() => {
            engineRef.current?.cancelMeteorTargeting();
            meteorHoverRef.current = null;
            if (engineRef.current) setHud(engineRef.current.getHudSnapshot());
          }}
          onDismissSecretUnlock={() => {
            engineRef.current?.dismissSecretUnlockPopup();
            if (engineRef.current) setHud(engineRef.current.getHudSnapshot());
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onRetry={() => startBattle(lastBattleModeRef.current.mode, lastBattleModeRef.current.stage)}
          onNextStage={() =>
            startBattle('campaign', Math.min(MAX_CAMPAIGN_STAGE, lastBattleModeRef.current.stage + 1))
          }
          onOpenShop={openShop}
          onReturnTitle={returnToTitle}
        />
      )}

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        progress={progress}
        reports={reports}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
        onImportProgress={(restored) => {
          setProgress(restored);
          saveProgress(restored);
        }}
        onResetProgress={() => {
          const fresh = resetProgress();
          setProgress(fresh);
          setPreviewTheme(null);
        }}
        onSubmitReport={handleSubmitReport}
        onClearReports={handleClearReports}
      />
    </div>
  );
};

export default App;
