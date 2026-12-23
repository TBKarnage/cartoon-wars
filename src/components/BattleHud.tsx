import React, { useRef } from 'react';
import {
  ARROW_TYPES,
  MAX_CAMPAIGN_STAGE,
  PLAYER_UNITS,
  PLAYER_UNIT_MAP,
  SPECIAL_POWERS,
  SPECIAL_POWER_MAP,
} from '../game/data';
import type {
  ArrowTypeId,
  BattleHudSnapshot,
  PlayerUnitId,
  SaveProgress,
  SpecialPowerId,
} from '../game/types';
import {
  AegisIcon,
  ArrowIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CoinIcon,
  CrownIcon,
  CryIcon,
  FreezeIcon,
  GearIcon,
  LightningIcon,
  LockIcon,
  ManaIcon,
  MeteorIcon,
  MusicOffIcon,
  MusicOnIcon,
  PauseIcon,
  PlayIcon,
  ShopIcon,
  SoundOffIcon,
  SoundOnIcon,
  SparkStarIcon,
  TargetIcon,
  TimeWarpIcon,
} from './Icons';
import { formatMatchDuration } from './MatchHistoryScreen';
import { navigateToHub } from './TitleScreen';
import { UnitMiniIcon } from './UnitMiniIcon';

interface BattleHudProps {
  hud: BattleHudSnapshot;
  progress: SaveProgress;
  soundEnabled: boolean;
  musicEnabled: boolean;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onTogglePause: () => void;
  onToggleSpeed: () => void;
  onToggleAutoFollow: () => void;
  onPanCamera: (deltaX: number) => void;
  onSeekMinimap: (worldX: number) => void;
  onUpgradeMana: () => void;
  onSummonUnit: (id: PlayerUnitId) => void;
  onSelectArrow: (id: ArrowTypeId) => void;
  onTriggerPower: (id: SpecialPowerId) => void;
  onCancelMeteor: () => void;
  onDismissSecretUnlock: () => void;
  onOpenSettings: () => void;
  onRetry: () => void;
  onNextStage: () => void;
  onOpenShop: () => void;
  onReturnTitle: () => void;
}

function getHudPowerIcon(id: SpecialPowerId) {
  switch (id) {
    case 'meteor':
      return MeteorIcon;
    case 'freeze':
      return FreezeIcon;
    case 'battle_cry':
      return CryIcon;
    case 'lightning_storm':
      return LightningIcon;
    case 'time_warp':
      return TimeWarpIcon;
    case 'titan_aegis':
      return AegisIcon;
  }
}

