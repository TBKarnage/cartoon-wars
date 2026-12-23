import { describe, expect, it } from 'vitest';
import { getGenreForStage } from './audio';
import {
  BASE_UPGRADE_CAP,
  DIFFICULTIES,
  ENEMY_CASTLE_X,
  MAX_MANA_LEVEL,
  METEOR_MANA_COST,
  PLAYER_UNITS,
  SECRET_UPGRADE_CAP,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  createDefaultProgress,
  getBowReloadSec,
  getStageConfig,
  getStageMeta,
  getUpgradeCost,
} from './data';
import {
  BOW_MAX_TARGET_X,
  CartoonWarsEngine,
  TURRET_X,
  TURRET_Y,
  computeParabolicLaunch,
} from './engine';
import { computeViewport } from './renderer';
import { decodeSaveBackup, encodeSaveBackup } from './storage';

describe('Cartoon Wars engine & data', () => {
  it('computes a parabolic bow trajectory and lands accurately on far targets at 1x and 2x speed', () => {
    for (const speed of [1, 2] as const) {
      const progress = createDefaultProgress();
      const eng = new CartoonWarsEngine(progress);
      eng.startBattle('campaign', 1);
      eng.speedMultiplier = speed;

      const targetX = 1620;
      const targetY = 530;
      expect(eng.fireBow(targetX, targetY)).toBe(true);
      expect(eng.projectiles.length).toBe(1);

      let minDist = Infinity;
      let prevX = eng.projectiles[0].x;
      let prevY = eng.projectiles[0].y;
      for (let i = 0; i < 160 && eng.projectiles.length > 0; i += 1) {
        eng.step(0.016);
        if (eng.projectiles.length === 0) break;
        const p = eng.projectiles[0];
        const dx = p.x - prevX;
        const dy = p.y - prevY;
        const lenSq = dx * dx + dy * dy;
        const t = lenSq > 0 ? Math.max(0, Math.min(1, ((targetX - prevX) * dx + (targetY - prevY) * dy) / lenSq)) : 0;
        const cx = prevX + t * dx;
        const cy = prevY + t * dy;
        const d = Math.hypot(cx - targetX, cy - targetY);
        if (d < minDist) minDist = d;
        prevX = p.x;
        prevY = p.y;
      }
      // Exact Verlet stepping guarantees the arrow's continuous path passes within < 2px of the exact crosshair
      expect(minDist).toBeLessThan(2);
    }
  });

  it('prevents player turret bow arrows from damaging the enemy castle', () => {
    const progress = createDefaultProgress();
    const eng = new CartoonWarsEngine(progress);
    eng.startBattle('campaign', 1);
    const initialEnemyHp = eng.enemyCastleHp;

    // Try aiming directly at the enemy castle
    eng.updateAim(ENEMY_CASTLE_X, 520, true);
    expect(eng.aim.targetX).toBeLessThanOrEqual(BOW_MAX_TARGET_X);
    eng.fireBow(ENEMY_CASTLE_X, 520);

    // Also inject a stray bow arrow directly at the enemy castle wall to verify castle collision blocks damage
    eng.projectiles.push({
      uid: 9999,
      team: 'player',
      kind: 'arrow_explosive',
      x: ENEMY_CASTLE_X - 60,
      y: 500,
      vx: 200,
      vy: 0,
      gravity: 0,
      damage: 500,
      splashRadius: 90,
      pierceLeft: 1,
      knockback: 50,
      hitUids: [],
      color: '#ea580c',
      radius: 7,
      life: 2,
    });

    for (let i = 0; i < 120; i += 1) {
      eng.step(0.016);
    }
    expect(eng.enemyCastleHp).toBe(initialEnemyHp);
  });

  it('spawns bosses every 5th stage with scaling enemy HP and 4 distinct chapter music genres', () => {
    const s1 = getStageConfig(1, 'normal');
    const s5 = getStageConfig(5, 'normal');
    const s10 = getStageConfig(10, 'normal');
    expect(s1.bossId).toBeNull();
    expect(s5.bossId).toBe('boss_warlord');
    expect(s10.bossId).toBe('boss_dragon');
    expect(s10.enemyCastleMaxHp).toBeGreaterThan(s5.enemyCastleMaxHp);
    expect(s5.enemyCastleMaxHp).toBeGreaterThan(s1.enemyCastleMaxHp);

    expect(getGenreForStage(1)).toBe('meadow');
    expect(getGenreForStage(6)).toBe('canyon');
    expect(getGenreForStage(11)).toBe('frost');
    expect(getGenreForStage(16)).toBe('volcano');
    expect(getStageMeta(20).bgPath).toBe('./backgrounds/stage-20.webp');
  });

  it('applies -20% gold penalty on Easy difficulty across bonuses and rewards', () => {
    expect(DIFFICULTIES.easy.goldMult).toBe(0.8);
    const easyStage = getStageConfig(5, 'easy');
    const normalStage = getStageConfig(5, 'normal');
    expect(easyStage.stageBonusGold).toBeLessThan(normalStage.stageBonusGold);
    expect(easyStage.stageBonusGold).toBe(Math.round(normalStage.stageBonusGold * 0.8));

    const easyProgress = createDefaultProgress();
    easyProgress.difficulty = 'easy';
    const easyEng = new CartoonWarsEngine(easyProgress);
    easyEng.startBattle('endless', 1);
    easyEng.endlessWave = 10;
    easyEng.playerCastleHp = 0;
    easyEng.step(0.016);

    const normalProgress = createDefaultProgress();
    normalProgress.difficulty = 'normal';
    const normalEng = new CartoonWarsEngine(normalProgress);
    normalEng.startBattle('endless', 1);
    normalEng.endlessWave = 10;
    normalEng.playerCastleHp = 0;
    normalEng.step(0.016);

    expect(easyEng.result?.stageBonus).toBe(Math.round(10 * 28 * 0.8));
    expect(normalEng.result?.stageBonus).toBe(10 * 28);
  });

  it('summons unlocked units, deducts mana, enforces cooldowns, and tracks match production stats', () => {
    const progress = createDefaultProgress();
    const eng = new CartoonWarsEngine(progress);
    eng.startBattle('campaign', 1);
    eng.mana = 150;

    expect(eng.summonUnit('swordsman')).toBe(true);
    expect(eng.summonUnit('archer')).toBe(true);
    expect(eng.mana).toBe(80);
    expect(eng.unitCooldowns.swordsman).toBeGreaterThan(0);
    expect(eng.summonUnit('swordsman')).toBe(false);
    expect(eng.summonUnit('golem')).toBe(false);

    expect(eng.unitsProduced).toBe(2);
    expect(eng.unitsProducedByType.swordsman).toBe(1);
    expect(eng.unitsProducedByType.archer).toBe(1);
    expect(eng.manaSpent).toBe(70);
  });

  it('supports in-match mana upgrades up to level 8', () => {
    const progress = createDefaultProgress();
    const eng = new CartoonWarsEngine(progress);
    eng.startBattle('campaign', 1);

    for (let lv = 1; lv < MAX_MANA_LEVEL; lv += 1) {
      eng.mana = eng.getManaUpgradeCost();
      expect(eng.upgradeManaInMatch()).toBe(true);
      expect(eng.manaLevel).toBe(lv + 1);
    }
    eng.mana = 9999;
    expect(eng.upgradeManaInMatch()).toBe(false);
    expect(eng.manaLevel).toBe(MAX_MANA_LEVEL);
    expect(eng.peakManaLevel).toBe(MAX_MANA_LEVEL);
  });

  it('costs 400 Mana for Meteor Strike without requiring Max Mana Level or full bar', () => {
    const progress = createDefaultProgress();
    progress.unlockedPowers = ['meteor', 'freeze', 'battle_cry'];
    const eng = new CartoonWarsEngine(progress);
    eng.startBattle('campaign', 1);

    // Locked when below 400 mana
    eng.manaLevel = 5;
    eng.maxMana = 520;
    eng.mana = 399;
    expect(eng.getMeteorLockedReason()).toBe(`${METEOR_MANA_COST} Mana`);
    expect(eng.triggerSpecialPower('meteor')).toBe(false);

    // Works at Lv. 5 (not Lv. 8!) and non-full bar once mana >= 400
    eng.mana = 460;
    expect(eng.getMeteorLockedReason()).toBeNull();
    expect(eng.triggerSpecialPower('meteor')).toBe(true);
    expect(eng.targetingMeteor).toBe(true);
    expect(eng.triggerSpecialPower('meteor', 1100)).toBe(true);
    expect(eng.targetingMeteor).toBe(false);
    expect(eng.mana).toBe(60);
    expect(eng.powerCooldowns.meteor).toBe(45);
    expect(eng.powersUsed).toBe(1);
    expect(eng.powersUsedByType.meteor).toBe(1);

    // Tactical powers work normally
    expect(eng.triggerSpecialPower('freeze')).toBe(true);
    expect(eng.freezeWaveTimer).toBeGreaterThan(0);
    expect(eng.triggerSpecialPower('battle_cry')).toBe(true);
    expect(eng.battleCryTimer).toBeGreaterThan(0);
  });

  it('triggers the secret Wave 100 unlock popup only on completing wave 100 on Normal or Hard', () => {
    // Easy mode completing Wave 100 must NOT unlock secret vault
    const easyProgress = createDefaultProgress();
    easyProgress.difficulty = 'easy';
    let easyUnlocked = false;
    const easyEng = new CartoonWarsEngine(easyProgress, undefined, () => {
      easyUnlocked = true;
    });
    easyEng.startBattle('endless', 1);
    easyEng.playerCastleMaxHp = 999999;
    easyEng.playerCastleHp = 999999;
    easyEng.endlessWave = 100;
    for (let i = 0; i < 600; i += 1) {
      easyEng.step(0.05);
    }
    expect(easyEng.endlessWave).toBeGreaterThanOrEqual(101);
    expect(easyUnlocked).toBe(false);
    expect(easyEng.paused).toBe(false);
    expect(easyEng.secretUnlockPopupOpen).toBe(false);

    // Normal mode completing Wave 100 pauses the run and pops up the secret unlock modal
    const normalProgress = createDefaultProgress();
    normalProgress.difficulty = 'normal';
    normalProgress.bestEndlessWave = 150; // Existing high record must not prevent live trigger!
    normalProgress.secretUnlocked = false;
    let normalUnlocked = false;
    const normalEng = new CartoonWarsEngine(normalProgress, undefined, () => {
      normalUnlocked = true;
    });
    normalEng.startBattle('endless', 1);
    normalEng.playerCastleMaxHp = 999999;
    normalEng.playerCastleHp = 999999;
    normalEng.endlessWave = 100;
    for (let i = 0; i < 600 && !normalEng.paused; i += 1) {
      normalEng.step(0.05);
    }
    expect(normalEng.endlessWave).toBe(101);
    expect(normalUnlocked).toBe(true);
    expect(normalEng.paused).toBe(true);
    expect(normalEng.secretUnlockPopupOpen).toBe(true);

    normalEng.dismissSecretUnlockPopup();
    expect(normalEng.paused).toBe(false);
    expect(normalEng.secretUnlockPopupOpen).toBe(false);
  });

  it('executes the 3 new secret skills (Chain Lightning, Chrono Overdrive, Divine Aegis)', () => {
    const progress = createDefaultProgress();
    progress.secretUnlocked = true;
    progress.unlockedPowers = ['meteor', 'lightning_storm', 'time_warp', 'titan_aegis'];
    const eng = new CartoonWarsEngine(progress);
    eng.startBattle('campaign', 5);

    // Put a unit on cooldown & hurt castle to test Chrono Overdrive and Divine Aegis
    eng.mana = 200;
    eng.summonUnit('swordsman');
    expect(eng.unitCooldowns.swordsman).toBeGreaterThan(0);

    // Chrono Overdrive resets summon cooldowns & starts 7s overdrive
    expect(eng.triggerSpecialPower('time_warp')).toBe(true);
    expect(eng.unitCooldowns.swordsman).toBe(0);
    expect(eng.timeWarpTimer).toBe(7);

    // Divine Aegis repairs castle by 25% and enables 6s shield
    eng.playerCastleHp = 100;
    expect(eng.triggerSpecialPower('titan_aegis')).toBe(true);
    expect(eng.playerCastleHp).toBeGreaterThan(100);
    expect(eng.aegisTimer).toBe(6);
    expect(eng.healingDone).toBeGreaterThan(0);

    // Chain Lightning spawns lightning bolts and sets flash
    expect(eng.triggerSpecialPower('lightning_storm')).toBe(true);
    expect(eng.lightningBolts.length).toBeGreaterThan(0);
    expect(eng.lightningFlash).toBeGreaterThan(0);
    expect(eng.powersUsed).toBe(3);
  });

  it('scales upgrades smoothly past Lv. 15 up to Lv. 30', () => {
    expect(getBowReloadSec(BASE_UPGRADE_CAP)).toBeLessThan(getBowReloadSec(1));
    expect(getBowReloadSec(SECRET_UPGRADE_CAP)).toBeLessThan(getBowReloadSec(BASE_UPGRADE_CAP));
    expect(getUpgradeCost(65, SECRET_UPGRADE_CAP)).toBeGreaterThan(getUpgradeCost(65, BASE_UPGRADE_CAP));
  });

  it('computes viewport cleanly across narrow, standard, and ultra-wide resolutions without stretching past WORLD_WIDTH', () => {
    const narrow = computeViewport(430, 900);
    expect(narrow.scale).toBeCloseTo(900 / WORLD_HEIGHT, 4);
    expect(narrow.viewWorldWidth).toBeLessThan(WORLD_WIDTH);
    expect(narrow.offsetY).toBe(0);

    const exact = computeViewport(WORLD_WIDTH, WORLD_HEIGHT);
    expect(exact.scale).toBe(1);
    expect(exact.viewWorldWidth).toBe(WORLD_WIDTH);
    expect(exact.offsetY).toBe(0);

    // Ultra-wide wider than WORLD_WIDTH:WORLD_HEIGHT scales uniformly instead of stretching horizontally
    const ultrawide = computeViewport(3600, 720);
    expect(ultrawide.scale).toBeCloseTo(3600 / WORLD_WIDTH, 4);
    expect(ultrawide.viewWorldWidth).toBe(WORLD_WIDTH);
    expect(ultrawide.offsetY).toBeLessThan(0);
  });

  it('computes exact analytical launch velocity from turret origin', () => {
    const { vx, vy, flightTime } = computeParabolicLaunch(TURRET_X, TURRET_Y, 1200, 500);
    const endX = TURRET_X + vx * flightTime;
    const endY = TURRET_Y + vy * flightTime + 0.5 * 720 * flightTime * flightTime;
    expect(endX).toBeCloseTo(1200, 2);
    expect(endY).toBeCloseTo(500, 2);
  });

  it('awards victory gold, populates match stats, and triggers onBattleEnd when enemy castle falls', () => {
    const progress = createDefaultProgress();
    let endedOutcome: string | null = null;
    const eng = new CartoonWarsEngine(progress, (res) => {
      endedOutcome = res.outcome;
    });
    eng.startBattle('campaign', 1);
    eng.mana = 200;
    eng.summonUnit('swordsman');
    eng.fireBow(900, 520);
    eng.enemyCastleHp = 0;
    eng.step(0.016);
    expect(endedOutcome).toBe('victory');
    expect(eng.result?.goldEarned).toBeGreaterThan(0);
    expect(eng.result?.stats.unitsProduced).toBe(1);
    expect(eng.result?.stats.arrowsFired).toBe(1);
    expect(eng.result?.stats.castleHpRemaining).toBe(eng.playerCastleMaxHp);
  });

  it('round-trips Base64 save backup without auto-unlocking secret vault from legacy bestEndlessWave', () => {
    const progress = createDefaultProgress();
    progress.gold = 777;
    progress.highestStageCleared = 6;
    progress.bestEndlessWave = 140;
    progress.secretUnlocked = false;
    progress.unlockedUnits = PLAYER_UNITS.map((u) => u.id);
    const code = encodeSaveBackup(progress);
    const restored = decodeSaveBackup(code);
    expect(restored).not.toBeNull();
    expect(restored?.gold).toBe(777);
    expect(restored?.highestStageCleared).toBe(6);
    expect(restored?.bestEndlessWave).toBe(140);
    expect(restored?.secretUnlocked).toBe(false);
    expect(restored?.unlockedUnits.length).toBe(8);
    expect(decodeSaveBackup('not-valid-base64!!!')).toBeNull();
  });
});
