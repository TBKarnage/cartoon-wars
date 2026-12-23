import { describe, expect, it } from 'vitest';
import {
  MAX_MANA_LEVEL,
  PLAYER_UNITS,
  createDefaultProgress,
  getStageConfig,
} from './data';
import { CartoonWarsEngine, TURRET_X, TURRET_Y, computeParabolicLaunch } from './engine';
import { decodeSaveBackup, encodeSaveBackup } from './storage';

describe('Cartoon Wars engine & data', () => {
  it('computes a parabolic bow trajectory that lands accurately at the target', () => {
    const targetX = 940;
    const targetY = 550;
    const { vx, vy, flightTime } = computeParabolicLaunch(TURRET_X, TURRET_Y, targetX, targetY);
    const endX = TURRET_X + vx * flightTime;
    const endY = TURRET_Y + vy * flightTime + 0.5 * 720 * flightTime * flightTime;
    expect(endX).toBeCloseTo(targetX, 1);
    expect(endY).toBeCloseTo(targetY, 1);
    expect(vx).toBeGreaterThan(100);
  });

  it('spawns bosses every 5th stage with scaling enemy HP', () => {
    const s1 = getStageConfig(1, 'normal');
    const s5 = getStageConfig(5, 'normal');
    const s10 = getStageConfig(10, 'normal');
    expect(s1.bossId).toBeNull();
    expect(s5.bossId).toBe('boss_warlord');
    expect(s10.bossId).toBe('boss_dragon');
    expect(s10.enemyCastleMaxHp).toBeGreaterThan(s5.enemyCastleMaxHp);
    expect(s5.enemyCastleMaxHp).toBeGreaterThan(s1.enemyCastleMaxHp);
  });

  it('summons unlocked units, deducts mana, and enforces cooldowns', () => {
    const progress = createDefaultProgress();
    const eng = new CartoonWarsEngine(progress);
    eng.startBattle('campaign', 1);
    eng.mana = 100;

    expect(eng.summonUnit('swordsman')).toBe(true);
    expect(eng.mana).toBe(75);
    expect(eng.unitCooldowns.swordsman).toBeGreaterThan(0);
    // Cooldown prevents instant double summon
    expect(eng.summonUnit('swordsman')).toBe(false);
    // Locked tier-8 unit cannot be summoned yet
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

  it('fires bow projectiles and triggers special powers cleanly', () => {
    const progress = createDefaultProgress();
    progress.unlockedPowers = ['meteor', 'freeze', 'battle_cry'];
    const eng = new CartoonWarsEngine(progress);
    eng.startBattle('campaign', 1);

    expect(eng.fireBow(780, 560)).toBe(true);
    expect(eng.projectiles.length).toBe(1);
    expect(eng.bowCooldown).toBeGreaterThan(0);

    // Meteor targeting then casting
    expect(eng.triggerSpecialPower('meteor')).toBe(true);
    expect(eng.targetingMeteor).toBe(true);
    expect(eng.triggerSpecialPower('meteor', 1100)).toBe(true);
    expect(eng.targetingMeteor).toBe(false);
    expect(eng.powerCooldowns.meteor).toBeGreaterThan(0);

    expect(eng.triggerSpecialPower('freeze')).toBe(true);
    expect(eng.freezeWaveTimer).toBeGreaterThan(0);

    expect(eng.triggerSpecialPower('battle_cry')).toBe(true);
    expect(eng.battleCryTimer).toBeGreaterThan(0);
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