export const BattleHud: React.FC<BattleHudProps> = ({
  hud,
  progress,
  soundEnabled,
  musicEnabled,
  onToggleSound,
  onToggleMusic,
  onTogglePause,
  onToggleSpeed,
  onToggleAutoFollow,
  onPanCamera,
  onSeekMinimap,
  onUpgradeMana,
  onSummonUnit,
  onSelectArrow,
  onTriggerPower,
  onCancelMeteor,
  onDismissSecretUnlock,
  onOpenSettings,
  onRetry,
  onNextStage,
  onOpenShop,
  onReturnTitle,
}) => {
  const minimapRef = useRef<HTMLDivElement | null>(null);
  const draggingMap = useRef(false);

  const handleMinimapPointer = (clientX: number) => {
    const el = minimapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const centerWorld = ratio * hud.worldWidth;
    onSeekMinimap(centerWorld - hud.viewportWorldWidth * 0.5);
  };

  const playerHpPct = Math.max(0, Math.min(100, (hud.playerCastleHp / Math.max(1, hud.playerCastleMaxHp)) * 100));
  const enemyHpPct =
    hud.mode === 'endless'
      ? 100
      : Math.max(0, Math.min(100, (hud.enemyCastleHp / Math.max(1, hud.enemyCastleMaxHp)) * 100));
  const manaPct = Math.max(0, Math.min(100, (hud.mana / Math.max(1, hud.maxMana)) * 100));
  const canUpgradeMana =
    hud.manaLevel < hud.maxManaLevel && hud.mana >= hud.manaUpgradeCost && !hud.result;

  const camLeftPct = (hud.cameraX / hud.worldWidth) * 100;
  const camWidthPct = Math.min(100, (hud.viewportWorldWidth / hud.worldWidth) * 100);

  const resultStats = hud.result?.stats;
  const resultAccuracy =
    resultStats && resultStats.arrowsFired > 0
      ? Math.round((resultStats.arrowHits / resultStats.arrowsFired) * 100)
      : null;
  const resultProducedUnits = resultStats
    ? PLAYER_UNITS.map((u) => ({
        id: u.id,
        count: resultStats.unitsProducedByType[u.id] ?? 0,
      })).filter((entry) => entry.count > 0)
    : [];
  const resultUsedPowers = resultStats
    ? (Object.entries(resultStats.powersUsedByType) as Array<[SpecialPowerId, number]>).filter(
        ([, count]) => count > 0,
      )
    : [];

  return (
    <div className="battle-hud-layer" aria-label="Battle HUD">
      {/* Top Bar */}
      <div className="battle-top-bar">
        <div className="hud-cluster-left">
          <button type="button" className="comic-btn hub-btn compact" onClick={navigateToHub}>
            ← Hub
          </button>
          <div className="stage-badge-pill" title={`${hud.chapterName} — ${hud.stageName}`}>
            {hud.mode === 'endless' ? `Endless W${hud.endlessWave}` : `Stg ${hud.stage}`}
            <span className="stage-badge-sub hide-xs"> • {hud.stageName}</span>
          </div>
          <div className="gold-pill compact">
            <CoinIcon size={14} />
            <span>{hud.gold}</span>
          </div>
        </div>

        {/* Center HP Bars + Interactive Mini-map */}
        <div className="hud-cluster-center">
          <div className="castle-bars-row">
            <div className="castle-hp-box player">
              <div className="castle-hp-fill" style={{ width: `${playerHpPct}%` }} />
              <span className="castle-hp-text">YOU {hud.playerCastleHp}</span>
            </div>

            <div
              ref={minimapRef}
              className="minimap-bar"
              role="slider"
              aria-label="Battlefield Mini-map"
              aria-valuemin={0}
              aria-valuemax={hud.worldWidth}
              aria-valuenow={Math.round(hud.cameraX)}
              onPointerDown={(e) => {
                draggingMap.current = true;
                (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                handleMinimapPointer(e.clientX);
              }}
              onPointerMove={(e) => {
                if (draggingMap.current) handleMinimapPointer(e.clientX);
              }}
              onPointerUp={() => {
                draggingMap.current = false;
              }}
            >
              <div className="minimap-castle left" />
              <div className="minimap-castle right" />
              {hud.minimapUnits.map((u, idx) => (
                <span
                  key={idx}
                  className={`minimap-dot ${u.team} ${u.isBoss ? 'boss' : ''}`}
                  style={{ left: `${(u.x / hud.worldWidth) * 100}%` }}
                />
              ))}
              <div
                className="minimap-viewport"
                style={{ left: `${camLeftPct}%`, width: `${camWidthPct}%` }}
              />
            </div>

            <div className="castle-hp-box enemy">
              <div className="castle-hp-fill" style={{ width: `${enemyHpPct}%` }} />
              <span className="castle-hp-text">
                {hud.mode === 'endless' ? `WAVE ${hud.endlessWave}` : `FOE ${hud.enemyCastleHp}`}
              </span>
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="hud-cluster-right">
          <button
            type="button"
            className={`comic-btn compact ${hud.autoFollow ? 'active-toggle' : ''}`}
            onClick={onToggleAutoFollow}
            title="Auto-Follow Frontline"
            aria-label="Toggle Auto-Follow Camera"
          >
            <TargetIcon size={15} />
            <span className="hide-xs">Auto</span>
          </button>
          <button
            type="button"
            className={`comic-btn compact ${hud.speedMultiplier === 2 ? 'active-toggle' : ''}`}
            onClick={onToggleSpeed}
            title="Toggle Speed"
          >
            {hud.speedMultiplier}x
          </button>
          <button
            type="button"
            className="comic-btn icon-only-btn compact"
            onClick={onToggleMusic}
            aria-label={musicEnabled ? 'Mute Music' : 'Unmute Music'}
            title={musicEnabled ? 'Music On' : 'Music Off'}
          >
            {musicEnabled ? <MusicOnIcon size={16} /> : <MusicOffIcon size={16} />}
          </button>
          <button
            type="button"
            className="comic-btn icon-only-btn compact"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
            title={soundEnabled ? 'SFX On' : 'SFX Off'}
          >
            {soundEnabled ? <SoundOnIcon size={16} /> : <SoundOffIcon size={16} />}
          </button>
          <button
            type="button"
            className="comic-btn icon-only-btn compact"
            onClick={onTogglePause}
            aria-label={hud.paused ? 'Resume' : 'Pause'}
          >
            {hud.paused ? <PlayIcon size={16} /> : <PauseIcon size={16} />}
          </button>
          <button
            type="button"
            className="comic-btn icon-only-btn compact"
            onClick={onOpenSettings}
            aria-label="Settings"
          >
            <GearIcon size={16} />
          </button>
        </div>
      </div>

      {/* Boss Overhead HP Bar */}
      {hud.bossActive && (
        <div className="boss-bar-banner">
          <div className="boss-bar-label">
            <CrownIcon size={15} />
            <span>{hud.bossActive.name}</span>
            <span>{Math.ceil(hud.bossActive.hp)} / {hud.bossActive.maxHp}</span>
          </div>
          <div className="boss-bar-track">
            <div
              className="boss-bar-fill"
              style={{
                width: `${Math.max(0, Math.min(100, (hud.bossActive.hp / Math.max(1, hud.bossActive.maxHp)) * 100))}%`,
                background: hud.bossActive.color,
              }}
            />
          </div>
        </div>
      )}

      {/* Meteor Targeting Banner */}
      {hud.targetingMeteor && (
        <div className="targeting-banner">
          <span>Tap anywhere on the battlefield to drop Meteor Strike!</span>
          <button type="button" className="comic-btn compact" onClick={onCancelMeteor}>
            Cancel
          </button>
        </div>
      )}

      {/* Subtle Side Camera Pan Buttons for iPad/Phone */}
      <button
        type="button"
        className="edge-pan-btn left"
        aria-label="Pan Camera Left"
        onClick={() => onPanCamera(-340)}
      >
        <ChevronLeftIcon size={20} />
      </button>
      <button
        type="button"
        className="edge-pan-btn right"
        aria-label="Pan Camera Right"
        onClick={() => onPanCamera(340)}
      >
        <ChevronRightIcon size={20} />
      </button>

      {/* Switchable Arrow Selector Pill (when 2+ arrow types unlocked) */}
      {progress.unlockedArrows.length > 1 && (
        <div className="arrow-switcher-pill" role="group" aria-label="Select Bow Arrow Type">
          {ARROW_TYPES.filter((a) => progress.unlockedArrows.includes(a.id)).map((a) => {
            const active = hud.selectedArrow === a.id;
            return (
              <button
                key={a.id}
                type="button"
                className={`arrow-chip ${active ? 'active' : ''}`}
                onClick={() => onSelectArrow(a.id)}
                style={{ borderColor: active ? a.color : undefined }}
              >
                <ArrowIcon size={13} />
                <span>{a.id === 'standard' ? 'Std' : a.id === 'piercing' ? 'Pierce' : 'Fire'}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom Command Dock */}
      <div className="battle-bottom-dock">
        {/* Far Left: Mana Bar & In-Match Mana Upgrade */}
        <div className="mana-dock-panel">
          <div className="mana-bar-wrap">
            <div className="mana-bar-fill" style={{ width: `${manaPct}%` }} />
            <span className="mana-bar-label">
              <ManaIcon size={13} />
              <strong>{hud.mana} / {hud.maxMana}</strong>
            </span>
          </div>
          <button
            type="button"
            className={`comic-btn mana-up-btn ${canUpgradeMana ? 'ready' : ''}`}
            disabled={!canUpgradeMana}
            onClick={onUpgradeMana}
          >
            <span className="mana-up-title">
              {hud.manaLevel >= hud.maxManaLevel ? 'MANA MAX' : `MANA LV.${hud.manaLevel}→${hud.manaLevel + 1}`}
            </span>
            <span className="mana-up-cost">
              {hud.manaLevel >= hud.maxManaLevel ? `${hud.manaPerSec}/s` : `${hud.manaUpgradeCost} M • ${hud.manaPerSec}/s`}
            </span>
          </button>
        </div>

        {/* Center: Unit Summon Cards (Slots 1-8) */}
        <div className="unit-dock-scroll" role="group" aria-label="Summon Units">
          {PLAYER_UNITS.map((u, index) => {
            const unlocked = progress.unlockedUnits.includes(u.id);
            const cd = hud.unitCooldowns[u.id] ?? 0;
            const cdMax = hud.unitCooldownMax[u.id] ?? 1;
            const cdPct = cd > 0 ? Math.min(100, (cd / cdMax) * 100) : 0;
            const affordable = unlocked && hud.mana >= u.manaCost && cd <= 0 && !hud.result;

            return (
              <button
                key={u.id}
                type="button"
                className={`unit-card-btn ${affordable ? 'ready' : ''} ${!unlocked ? 'locked' : ''}`}
                disabled={!affordable}
                onClick={() => onSummonUnit(u.id)}
                title={`${u.name} (${u.manaCost} Mana) — Hotkey ${index + 1}`}
              >
                <span className="unit-hotkey">{index + 1}</span>
                <div className="unit-card-icon-wrap">
                  {unlocked ? (
                    <UnitMiniIcon unitId={u.id} themeId={progress.selectedTheme} width={38} height={34} />
                  ) : (
                    <LockIcon size={18} />
                  )}
                </div>
                <span className="unit-card-name">{u.shortName}</span>
                <span className="unit-card-cost">{unlocked ? `${u.manaCost}M` : 'Shop'}</span>
                {cdPct > 0 && (
                  <div
                    className="radial-cd-overlay"
                    style={{
                      background: `conic-gradient(rgba(15,23,42,0.72) ${cdPct}%, transparent ${cdPct}%)`,
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Far Right: Special Powers */}
        <div className="powers-dock-panel">
          {SPECIAL_POWERS.filter((p) => progress.unlockedPowers.includes(p.id)).map((p) => {
            const cd = hud.powerCooldowns[p.id] ?? 0;
            const cdMax = hud.powerCooldownMax[p.id] ?? p.cooldown;
            const cdPct = cd > 0 ? Math.min(100, (cd / cdMax) * 100) : 0;
            const meteorLocked = p.id === 'meteor' ? hud.meteorLockedReason : null;
            const ready = cd <= 0 && !meteorLocked && !hud.result;
            const isTargeting = p.id === 'meteor' && hud.targetingMeteor;
            const Icon = getHudPowerIcon(p.id);

            return (
              <button
                key={p.id}
                type="button"
                className={`comic-btn power-btn ${p.isUltimate ? 'ultimate-btn' : ''} ${p.secretOnly ? 'secret-power-btn' : ''} ${ready ? 'ready' : ''} ${isTargeting ? 'targeting' : ''}`}
                disabled={!ready}
                onClick={() => onTriggerPower(p.id)}
                title={p.description}
              >
                {p.manaCost && <span className="ult-badge">{p.manaCost}M</span>}
                {p.secretOnly && <span className="ult-badge secret">★</span>}
                <Icon size={18} />
                <span className="power-btn-name">{isTargeting ? 'Aim!' : p.shortName}</span>
                {meteorLocked && cd <= 0 && (
                  <span className="ult-req-label">{meteorLocked}</span>
                )}
                {cd > 0 && (
                  <div
                    className="radial-cd-overlay"
                    style={{
                      background: `conic-gradient(rgba(15,23,42,0.72) ${cdPct}%, transparent ${cdPct}%)`,
                    }}
                  >
                    <span className="cd-sec-label">{Math.ceil(cd)}s</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Secret Wave 100 Accomplishment Popup */}
      {hud.secretUnlockPopupOpen && !hud.result && (
        <div className="battle-modal-backdrop" role="dialog" aria-modal="true" aria-label="Secret Unlocked">
          <div className="comic-modal-card secret-unlock-card">
            <div className="secret-unlock-badge">
              <SparkStarIcon size={18} />
              <span>SECRET ACCOMPLISHMENT!</span>
              <SparkStarIcon size={18} />
            </div>
            <h2>Wave 100 Conquered!</h2>
            <p className="modal-sub">
              You completed Wave 100 in Endless Mode! A brand-new secret section —{' '}
              <strong>Overdrive Vault</strong> — has been unlocked in the <strong>Upgrade Shop</strong>!
            </p>
            <div className="secret-unlock-highlights">
              <div>★ All Lv. 15 upgrades can now be pushed to <strong>Lv. 30</strong></div>
              <div>★ <strong>3 New Legendary Skills</strong> unlocked inside the Vault</div>
              <div>★ Visit the Upgrade Shop anytime to reveal it!</div>
            </div>
            <div className="modal-btn-stack">
              <button type="button" className="comic-btn accent-btn" onClick={onDismissSecretUnlock}>
                <PlayIcon size={16} /> Continue Endless Run
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {hud.paused && !hud.secretUnlockPopupOpen && !hud.result && (
        <div className="battle-modal-backdrop">
          <div className="comic-modal-card">
            <h2>Battle Paused</h2>
            <p className="modal-sub">Take a breather! Your stick heroes are holding the line.</p>
            <div className="modal-btn-stack">
              <button type="button" className="comic-btn primary-btn" onClick={onTogglePause}>
                <PlayIcon size={16} /> Resume Battle
              </button>
              <button type="button" className="comic-btn" onClick={onRetry}>
                Restart Stage
              </button>
              <button type="button" className="comic-btn shop-btn" onClick={onOpenShop}>
                <ShopIcon size={16} /> Upgrade Shop
              </button>
              <button type="button" className="comic-btn" onClick={onReturnTitle}>
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stage Clear / Game Over Overlay */}
      {hud.result && (
        <div className="battle-modal-backdrop">
          <div className={`comic-modal-card result-card ${hud.result.outcome}`}>
            <div className="result-banner">
              {hud.result.outcome === 'victory'
                ? hud.result.stage >= MAX_CAMPAIGN_STAGE
                  ? 'CAMPAIGN CONQUERED!'
                  : `STAGE ${hud.result.stage} CLEAR!`
                : hud.result.mode === 'endless'
                  ? `REACHED WAVE ${hud.result.endlessWave}!`
                  : 'CASTLE FALLEN'}
            </div>

            {hud.result.isNewBest && <div className="new-best-pill">NEW ENDLESS RECORD!</div>}

            <div className="result-stats-box">
              <div className="result-row">
                <span>Battle Time</span>
                <strong>{formatMatchDuration(hud.result.elapsedSec)}</strong>
              </div>
              <div className="result-row">
                <span>Enemy Kill Gold</span>
                <strong>+{hud.result.killGold.toLocaleString()}g</strong>
              </div>
              {hud.result.stageBonus > 0 && (
                <div className="result-row">
                  <span>{hud.result.mode === 'endless' ? 'Wave Bonus' : 'Stage Clear Bonus'}</span>
                  <strong>+{hud.result.stageBonus.toLocaleString()}g</strong>
                </div>
              )}
              {hud.result.hpBonus > 0 && (
                <div className="result-row">
                  <span>Castle HP Bonus</span>
                  <strong>+{hud.result.hpBonus.toLocaleString()}g</strong>
                </div>
              )}
              {hud.result.timeBonus > 0 && (
                <div className="result-row">
                  <span>Speed Bonus</span>
                  <strong>+{hud.result.timeBonus.toLocaleString()}g</strong>
                </div>
              )}
              <div className="result-row total">
                <span>Total Gold Earned</span>
                <strong className="gold-inline">
                  <CoinIcon size={16} /> +{hud.result.goldEarned.toLocaleString()}
                </strong>
              </div>
            </div>

            {resultStats && (
              <div className="result-match-stats">
                <div className="result-stats-heading">Match Statistics</div>
                <div className="result-mini-grid">
                  <div className="result-mini-stat">
                    <span>Units Produced</span>
                    <strong>{resultStats.unitsProduced}</strong>
                  </div>
                  <div className="result-mini-stat">
                    <span>Units Lost</span>
                    <strong>{resultStats.unitsLost}</strong>
                  </div>
                  <div className="result-mini-stat">
                    <span>Foes Defeated</span>
                    <strong>
                      {resultStats.enemiesDefeated}
                      {resultStats.bossesDefeated > 0 ? ` (${resultStats.bossesDefeated} Boss)` : ''}
                    </strong>
                  </div>
                  <div className="result-mini-stat">
                    <span>Damage Dealt</span>
                    <strong>{resultStats.damageDealt.toLocaleString()}</strong>
                  </div>
                  <div className="result-mini-stat">
                    <span>Bow Shots</span>
                    <strong>
                      {resultStats.arrowsFired}
                      {resultAccuracy !== null ? ` (${resultAccuracy}%)` : ''}
                    </strong>
                  </div>
                  <div className="result-mini-stat">
                    <span>Skills Used</span>
                    <strong>{resultStats.powersUsed}</strong>
                  </div>
                  <div className="result-mini-stat">
                    <span>Healing Done</span>
                    <strong>{resultStats.healingDone.toLocaleString()}</strong>
                  </div>
                  <div className="result-mini-stat">
                    <span>Peak Mana</span>
                    <strong>Lv.{resultStats.peakManaLevel}</strong>
                  </div>
                </div>

                {resultProducedUnits.length > 0 && (
                  <div className="result-unit-chips">
                    {resultProducedUnits.map(({ id, count }) => (
                      <span key={id} className="unit-breakdown-chip compact">
                        <UnitMiniIcon unitId={id} themeId={progress.selectedTheme} width={18} height={16} />
                        <span>{PLAYER_UNIT_MAP[id].shortName}</span>
                        <strong>×{count}</strong>
                      </span>
                    ))}
                  </div>
                )}

                {resultUsedPowers.length > 0 && (
                  <div className="result-unit-chips">
                    {resultUsedPowers.map(([pid, count]) => (
                      <span key={pid} className="skill-breakdown-chip compact">
                        <span>{SPECIAL_POWER_MAP[pid]?.shortName ?? pid}</span>
                        <strong>×{count}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="modal-btn-stack">
              {hud.result.outcome === 'victory' && hud.result.mode === 'campaign' && hud.result.stage < MAX_CAMPAIGN_STAGE && (
                <button type="button" className="comic-btn primary-btn" onClick={onNextStage}>
                  <PlayIcon size={16} /> Next Stage ({hud.result.stage + 1})
                </button>
              )}
              <button type="button" className="comic-btn shop-btn" onClick={onOpenShop}>
                <ShopIcon size={16} /> Upgrade Shop
              </button>
              <button type="button" className="comic-btn" onClick={onRetry}>
                {hud.result.outcome === 'victory' ? 'Replay Stage' : 'Try Again'}
              </button>
              <button type="button" className="comic-btn" onClick={onReturnTitle}>
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
