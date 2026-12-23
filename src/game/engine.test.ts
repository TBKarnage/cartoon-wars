import { describe, expect, it } from 'vitest';
import { getGenreForStage } from './audio';
import {
  ENEMY_CASTLE_X,
  MAX_MANA_LEVEL,
  PLAYER_UNITS,
  createDefaultProgress,
  getStageConfig,
  getStageMeta,
} from './data';
import {
  BOW_MAX_TARGET_X,
  CartoonWarsEngine,
  TURRET_X,
  TURRET_Y,
  computeParabolicLaunch,
} from './engine';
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

  it('summons unlocked units, deducts mana, and enforces cooldowns', () => {
    const progress = createDefaultProgress();
    const eng = new CartoonWarsEngine(progress);
    eng.startBattle('campaign', 1);
    eng.mana = 100;

    expect(eng.summonUnit('swordsman')).toBe(true);
    expect(eng.mana).toBe(75);
    expect(eng.unitCooldowns.swordsman).toBeGreaterThan(0);
    expect(eng.summonUnit('swordsman')).toBe(false);
    expect(eng.summonUnit('golem')).toBe(false);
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
  });

  it('gates Meteor Strike Ultimate behind Max Mana Level 8 + Full Mana bar and drains 100% mana on cast', () => {
    const progress = createDefaultProgress();
    progress.unlockedPowers = ['meteor', 'freeze', 'battle_cry'];
    const eng = new CartoonWarsEngine(progress);
    eng.startBattle('campaign', 1);

    // Locked at Lv. 1 Mana
    expect(eng.getMeteorLockedReason()).toBe('Lv.8 Mana');
    expect(eng.triggerSpecialPower('meteor')).toBe(false);

    // Upgrade to Max Mana Lv. 8, but mana bar not full yet
    eng.manaLevel = MAX_MANA_LEVEL;
    eng.maxMana = 450;
    eng.mana = 200;
    expect(eng.getMeteorLockedReason()).toBe('Full Mana');
    expect(eng.triggerSpecialPower('meteor')).toBe(false);

    // Fill mana bar to 100%: Ultimate unlocks!
    eng.mana = eng.maxMana;
    expect(eng.getMeteorLockedReason()).toBeNull();
    expect(eng.triggerSpecialPower('meteor')).toBe(true);
    expect(eng.targetingMeteor).toBe(true);
    expect(eng.triggerSpecialPower('meteor', 1100)).toBe(true);
    expect(eng.targetingMeteor).toBe(false);
    expect(eng.mana).toBe(0);
    expect(eng.powerCooldowns.meteor).toBe(60);

    // Tactical powers work normally
    expect(eng.triggerSpecialPower('freeze')).toBe(true);
    expect(eng.freezeWaveTimer).toBeGreaterThan(0);
    expect(eng.triggerSpecialPower('battle_cry')).toBe(true);
    expect(eng.battleCryTimer).toBeGreaterThan(0);
  });

  it('computes exact analytical launch velocity from turret origin', () => {
    const { vx, vy, flightTime } = computeParabolicLaunch(TURRET_X, TURRET_Y, 1200, 500);
    const endX = TURRET_X + vx * flightTime;
    const endY = TURRET_Y + vy * flightTime + 0.5 * 720 * flightTime * flightTime;
    expect(endX).toBeCloseTo(1200, 2);
    expect(endY).toBeCloseTo(500, 2);
  });

  it('awards victory gold and triggers onBattleEnd when enemy castle falls', () => {
    const progress = createDefaultProgress();
    let endedOutcome: string | null = null;
    const eng = new CartoonWarsEngine(progress, (res) => {
      endedOutcome = res.outcome;
    });
    eng.startBattle('campaign', 1);
    eng.enemyCastleHp = 0;
    eng.step(0.016);
    expect(endedOutcome).toBe('victory');
    expect(eng.result?.goldEarned).toBeGreaterThan(0);
  });

  it('round-trips Base64 save backup and restore cleanly', () => {
    const progress = createDefaultProgress();
    progress.gold = 777;
    progress.highestStageCleared = 6;
    progress.unlockedUnits = PLAYER_UNITS.map((u) => u.id);
    const code = encodeSaveBackup(progress);
    const restored = decodeSaveBackup(code);
    expect(restored).not.toBeNull();
    expect(restored?.gold).toBe(777);
    expect(restored?.highestStageCleared).toBe(6);
    expect(restored?.unlockedUnits.length).toBe(8);
    expect(decodeSaveBackup('not-valid-base64!!!')).toBeNull();
  });
});
