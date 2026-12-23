import { soundFx } from './audio';
import {
  ARROW_TYPE_MAP,
  DIFFICULTIES,
  ENEMY_CASTLE_X,
  ENEMY_UNITS,
  GROUND_Y,
  MAX_MANA_LEVEL,
  METEOR_MANA_COST,
  PLAYER_CASTLE_X,
  PLAYER_UNIT_MAP,
  PLAYER_UNITS,
  SECRET_ENDLESS_WAVE_GOAL,
  SPECIAL_POWERS,
  SPECIAL_POWER_MAP,
  WORLD_WIDTH,
  getBaseManaRegen,
  getBowDamage,
  getBowReloadSec,
  getInMatchManaUpgradeCost,
  getMaxManaPool,
  getPlayerCastleMaxHp,
  getStageConfig,
  getStageMeta,
  getUnitStatMultiplier,
} from './data';
import type {
  ArrowTypeId,
  BattleHudSnapshot,
  BattleResult,
  BattleUnit,
  EnemyUnitId,
  FloatingText,
  GameMode,
  LightningBoltEffect,
  MatchStats,
  Particle,
  PlayerUnitId,
  Projectile,
  SaveProgress,
  SpecialPowerId,
} from './types';

export const TURRET_X = PLAYER_CASTLE_X + 26;
export const TURRET_Y = GROUND_Y - 124;
export const ARROW_GRAVITY = 720;
export const BOW_MAX_TARGET_X = ENEMY_CASTLE_X - 240;

export interface AimState {
  active: boolean;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  flightTime: number;
}

export function computeParabolicLaunch(
  originX: number,
  originY: number,
  targetX: number,
  targetY: number,
  gravity = ARROW_GRAVITY,
  maxTargetX = WORLD_WIDTH - 40,
): { vx: number; vy: number; flightTime: number; targetX: number; targetY: number } {
  const clampedTargetX = Math.max(originX + 75, Math.min(maxTargetX, targetX));
  const clampedTargetY = Math.max(120, Math.min(GROUND_Y, targetY));
  const dx = clampedTargetX - originX;
  const dy = clampedTargetY - originY;
  // Scale flight time gently by horizontal distance so close shots feel snappy and far shots arc nicely
  const flightTime = Math.max(0.34, Math.min(1.36, dx / 780 + 0.18));
  const vx = dx / flightTime;
  const vy = (dy - 0.5 * gravity * flightTime * flightTime) / flightTime;
  return { vx, vy, flightTime, targetX: clampedTargetX, targetY: clampedTargetY };
}

export class CartoonWarsEngine {
  public units: BattleUnit[] = [];
  public projectiles: Projectile[] = [];
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];
  public lightningBolts: LightningBoltEffect[] = [];
  public lightningFlash = 0;

  public mode: GameMode = 'campaign';
  public stage = 1;
  public endlessWave = 1;
  public isDemoSkirmish = false;

  public playerCastleHp = 500;
  public playerCastleMaxHp = 500;
  public enemyCastleHp = 500;
  public enemyCastleMaxHp = 500;

  public mana = 60;
  public maxMana = 100;
  public manaLevel = 1;
  public manaPerSec = 8;

  public battleGoldEarned = 0;
  public kills = 0;
  public bossesDefeated = 0;
  public elapsedSec = 0;

  // Per-match statistics
  public unitsProduced = 0;
  public unitsProducedByType: Partial<Record<PlayerUnitId, number>> = {};
  public unitsLost = 0;
  public arrowsFired = 0;
  public arrowHits = 0;
  public powersUsed = 0;
  public powersUsedByType: Partial<Record<SpecialPowerId, number>> = {};
  public damageDealt = 0;
  public healingDone = 0;
  public peakManaLevel = 1;
  public manaSpent = 0;

  public speedMultiplier: 1 | 2 = 1;
  public paused = false;
  public autoFollow = true;
  public cameraX = 0;
  public viewportWorldWidth = 1280;
  public screenShake = 0;

  public selectedArrow: ArrowTypeId = 'standard';
  public bowCooldown = 0;
  public bowCooldownMax = 0.95;
  public bowAngle = -0.35;
  public aim: AimState = { active: false, targetX: 620, targetY: GROUND_Y - 30, vx: 480, vy: -220, flightTime: 0.78 };

  public unitCooldowns: Record<PlayerUnitId, number>;
  public unitCooldownMax: Record<PlayerUnitId, number>;
  public powerCooldowns: Record<SpecialPowerId, number>;
  public powerCooldownMax: Record<SpecialPowerId, number>;

  public targetingMeteor = false;
  public battleCryTimer = 0;
  public freezeWaveTimer = 0;
  public timeWarpTimer = 0;
  public aegisTimer = 0;
  public secretUnlockPopupOpen = false;
  public result: BattleResult | null = null;

  private progress: SaveProgress;
  private nextUid = 1;
  private spawnTimer = 1.0;
  private bossSpawnedForStage = false;
  private endlessWaveTimer = 0;
  private demoPlayerSpawnTimer = 0.8;
  private secretUnlockTriggeredThisRun = false;
  private onBattleEnd?: (result: BattleResult) => void;
  private onSecretUnlock?: () => void;

  constructor(
    progress: SaveProgress,
    onBattleEnd?: (result: BattleResult) => void,
    onSecretUnlock?: () => void,
  ) {
    this.progress = progress;
    this.onBattleEnd = onBattleEnd;
    this.onSecretUnlock = onSecretUnlock;
    this.unitCooldowns = {
      swordsman: 0,
      archer: 0,
      shield_knight: 0,
      spearman: 0,
      mage: 0,
      ninja: 0,
      angel: 0,
      golem: 0,
    };
    this.unitCooldownMax = Object.fromEntries(
      PLAYER_UNITS.map((u) => [u.id, u.spawnCooldown]),
    ) as Record<PlayerUnitId, number>;
    this.powerCooldowns = Object.fromEntries(
      SPECIAL_POWERS.map((p) => [p.id, 0]),
    ) as Record<SpecialPowerId, number>;
    this.powerCooldownMax = Object.fromEntries(
      SPECIAL_POWERS.map((p) => [p.id, p.cooldown]),
    ) as Record<SpecialPowerId, number>;
  }

  public updateProgressRef(progress: SaveProgress): void {
    this.progress = progress;
    if (!progress.unlockedArrows.includes(this.selectedArrow)) {
      this.selectedArrow = progress.selectedArrow;
    }
  }

  public startTitleSkirmish(): void {
    this.resetWorld();
    this.isDemoSkirmish = true;
    this.mode = 'campaign';
    this.stage = 3;
    this.playerCastleMaxHp = 9999;
    this.playerCastleHp = 9999;
    this.enemyCastleMaxHp = 9999;
    this.enemyCastleHp = 9999;
    this.cameraX = 560;
    this.autoFollow = false;
    this.spawnTimer = 0.5;
    this.demoPlayerSpawnTimer = 0.4;
    // Seed a lively initial skirmish in center screen
    this.spawnPlayerUnitInternal('swordsman', 860);
    this.spawnPlayerUnitInternal('archer', 740);
    this.spawnPlayerUnitInternal('shield_knight', 930);
    this.spawnEnemyUnitInternal('red_imp', 1320);
    this.spawnEnemyUnitInternal('green_goblin', 1400);
    this.spawnEnemyUnitInternal('purple_wizard', 1560);
  }

  public startBattle(mode: GameMode, stage: number): void {
    this.resetWorld();
    this.isDemoSkirmish = false;
    this.mode = mode;
    this.stage = Math.max(1, stage);
    this.endlessWave = 1;
    this.endlessWaveTimer = 0;

    const cfg = getStageConfig(mode === 'endless' ? 1 : this.stage, this.progress.difficulty);
    this.playerCastleMaxHp = getPlayerCastleMaxHp(this.progress.castleHpLevel);
    this.playerCastleHp = this.playerCastleMaxHp;
    this.enemyCastleMaxHp = mode === 'endless' ? 999999 : cfg.enemyCastleMaxHp;
    this.enemyCastleHp = this.enemyCastleMaxHp;

    this.manaLevel = 1;
    this.peakManaLevel = 1;
    this.maxMana = getMaxManaPool(this.progress.manaEconLevel, this.manaLevel);
    this.manaPerSec = getBaseManaRegen(this.progress.manaEconLevel, this.manaLevel);
    this.mana = Math.min(this.maxMana, 45);
    this.selectedArrow = this.progress.selectedArrow;
    this.bowCooldownMax = getBowReloadSec(this.progress.bowReloadLevel);
    this.bowCooldown = 0;
    this.spawnTimer = 1.6;
    this.bossSpawnedForStage = false;
    this.autoFollow = true;
    this.cameraX = 0;
  }

  private resetWorld(): void {
    this.units = [];
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.lightningBolts = [];
    this.lightningFlash = 0;
    this.battleGoldEarned = 0;
    this.kills = 0;
    this.bossesDefeated = 0;
    this.elapsedSec = 0;
    this.unitsProduced = 0;
    this.unitsProducedByType = {};
    this.unitsLost = 0;
    this.arrowsFired = 0;
    this.arrowHits = 0;
    this.powersUsed = 0;
    this.powersUsedByType = {};
    this.damageDealt = 0;
    this.healingDone = 0;
    this.peakManaLevel = 1;
    this.manaSpent = 0;
    this.paused = false;
    this.screenShake = 0;
    this.targetingMeteor = false;
    this.battleCryTimer = 0;
    this.freezeWaveTimer = 0;
    this.timeWarpTimer = 0;
    this.aegisTimer = 0;
    this.secretUnlockPopupOpen = false;
    this.secretUnlockTriggeredThisRun = false;
    this.result = null;
    this.aim.active = false;
    for (const u of PLAYER_UNITS) {
      this.unitCooldowns[u.id] = 0;
    }
    for (const p of SPECIAL_POWERS) {
      this.powerCooldowns[p.id] = 0;
    }
  }

  public dismissSecretUnlockPopup(): void {
    this.secretUnlockPopupOpen = false;
    this.paused = false;
  }

  public setViewportWorldWidth(width: number): void {
    this.viewportWorldWidth = Math.max(540, Math.min(WORLD_WIDTH, width));
    this.clampCamera();
  }

  public setCameraX(x: number, disableAutoFollow = true): void {
    if (disableAutoFollow) this.autoFollow = false;
    this.cameraX = x;
    this.clampCamera();
  }

  public panCamera(deltaX: number): void {
    this.autoFollow = false;
    this.cameraX += deltaX;
    this.clampCamera();
  }

  public toggleAutoFollow(): void {
    this.autoFollow = !this.autoFollow;
  }

  public toggleSpeed(): void {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
  }

  public togglePause(force?: boolean): void {
    this.paused = force !== undefined ? force : !this.paused;
  }

  public selectArrow(arrow: ArrowTypeId): void {
    if (this.progress.unlockedArrows.includes(arrow)) {
      this.selectedArrow = arrow;
    }
  }

  public getManaUpgradeCost(): number {
    return getInMatchManaUpgradeCost(this.manaLevel);
  }

  public upgradeManaInMatch(): boolean {
    if (this.result || this.isDemoSkirmish) return false;
    if (this.manaLevel >= MAX_MANA_LEVEL) return false;
    const cost = this.getManaUpgradeCost();
    if (this.mana < cost) return false;
    this.mana -= cost;
    this.manaSpent += cost;
    this.manaLevel += 1;
    this.peakManaLevel = Math.max(this.peakManaLevel, this.manaLevel);
    this.maxMana = getMaxManaPool(this.progress.manaEconLevel, this.manaLevel);
    this.manaPerSec = getBaseManaRegen(this.progress.manaEconLevel, this.manaLevel);
    soundFx.playManaUpgrade();
    this.addFloatingText(PLAYER_CASTLE_X + 20, GROUND_Y - 150, `MANA LV.${this.manaLevel}!`, '#2563eb', 1.2);
    this.spawnRing(PLAYER_CASTLE_X + 20, GROUND_Y - 90, '#38bdf8', 58);
    return true;
  }

  public summonUnit(unitId: PlayerUnitId): boolean {
    if (this.result || this.isDemoSkirmish) return false;
    if (!this.progress.unlockedUnits.includes(unitId)) return false;
    const def = PLAYER_UNIT_MAP[unitId];
    if (this.unitCooldowns[unitId] > 0) return false;
    if (this.mana < def.manaCost) return false;

    this.mana -= def.manaCost;
    this.manaSpent += def.manaCost;
    this.unitCooldowns[unitId] = def.spawnCooldown;
    this.unitsProduced += 1;
    this.unitsProducedByType[unitId] = (this.unitsProducedByType[unitId] ?? 0) + 1;
    this.spawnPlayerUnitInternal(unitId, PLAYER_CASTLE_X + 74 + Math.random() * 14);
    soundFx.playSummon(def.tier);
    return true;
  }

  public updateAim(worldX: number, worldY: number, active: boolean): void {
    const launch = computeParabolicLaunch(
      TURRET_X,
      TURRET_Y,
      worldX,
      worldY,
      ARROW_GRAVITY,
      BOW_MAX_TARGET_X,
    );
    this.aim.active = active;
    this.aim.targetX = launch.targetX;
    this.aim.targetY = launch.targetY;
    this.aim.vx = launch.vx;
    this.aim.vy = launch.vy;
    this.aim.flightTime = launch.flightTime;
    this.bowAngle = Math.atan2(launch.vy, launch.vx);
  }

  public fireBow(worldX?: number, worldY?: number): boolean {
    if (this.result || this.isDemoSkirmish) return false;
    if (this.bowCooldown > 0) return false;

    if (worldX !== undefined && worldY !== undefined) {
      this.updateAim(worldX, worldY, false);
    }

    const arrowDef = ARROW_TYPE_MAP[this.selectedArrow];
    const baseDmg = getBowDamage(this.progress.bowDamageLevel);
    const dmg = Math.round(baseDmg * arrowDef.damageMult);
    const reload = getBowReloadSec(this.progress.bowReloadLevel) * arrowDef.reloadMult;
    this.bowCooldownMax = reload;
    this.bowCooldown = reload;
    this.arrowsFired += 1;

    const launch = computeParabolicLaunch(
      TURRET_X,
      TURRET_Y,
      this.aim.targetX,
      this.aim.targetY,
      ARROW_GRAVITY,
      BOW_MAX_TARGET_X,
    );
    this.bowAngle = Math.atan2(launch.vy, launch.vx);

    const kind =
      this.selectedArrow === 'piercing'
        ? 'arrow_piercing'
        : this.selectedArrow === 'explosive'
          ? 'arrow_explosive'
          : 'arrow_standard';

    // Spawn at exact (TURRET_X, TURRET_Y) so projectile follows the exact predicted trajectory arc
    this.projectiles.push({
      uid: this.nextUid++,
      team: 'player',
      kind,
      x: TURRET_X,
      y: TURRET_Y,
      vx: launch.vx,
      vy: launch.vy,
      gravity: ARROW_GRAVITY,
      damage: dmg,
      splashRadius: arrowDef.splashRadius,
      pierceLeft: arrowDef.pierceCount,
      knockback: arrowDef.knockback,
      hitUids: [],
      color: arrowDef.color,
      radius: this.selectedArrow === 'piercing' ? 9 : 7,
      life: 4.5,
      countedBowHit: false,
    });

    soundFx.playBowTwang(this.selectedArrow);
    return true;
  }

  public getMeteorLockedReason(): string | null {
    if (this.mana < METEOR_MANA_COST) {
      return `${METEOR_MANA_COST} Mana`;
    }
    return null;
  }

  private recordPowerUse(powerId: SpecialPowerId): void {
    this.powersUsed += 1;
    this.powersUsedByType[powerId] = (this.powersUsedByType[powerId] ?? 0) + 1;
  }

  public triggerSpecialPower(powerId: SpecialPowerId, targetWorldX?: number): boolean {
    if (this.result || this.isDemoSkirmish) return false;
    if (!this.progress.unlockedPowers.includes(powerId)) return false;
    if (this.powerCooldowns[powerId] > 0) return false;

    const def = SPECIAL_POWER_MAP[powerId];
    const effectiveStage = this.mode === 'endless' ? this.endlessWave : this.stage;

    if (powerId === 'meteor') {
      if (this.getMeteorLockedReason() !== null) {
        this.targetingMeteor = false;
        return false;
      }
      if (targetWorldX === undefined && !this.targetingMeteor) {
        this.targetingMeteor = true;
        return true;
      }
      const strikeX = targetWorldX ?? this.getFrontlineX();
      this.targetingMeteor = false;
      this.mana = Math.max(0, this.mana - METEOR_MANA_COST);
      this.manaSpent += METEOR_MANA_COST;
      this.powerCooldowns.meteor = def.cooldown;
      this.recordPowerUse('meteor');
      this.launchMeteorStrike(strikeX);
      return true;
    }

    if (powerId === 'freeze') {
      this.powerCooldowns.freeze = def.cooldown;
      this.freezeWaveTimer = 5.0;
      this.recordPowerUse('freeze');
      const frostDmg = 28 + effectiveStage * 5;
      for (const u of this.units) {
        if (u.team === 'enemy' && !u.dying) {
          u.frozenTimer = Math.max(u.frozenTimer, 5.0);
          this.applyDamageToUnit(u, frostDmg, 10, false, '#0ea5e9');
          for (let i = 0; i < 6; i += 1) {
            this.particles.push({
              x: u.x,
              y: u.y - 26,
              vx: (Math.random() - 0.5) * 140,
              vy: -Math.random() * 140 - 30,
              gravity: 340,
              size: 5 + Math.random() * 4,
              color: '#38bdf8',
              alpha: 1,
              life: 0.65,
              maxLife: 0.65,
              shape: 'ice',
            });
          }
        }
      }
      soundFx.playFreeze();
      this.addFloatingText(this.cameraX + this.viewportWorldWidth * 0.5, 210, 'FREEZE WAVE!', '#0284c7', 1.45);
      return true;
    }

    if (powerId === 'battle_cry') {
      this.powerCooldowns.battle_cry = def.cooldown;
      this.battleCryTimer = 8.0;
      this.recordPowerUse('battle_cry');
      for (const u of this.units) {
        if (u.team === 'player' && !u.dying) {
          this.spawnRing(u.x, u.y - 24, '#facc15', 38);
        }
      }
      soundFx.playBattleCry();
      this.addFloatingText(this.cameraX + this.viewportWorldWidth * 0.5, 210, 'BATTLE CRY! +45% DMG', '#ca8a04', 1.4);
      return true;
    }

    if (powerId === 'lightning_storm') {
      this.powerCooldowns.lightning_storm = def.cooldown;
      this.recordPowerUse('lightning_storm');
      const shockDmg = Math.round(165 + effectiveStage * 22 + (this.progress.bowDamageLevel - 1) * 14);
      const targets = this.units
        .filter((u) => u.team === 'enemy' && !u.dying)
        .sort((a, b) => {
          if (Boolean(a.isBoss) !== Boolean(b.isBoss)) return a.isBoss ? -1 : 1;
          return a.x - b.x;
        })
        .slice(0, 8);

      if (targets.length > 0) {
        for (const enemy of targets) {
          this.spawnLightningBolt(enemy.x, enemy.y - 24 * enemy.scale);
          enemy.frozenTimer = Math.max(enemy.frozenTimer, 1.4);
          this.applyDamageToUnit(enemy, shockDmg, 68, true, '#facc15');
          this.spawnRing(enemy.x, enemy.y - 20, '#facc15', 56);
        }
      } else {
        const baseX = this.getFrontlineX();
        for (let i = 0; i < 4; i += 1) {
          const sx = Math.max(PLAYER_CASTLE_X + 160, Math.min(ENEMY_CASTLE_X - 160, baseX + (i - 1.5) * 120));
          this.spawnLightningBolt(sx, GROUND_Y - 12);
          this.spawnRing(sx, GROUND_Y - 10, '#facc15', 52);
        }
      }
      this.lightningFlash = 0.28;
      this.screenShake = Math.max(this.screenShake, 0.36);
      soundFx.playLightningStorm();
      this.addFloatingText(this.cameraX + this.viewportWorldWidth * 0.5, 200, 'CHAIN LIGHTNING!', '#eab308', 1.5);
      return true;
    }

    if (powerId === 'time_warp') {
      this.powerCooldowns.time_warp = def.cooldown;
      this.timeWarpTimer = 7.0;
      this.recordPowerUse('time_warp');
      // Instantly reset all unit summon cooldowns!
      for (const u of PLAYER_UNITS) {
        this.unitCooldowns[u.id] = 0;
      }
      this.spawnRing(PLAYER_CASTLE_X + 20, GROUND_Y - 90, '#a855f7', 96);
      for (const u of this.units) {
        if (u.team === 'player' && !u.dying) {
          this.spawnRing(u.x, u.y - 26, '#c084fc', 42);
        }
      }
      soundFx.playTimeWarp();
      this.addFloatingText(this.cameraX + this.viewportWorldWidth * 0.5, 205, 'CHRONO OVERDRIVE! 2x MANA', '#9333ea', 1.45);
      return true;
    }

    if (powerId === 'titan_aegis') {
      this.powerCooldowns.titan_aegis = def.cooldown;
      this.aegisTimer = 6.0;
      this.recordPowerUse('titan_aegis');
      const castleRepair = Math.min(
        this.playerCastleMaxHp - this.playerCastleHp,
        Math.round(this.playerCastleMaxHp * 0.25),
      );
      if (castleRepair > 0) {
        this.playerCastleHp += castleRepair;
        this.healingDone += castleRepair;
        this.addFloatingText(PLAYER_CASTLE_X + 20, GROUND_Y - 155, `+${castleRepair} HP`, '#10b981', 1.25);
      }
      this.spawnRing(PLAYER_CASTLE_X + 20, GROUND_Y - 80, '#10b981', 110);
      for (const u of this.units) {
        if (u.team === 'player' && !u.dying) {
          const healAmt = Math.max(0, u.maxHp - u.hp);
          if (healAmt > 0) {
            u.hp = u.maxHp;
            this.healingDone += healAmt;
            this.addFloatingText(u.x, u.y - 54 * u.scale, `+${healAmt}`, '#10b981', 1.0);
          }
          this.spawnRing(u.x, u.y - 24, '#34d399', 46);
        }
      }
      soundFx.playDivineAegis();
      this.addFloatingText(this.cameraX + this.viewportWorldWidth * 0.5, 205, 'DIVINE AEGIS! SHIELD & HEAL', '#059669', 1.45);
      return true;
    }

    return false;
  }

  private spawnLightningBolt(targetX: number, targetY: number): void {
    const segments = 7;
    const startX = targetX + (Math.random() - 0.5) * 90;
    const startY = -20;
    const points: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];
    for (let i = 1; i < segments; i += 1) {
      const t = i / segments;
      const jitter = (Math.random() - 0.5) * 58;
      points.push({
        x: startX + (targetX - startX) * t + jitter,
        y: startY + (targetY - startY) * t,
      });
    }
    points.push({ x: targetX, y: targetY });
    this.lightningBolts.push({
      targetX,
      targetY,
      points,
      life: 0.42,
      maxLife: 0.42,
    });
    for (let i = 0; i < 8; i += 1) {
      this.particles.push({
        x: targetX,
        y: targetY,
        vx: (Math.random() - 0.5) * 260,
        vy: -Math.random() * 190 - 40,
        gravity: 460,
        size: 5 + Math.random() * 4,
        color: i % 2 === 0 ? '#facc15' : '#fef08a',
        alpha: 1,
        life: 0.4,
        maxLife: 0.4,
        shape: 'star',
      });
    }
  }

  public cancelMeteorTargeting(): void {
    this.targetingMeteor = false;
  }

  private launchMeteorStrike(centerX: number): void {
    const effectiveStage = this.mode === 'endless' ? this.endlessWave : this.stage;
    const clampedX = Math.max(PLAYER_CASTLE_X + 160, Math.min(BOW_MAX_TARGET_X - 40, centerX));
    const dmg = Math.round(145 + effectiveStage * 18 + (this.progress.bowDamageLevel - 1) * 12);
    for (let i = 0; i < 4; i += 1) {
      const offset = (i - 1.5) * 86 + (Math.random() - 0.5) * 26;
      const targetX = Math.max(PLAYER_CASTLE_X + 140, Math.min(BOW_MAX_TARGET_X, clampedX + offset));
      this.projectiles.push({
        uid: this.nextUid++,
        team: 'player',
        kind: 'meteor',
        x: targetX - 240 - i * 38,
        y: -70 - i * 95,
        vx: 320,
        vy: 640,
        gravity: 220,
        damage: dmg,
        splashRadius: 112,
        pierceLeft: 1,
        knockback: 115,
        hitUids: [],
        color: '#f97316',
        radius: 22,
        life: 3.5,
      });
    }
    soundFx.playMeteorUltimate();
    this.screenShake = 0.4;
    this.addFloatingText(clampedX, 195, 'METEOR STRIKE!', '#ea580c', 1.55);
  }

  private spawnPlayerUnitInternal(unitId: PlayerUnitId, x: number): BattleUnit {
    const def = PLAYER_UNIT_MAP[unitId];
    const mult = getUnitStatMultiplier(this.progress.unitLevels[unitId] ?? 1);
    const maxHp = Math.round(def.hp * mult);
    const damage = Math.round(def.damage * mult);
    const unit: BattleUnit = {
      uid: this.nextUid++,
      team: 'player',
      defId: unitId,
      name: def.name,
      x,
      y: GROUND_Y,
      vx: 0,
      hp: maxHp,
      maxHp,
      damage,
      range: def.range,
      speed: def.speed,
      attackCooldown: def.attackCooldown,
      attackTimer: 0.15,
      attackAnim: 0,
      walkPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      knockback: def.knockback,
      knockbackResist: def.knockbackResist,
      scale: def.scale,
      color: '#1b1d24',
      accentColor: '#ffffff',
      isRanged: def.isRanged,
      pierceCount: def.pierceCount,
      splashRadius: def.splashRadius,
      critChance: def.critChance,
      healAmount: def.healAmount ? Math.round(def.healAmount * mult) : undefined,
      healRadius: def.healRadius,
      goldReward: 0,
      frozenTimer: 0,
      dying: false,
      deathTimer: 0,
      deathRot: 0,
      deathVx: 0,
      deathVy: 0,
    };
    this.units.push(unit);
    return unit;
  }

  private spawnEnemyUnitInternal(enemyId: EnemyUnitId, x: number): BattleUnit {
    const def = ENEMY_UNITS[enemyId];
    const effectiveStage = this.mode === 'endless' ? this.endlessWave : this.stage;
    const cfg = getStageConfig(effectiveStage, this.progress.difficulty);
    const diff = DIFFICULTIES[this.progress.difficulty];
    const hpScale = this.isDemoSkirmish ? 1.0 : cfg.enemyStatScale;
    const dmgScale = this.isDemoSkirmish ? 1.0 : (1 + (effectiveStage - 1) * 0.1) * diff.enemyDmgMult;
    const maxHp = Math.round(def.hp * hpScale);
    const damage = Math.round(def.damage * dmgScale);

    const unit: BattleUnit = {
      uid: this.nextUid++,
      team: 'enemy',
      defId: enemyId,
      name: def.name,
      x,
      y: GROUND_Y,
      vx: 0,
      hp: maxHp,
      maxHp,
      damage,
      range: def.range,
      speed: def.speed,
      attackCooldown: def.attackCooldown,
      attackTimer: 0.2,
      attackAnim: 0,
      walkPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      knockback: def.knockback,
      knockbackResist: def.knockbackResist,
      scale: def.scale,
      color: def.color,
      accentColor: def.accentColor,
      isBoss: def.isBoss,
      isBomber: def.isBomber,
      isRanged: def.isRanged,
      splashRadius: def.splashRadius,
      goldReward: Math.max(4, Math.round(def.goldReward * diff.goldMult)),
      frozenTimer: 0,
      dying: false,
      deathTimer: 0,
      deathRot: 0,
      deathVx: 0,
      deathVy: 0,
    };
    this.units.push(unit);
    return unit;
  }

  public step(rawDt: number): void {
    const clampedDt = Math.min(0.05, Math.max(0, rawDt));
    if (this.paused && !this.isDemoSkirmish) return;

    const dt = clampedDt * (this.isDemoSkirmish ? 1 : this.speedMultiplier);

    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - clampedDt);
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - clampedDt);
    }
    if (this.lightningBolts.length > 0) {
      this.lightningBolts = this.lightningBolts
        .map((b) => ({ ...b, life: b.life - clampedDt }))
        .filter((b) => b.life > 0);
    }

    if (this.result && !this.isDemoSkirmish) {
      this.updateParticles(clampedDt);
      this.updateFloatingTexts(clampedDt);
      return;
    }

    this.elapsedSec += dt;

    // Regenerate Mana & Cooldowns
    if (!this.isDemoSkirmish) {
      const manaMult = this.timeWarpTimer > 0 ? 2 : 1;
      this.mana = Math.min(this.maxMana, this.mana + this.manaPerSec * manaMult * dt);
      if (this.bowCooldown > 0) this.bowCooldown = Math.max(0, this.bowCooldown - dt);
      for (const u of PLAYER_UNITS) {
        if (this.unitCooldowns[u.id] > 0) {
          this.unitCooldowns[u.id] = Math.max(0, this.unitCooldowns[u.id] - dt);
        }
      }
      for (const p of SPECIAL_POWERS) {
        if (this.powerCooldowns[p.id] > 0) {
          this.powerCooldowns[p.id] = Math.max(0, this.powerCooldowns[p.id] - dt);
        }
      }
      if (this.battleCryTimer > 0) this.battleCryTimer = Math.max(0, this.battleCryTimer - dt);
      if (this.freezeWaveTimer > 0) this.freezeWaveTimer = Math.max(0, this.freezeWaveTimer - dt);
      if (this.timeWarpTimer > 0) this.timeWarpTimer = Math.max(0, this.timeWarpTimer - dt);
      if (this.aegisTimer > 0) this.aegisTimer = Math.max(0, this.aegisTimer - dt);
    }

    // Spawners
    this.updateSpawners(dt);
    if (this.paused && !this.isDemoSkirmish) return;

    // Units AI, Movement & Combat
    this.updateUnits(dt);

    // Projectiles
    this.updateProjectiles(dt);

    // Particles & Floating Numbers
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    // Camera Auto-Follow
    if (this.autoFollow && !this.isDemoSkirmish) {
      const desiredCenter = this.getFrontlineX();
      const targetCam = desiredCenter - this.viewportWorldWidth * 0.45;
      this.cameraX += (targetCam - this.cameraX) * Math.min(1, clampedDt * 3.8);
      this.clampCamera();
    }

    // Check Win / Loss
    if (!this.isDemoSkirmish && !this.result) {
      if (this.enemyCastleHp <= 0 && this.mode === 'campaign') {
        this.enemyCastleHp = 0;
        this.finishBattle('victory');
      } else if (this.playerCastleHp <= 0) {
        this.playerCastleHp = 0;
        this.finishBattle('defeat');
      }
    }
  }

  private updateSpawners(dt: number): void {
    if (this.isDemoSkirmish) {
      const playerAlive = this.units.filter((u) => u.team === 'player' && !u.dying).length;
      const enemyAlive = this.units.filter((u) => u.team === 'enemy' && !u.dying).length;
      this.demoPlayerSpawnTimer -= dt;
      if (this.demoPlayerSpawnTimer <= 0 && playerAlive < 7) {
        const pool: PlayerUnitId[] = ['swordsman', 'archer', 'shield_knight', 'spearman', 'mage', 'ninja'];
        const pick = pool[Math.floor(Math.random() * pool.length)];
        this.spawnPlayerUnitInternal(pick, 520 + Math.random() * 80);
        this.demoPlayerSpawnTimer = 1.6 + Math.random() * 1.1;
      }
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && enemyAlive < 7) {
        const epool: EnemyUnitId[] = ['red_imp', 'green_goblin', 'orange_bomber', 'purple_wizard', 'teal_brute'];
        const pick = epool[Math.floor(Math.random() * epool.length)];
        this.spawnEnemyUnitInternal(pick, 1860 - Math.random() * 80);
        this.spawnTimer = 1.6 + Math.random() * 1.1;
      }
      return;
    }

    // Endless wave progression every 24 seconds
    if (this.mode === 'endless') {
      this.endlessWaveTimer += dt;
      if (this.endlessWaveTimer >= 24) {
        const completedWave = this.endlessWave;
        this.endlessWaveTimer = 0;
        this.endlessWave += 1;
        this.bossSpawnedForStage = false;
        this.addFloatingText(
          this.cameraX + this.viewportWorldWidth * 0.5,
          195,
          `WAVE ${this.endlessWave}!`,
          '#ea580c',
          1.45,
        );

        // Secret Vault unlock: completing Wave 100 in Endless on Normal or Hard
        if (
          completedWave === SECRET_ENDLESS_WAVE_GOAL &&
          this.progress.difficulty !== 'easy' &&
          !this.progress.secretUnlocked &&
          !this.secretUnlockTriggeredThisRun
        ) {
          this.secretUnlockTriggeredThisRun = true;
          this.paused = true;
          this.secretUnlockPopupOpen = true;
          soundFx.playSecretUnlock();
          this.onSecretUnlock?.();
          return;
        }
      }
    }

    const effectiveStage = this.mode === 'endless' ? this.endlessWave : this.stage;
    const cfg = getStageConfig(effectiveStage, this.progress.difficulty);

    // Boss spawn check (every 5th stage / wave)
    if (cfg.bossId && !this.bossSpawnedForStage) {
      const triggerCondition =
        this.mode === 'endless'
          ? this.endlessWaveTimer >= 4
          : this.elapsedSec >= 10 || this.enemyCastleHp <= this.enemyCastleMaxHp * 0.72;
      if (triggerCondition) {
        this.bossSpawnedForStage = true;
        const boss = this.spawnEnemyUnitInternal(cfg.bossId, ENEMY_CASTLE_X - 95);
        this.screenShake = 0.28;
        this.addFloatingText(boss.x - 40, GROUND_Y - 190, `BOSS: ${boss.name.toUpperCase()}!`, boss.color, 1.5);
        soundFx.playBossRoar();
      }
    }

    this.spawnTimer -= dt;
    const enemyAlive = this.units.filter((u) => u.team === 'enemy' && !u.dying).length;
    if (this.spawnTimer <= 0 && enemyAlive < 24) {
      const picked = this.pickWeightedEnemy(cfg.pool);
      this.spawnEnemyUnitInternal(picked, ENEMY_CASTLE_X - 80 - Math.random() * 20);
      const jitter = 0.75 + Math.random() * 0.5;
      this.spawnTimer = cfg.spawnIntervalSec * jitter;
    }
  }

  private pickWeightedEnemy(pool: Array<{ id: EnemyUnitId; weight: number }>): EnemyUnitId {
    const total = pool.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.random() * total;
    for (const item of pool) {
      roll -= item.weight;
      if (roll <= 0) return item.id;
    }
    return pool[0].id;
  }

  private updateUnits(dt: number): void {
    const activePlayers = this.units.filter((u) => u.team === 'player' && !u.dying);
    const activeEnemies = this.units.filter((u) => u.team === 'enemy' && !u.dying);

    for (const u of this.units) {
      if (u.dying) {
        u.deathTimer += dt;
        u.x += u.deathVx * dt;
        u.y += u.deathVy * dt;
        u.deathVy += 680 * dt;
        if (u.y > GROUND_Y + 6) {
          u.y = GROUND_Y + 6;
          u.deathVx *= 0.6;
          u.deathVy = 0;
        }
        u.deathRot += (u.team === 'player' ? -5.5 : 5.5) * dt;
        continue;
      }

      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);
      if (u.frozenTimer > 0) u.frozenTimer = Math.max(0, u.frozenTimer - dt);
      if (u.attackAnim > 0) u.attackAnim = Math.max(0, u.attackAnim - dt * 3.2);

      // Apply knockback decay
      if (Math.abs(u.vx) > 2) {
        u.x += u.vx * dt;
        u.vx *= Math.pow(0.015, dt);
        u.x = Math.max(PLAYER_CASTLE_X + 52, Math.min(ENEMY_CASTLE_X - 52, u.x));
      } else {
        u.vx = 0;
      }

      const freezeFactor = u.frozenTimer > 0 ? 0.25 : 1.0;
      const crySpeedFactor = u.team === 'player' && this.battleCryTimer > 0 ? 1.35 : 1.0;
      const warpSpeedFactor = u.team === 'player' && this.timeWarpTimer > 0 ? 1.6 : 1.0;
      const cryDmgFactor = u.team === 'player' && this.battleCryTimer > 0 ? 1.45 : 1.0;

      if (u.attackTimer > 0) {
        u.attackTimer = Math.max(0, u.attackTimer - dt * freezeFactor * crySpeedFactor * warpSpeedFactor);
      }

      // Angel Cleric support logic
      if (u.healAmount && u.healRadius) {
        const allies = u.team === 'player' ? activePlayers : activeEnemies;
        const hurtAllies = allies.filter((a) => a.uid !== u.uid && a.hp < a.maxHp && Math.abs(a.x - u.x) <= u.healRadius!);
        const frontline = this.findLeadAllyX(allies, u.uid);
        const desiredX = frontline !== null ? Math.max(PLAYER_CASTLE_X + 120, frontline - 135) : ENEMY_CASTLE_X - 240;

        if (hurtAllies.length > 0 && u.attackTimer <= 0) {
          u.attackTimer = u.attackCooldown;
          u.attackAnim = 1;
          for (const ally of hurtAllies) {
            const healed = Math.min(ally.maxHp - ally.hp, u.healAmount);
            if (healed > 0) {
              ally.hp += healed;
              if (u.team === 'player' && !this.isDemoSkirmish) {
                this.healingDone += healed;
              }
              this.addFloatingText(ally.x, ally.y - 54 * ally.scale, `+${healed}`, '#16a34a', 0.95);
              this.spawnRing(ally.x, ally.y - 26, '#4ade80', 28);
            }
          }
          soundFx.playHeal();
        } else if (Math.abs(desiredX - u.x) > 22) {
          const dir = desiredX > u.x ? 1 : -1;
          u.x += dir * u.speed * freezeFactor * warpSpeedFactor * dt;
          u.walkPhase += dt * 6 * freezeFactor * warpSpeedFactor;
        }
        continue;
      }

      const opponents = u.team === 'player' ? activeEnemies : activePlayers;
      const targetCastleX = u.team === 'player' ? ENEMY_CASTLE_X - 65 : PLAYER_CASTLE_X + 65;

      // Find nearest opponent ahead or overlapping
      let target: BattleUnit | null = null;
      let bestDist = Infinity;
      for (const opp of opponents) {
        const dist = u.team === 'player' ? opp.x - u.x : u.x - opp.x;
        if (dist >= -24 && dist <= u.range && dist < bestDist) {
          bestDist = dist;
          target = opp;
        }
      }

      const distToCastle = u.team === 'player' ? targetCastleX - u.x : u.x - targetCastleX;
      const canHitCastle = distToCastle <= u.range && distToCastle >= -30;

      if (target || canHitCastle) {
        if (u.attackTimer <= 0) {
          u.attackTimer = u.attackCooldown;
          u.attackAnim = 1;
          this.performUnitAttack(u, target, opponents, canHitCastle && !target, cryDmgFactor);
        }
      } else {
        const dir = u.team === 'player' ? 1 : -1;
        u.x += dir * u.speed * freezeFactor * warpSpeedFactor * dt;
        u.walkPhase += dt * (u.speed / 12) * freezeFactor * warpSpeedFactor;
      }
    }

    // Remove finished death animations
    this.units = this.units.filter((u) => !u.dying || u.deathTimer < 0.75);
  }

  private findLeadAllyX(allies: BattleUnit[], excludeUid: number): number | null {
    let lead: number | null = null;
    for (const a of allies) {
      if (a.uid === excludeUid) continue;
      if (lead === null || a.x > lead) lead = a.x;
    }
    return lead;
  }

  private performUnitAttack(
    attacker: BattleUnit,
    primaryTarget: BattleUnit | null,
    opponents: BattleUnit[],
    hitCastle: boolean,
    dmgMult: number,
  ): void {
    const isCrit = attacker.critChance ? Math.random() < attacker.critChance : false;
    const finalDmg = Math.round(attacker.damage * dmgMult * (isCrit ? 1.85 : 1));

    // Suicide Bomber
    if (attacker.isBomber) {
      const cx = attacker.x;
      const radius = attacker.splashRadius ?? 90;
      for (const opp of opponents) {
        if (Math.abs(opp.x - cx) <= radius) {
          this.applyDamageToUnit(opp, finalDmg, attacker.knockback, false);
        }
      }
      if (Math.abs(PLAYER_CASTLE_X + 65 - cx) <= radius + 20) {
        this.damageCastle('player', finalDmg);
      }
      this.spawnExplosionParticles(cx, GROUND_Y - 26, '#f97316', 18, radius);
      soundFx.playExplosion(false);
      attacker.hp = 0;
      this.killUnit(attacker, false);
      return;
    }

    // Ranged Attackers
    if (attacker.isRanged) {
      const targetX = primaryTarget ? primaryTarget.x : attacker.team === 'player' ? ENEMY_CASTLE_X - 55 : PLAYER_CASTLE_X + 55;
      const originY = attacker.y - 42 * attacker.scale;
      const targetY = GROUND_Y - 28;
      if (attacker.defId === 'archer') {
        const launch = computeParabolicLaunch(attacker.x, originY, targetX, targetY, 640);
        this.projectiles.push({
          uid: this.nextUid++,
          team: attacker.team,
          kind: 'unit_arrow',
          x: attacker.x,
          y: originY,
          vx: launch.vx,
          vy: launch.vy,
          gravity: 640,
          damage: finalDmg,
          splashRadius: 0,
          pierceLeft: 1,
          knockback: attacker.knockback,
          hitUids: [],
          color: '#1b1d24',
          radius: 5,
          life: 2.8,
        });
        soundFx.playBowTwang(false);
      } else if (attacker.defId === 'mage') {
        const dir = attacker.team === 'player' ? 1 : -1;
        this.projectiles.push({
          uid: this.nextUid++,
          team: attacker.team,
          kind: 'fireball',
          x: attacker.x + dir * 16,
          y: originY,
          vx: dir * 360,
          vy: -45,
          gravity: 85,
          damage: finalDmg,
          splashRadius: attacker.splashRadius ?? 72,
          pierceLeft: 1,
          knockback: attacker.knockback,
          hitUids: [],
          color: '#f97316',
          radius: 10,
          life: 2.6,
        });
        soundFx.playMagicCast(false);
      } else if (attacker.defId === 'purple_wizard' || attacker.defId === 'boss_dragon') {
        const dir = -1;
        const isBossFire = attacker.defId === 'boss_dragon';
        this.projectiles.push({
          uid: this.nextUid++,
          team: 'enemy',
          kind: isBossFire ? 'boss_fire' : 'magic_bolt',
          x: attacker.x - 20,
          y: isBossFire ? attacker.y - 78 : originY,
          vx: dir * (isBossFire ? 340 : 320),
          vy: isBossFire ? 20 : -20,
          gravity: isBossFire ? 110 : 40,
          damage: finalDmg,
          splashRadius: isBossFire ? attacker.splashRadius ?? 100 : 0,
          pierceLeft: 1,
          knockback: attacker.knockback,
          hitUids: [],
          color: isBossFire ? '#fb923c' : '#9333ea',
          radius: isBossFire ? 14 : 8,
          life: 2.8,
        });
        soundFx.playMagicCast(true);
      }
      return;
    }

    // Melee / Piercing / Splash Slam
    if (hitCastle) {
      this.damageCastle(attacker.team === 'player' ? 'enemy' : 'player', finalDmg);
      return;
    }

    if (attacker.splashRadius && primaryTarget) {
      const cx = primaryTarget.x;
      for (const opp of opponents) {
        if (Math.abs(opp.x - cx) <= attacker.splashRadius) {
          this.applyDamageToUnit(opp, finalDmg, attacker.knockback, isCrit);
        }
      }
      this.spawnExplosionParticles(cx, GROUND_Y - 18, attacker.team === 'player' ? '#64748b' : attacker.color, 12, attacker.splashRadius * 0.65);
      if (attacker.scale >= 1.5) {
        this.screenShake = Math.max(this.screenShake, 0.16);
        soundFx.playGolemSlam();
      } else {
        soundFx.playShieldBash();
      }
      return;
    }

    if (attacker.pierceCount && attacker.pierceCount > 1) {
      const sorted = opponents
        .filter((opp) => {
          const dist = attacker.team === 'player' ? opp.x - attacker.x : attacker.x - opp.x;
          return dist >= -16 && dist <= attacker.range + 18;
        })
        .sort((a, b) => Math.abs(a.x - attacker.x) - Math.abs(b.x - attacker.x))
        .slice(0, attacker.pierceCount);
      for (const opp of sorted) {
        this.applyDamageToUnit(opp, finalDmg, attacker.knockback, isCrit);
      }
      soundFx.playSpearThrust();
      return;
    }

    if (primaryTarget) {
      this.applyDamageToUnit(primaryTarget, finalDmg, attacker.knockback, isCrit);
      if (attacker.defId === 'ninja') {
        soundFx.playNinjaSlash(isCrit);
      } else if (attacker.defId === 'shield_knight') {
        soundFx.playShieldBash();
      } else if (attacker.defId === 'green_goblin') {
        soundFx.playSpearThrust();
      } else {
        soundFx.playSwordClash();
      }
    }
  }

  private applyDamageToUnit(
    target: BattleUnit,
    damage: number,
    knockback: number,
    isCrit: boolean,
    customTextColor?: string,
  ): void {
    if (target.dying) return;
    let effectiveDamage = damage;
    let effectiveKnockback = knockback;
    if (target.team === 'player' && this.aegisTimer > 0) {
      effectiveDamage = Math.max(1, Math.round(damage * 0.2));
      effectiveKnockback = 0;
    }
    target.hp -= effectiveDamage;
    target.hitFlash = 0.12;
    if (target.team === 'enemy' && !this.isDemoSkirmish) {
      this.damageDealt += Math.max(0, Math.round(effectiveDamage));
    }
    const kb = effectiveKnockback * (1 - target.knockbackResist);
    if (kb > 4) {
      target.vx += (target.team === 'enemy' ? 1 : -1) * kb * 3.1;
    }

    const color =
      customTextColor ??
      (target.team === 'player' && this.aegisTimer > 0
        ? '#34d399'
        : isCrit
          ? '#facc15'
          : target.team === 'enemy'
            ? '#ffffff'
            : '#ef4444');
    this.addFloatingText(
      target.x + (Math.random() - 0.5) * 16,
      target.y - 54 * target.scale,
      isCrit ? `${effectiveDamage}!` : `${effectiveDamage}`,
      color,
      isCrit ? 1.25 : 0.95,
    );

    // Hit sparks
    for (let i = 0; i < (isCrit ? 7 : 4); i += 1) {
      this.particles.push({
        x: target.x,
        y: target.y - 30 * target.scale,
        vx: (Math.random() - 0.5) * 200,
        vy: -Math.random() * 160 - 40,
        gravity: 480,
        size: isCrit ? 6 : 4,
        color: isCrit ? '#facc15' : '#1b1d24',
        alpha: 1,
        life: 0.35,
        maxLife: 0.35,
        shape: isCrit ? 'star' : 'spark',
      });
    }

    if (target.hp <= 0) {
      target.hp = 0;
      this.killUnit(target, true);
    }
  }

  private killUnit(unit: BattleUnit, awardGold: boolean): void {
    if (unit.dying) return;
    unit.dying = true;
    unit.deathTimer = 0;
    unit.deathVx = (unit.team === 'enemy' ? 1 : -1) * (85 + Math.random() * 65);
    unit.deathVy = -170 - Math.random() * 80;

    if (!this.isDemoSkirmish) {
      if (unit.team === 'enemy') {
        this.kills += 1;
        if (unit.isBoss) this.bossesDefeated += 1;
        if (awardGold && unit.goldReward > 0) {
          this.battleGoldEarned += unit.goldReward;
          this.addFloatingText(unit.x, unit.y - 72 * unit.scale, `+${unit.goldReward}g`, '#eab308', 1.05);
        }
      } else {
        this.unitsLost += 1;
      }
    }
  }

  private damageCastle(side: 'player' | 'enemy', damage: number): void {
    if (this.isDemoSkirmish) return;
    if (side === 'player') {
      const effectiveDamage = this.aegisTimer > 0 ? Math.max(1, Math.round(damage * 0.2)) : damage;
      this.playerCastleHp = Math.max(0, this.playerCastleHp - effectiveDamage);
      this.addFloatingText(
        PLAYER_CASTLE_X + 20,
        GROUND_Y - 125,
        `-${effectiveDamage}`,
        this.aegisTimer > 0 ? '#34d399' : '#ef4444',
        1.15,
      );
    } else if (this.mode === 'campaign') {
      this.enemyCastleHp = Math.max(0, this.enemyCastleHp - damage);
      this.damageDealt += Math.max(0, Math.round(damage));
      this.addFloatingText(ENEMY_CASTLE_X - 20, GROUND_Y - 125, `-${damage}`, '#f97316', 1.15);
    }
    this.screenShake = Math.max(this.screenShake, 0.14);
    soundFx.playCastleHit();
  }

  private markBowHitIfTurretArrow(p: Projectile): void {
    if (
      !this.isDemoSkirmish &&
      !p.countedBowHit &&
      (p.kind === 'arrow_standard' || p.kind === 'arrow_piercing' || p.kind === 'arrow_explosive')
    ) {
      p.countedBowHit = true;
      this.arrowHits += 1;
    }
  }

  private updateProjectiles(dt: number): void {
    const alive: Projectile[] = [];

    for (const p of this.projectiles) {
      p.life -= dt;
      if (p.life <= 0) continue;

      // Exact velocity-Verlet integration matches analytical parabola at any dt or 2x speed
      p.x += p.vx * dt;
      p.y += p.vy * dt + 0.5 * p.gravity * dt * dt;
      p.vy += p.gravity * dt;

      // Trail particles for fire/meteor/magic
      if (p.kind === 'meteor' || p.kind === 'fireball' || p.kind === 'arrow_explosive' || p.kind === 'boss_fire') {
        if (Math.random() < 0.7) {
          this.particles.push({
            x: p.x,
            y: p.y,
            vx: -p.vx * 0.15 + (Math.random() - 0.5) * 35,
            vy: -p.vy * 0.15 + (Math.random() - 0.5) * 35,
            gravity: -40,
            size: p.kind === 'meteor' ? 9 : 4.5,
            color: Math.random() < 0.5 ? '#f97316' : '#facc15',
            alpha: 0.9,
            life: 0.28,
            maxLife: 0.28,
            shape: 'circle',
          });
        }
      }

      let consumed = false;

      // Check unit collisions
      for (const u of this.units) {
        if (u.dying || u.team === p.team) continue;
        if (p.hitUids.includes(u.uid)) continue;
        const unitCenterY = u.y - 30 * u.scale;
        const hitW = 24 * u.scale + p.radius;
        const hitH = 34 * u.scale + p.radius;
        if (Math.abs(p.x - u.x) <= hitW && Math.abs(p.y - unitCenterY) <= hitH) {
          p.hitUids.push(u.uid);
          this.markBowHitIfTurretArrow(p);
          if (p.splashRadius > 0) {
            this.detonateSplash(p);
            consumed = true;
            break;
          } else {
            const crit = p.kind === 'arrow_piercing' && Math.random() < 0.22;
            this.applyDamageToUnit(u, crit ? Math.round(p.damage * 1.5) : p.damage, p.knockback, crit);
            soundFx.playArrowHit(p.kind === 'arrow_piercing' ? 'piercing' : 'standard');
            p.pierceLeft -= 1;
            if (p.pierceLeft <= 0) {
              consumed = true;
              break;
            }
          }
        }
      }

      if (consumed) continue;

      // Check castle collision (Player turret bow arrows & meteors CANNOT damage the enemy castle!)
      if (p.team === 'player' && p.x >= ENEMY_CASTLE_X - 64 && p.y >= GROUND_Y - 165) {
        const isCastleBlocked =
          p.kind === 'arrow_standard' ||
          p.kind === 'arrow_piercing' ||
          p.kind === 'arrow_explosive' ||
          p.kind === 'meteor';
        if (isCastleBlocked) {
          if (p.kind === 'meteor') {
            this.detonateSplash(p);
          } else {
            soundFx.playArrowRicochet();
            for (let i = 0; i < 4; i += 1) {
              this.particles.push({
                x: ENEMY_CASTLE_X - 66,
                y: p.y,
                vx: -90 - Math.random() * 80,
                vy: -60 - Math.random() * 80,
                gravity: 420,
                size: 3.5,
                color: '#cbd5e1',
                alpha: 1,
                life: 0.28,
                maxLife: 0.28,
                shape: 'spark',
              });
            }
          }
          continue;
        }
        if (p.splashRadius > 0) this.detonateSplash(p);
        this.damageCastle('enemy', p.damage);
        continue;
      }
      if (p.team === 'enemy' && p.x <= PLAYER_CASTLE_X + 64 && p.y >= GROUND_Y - 165) {
        if (p.splashRadius > 0) this.detonateSplash(p);
        this.damageCastle('player', p.damage);
        continue;
      }

      // Ground impact
      if (p.y >= GROUND_Y) {
        p.y = GROUND_Y;
        if (p.splashRadius > 0) {
          this.detonateSplash(p);
        } else {
          this.particles.push({
            x: p.x,
            y: GROUND_Y,
            vx: (Math.random() - 0.5) * 60,
            vy: -55,
            gravity: 340,
            size: 3.5,
            color: '#78716c',
            alpha: 0.8,
            life: 0.25,
            maxLife: 0.25,
            shape: 'circle',
          });
        }
        continue;
      }

      if (p.x >= -100 && p.x <= WORLD_WIDTH + 100) {
        alive.push(p);
      }
    }

    this.projectiles = alive;
  }

  private detonateSplash(p: Projectile): void {
    let hitAny = false;
    for (const u of this.units) {
      if (u.dying || u.team === p.team) continue;
      if (Math.abs(u.x - p.x) <= p.splashRadius) {
        hitAny = true;
        this.applyDamageToUnit(u, p.damage, p.knockback, p.kind === 'meteor');
      }
    }
    if (hitAny) {
      this.markBowHitIfTurretArrow(p);
    }
    this.spawnExplosionParticles(p.x, Math.min(GROUND_Y - 6, p.y), p.color, p.kind === 'meteor' ? 20 : 12, p.splashRadius);
    soundFx.playExplosion(p.kind === 'meteor');
    if (p.kind === 'meteor') this.screenShake = Math.max(this.screenShake, 0.22);
  }

  private spawnExplosionParticles(x: number, y: number, color: string, count: number, ringRadius: number): void {
    this.spawnRing(x, y, color, ringRadius);
    for (let i = 0; i < count; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 210;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 65,
        gravity: 420,
        size: 4 + Math.random() * 6,
        color: i % 2 === 0 ? color : '#facc15',
        alpha: 1,
        life: 0.42 + Math.random() * 0.22,
        maxLife: 0.64,
        shape: i % 3 === 0 ? 'star' : 'circle',
      });
    }
  }

  private spawnRing(x: number, y: number, color: string, maxRadius: number): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      size: maxRadius,
      color,
      alpha: 0.85,
      life: 0.34,
      maxLife: 0.34,
      shape: 'ring',
    });
  }

  private addFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -48,
      text,
      color,
      scale,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  private updateParticles(dt: number): void {
    const alive: Particle[] = [];
    for (const pt of this.particles) {
      pt.life -= dt;
      if (pt.life <= 0) continue;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
      pt.alpha = Math.max(0, pt.life / pt.maxLife);
      alive.push(pt);
    }
    this.particles = alive;
  }

  private updateFloatingTexts(dt: number): void {
    const alive: FloatingText[] = [];
    for (const ft of this.floatingTexts) {
      ft.life -= dt;
      if (ft.life <= 0) continue;
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.2, dt);
      alive.push(ft);
    }
    this.floatingTexts = alive;
  }

  public getFrontlineX(): number {
    let rightMostPlayer = PLAYER_CASTLE_X + 160;
    let leftMostEnemy = ENEMY_CASTLE_X - 240;
    let hasPlayer = false;
    let hasEnemy = false;

    for (const u of this.units) {
      if (u.dying) continue;
      if (u.team === 'player') {
        hasPlayer = true;
        if (u.x > rightMostPlayer) rightMostPlayer = u.x;
      } else {
        hasEnemy = true;
        if (u.x < leftMostEnemy) leftMostEnemy = u.x;
      }
    }

    if (hasPlayer && hasEnemy) {
      return (rightMostPlayer + leftMostEnemy) * 0.5;
    }
    if (hasPlayer) return rightMostPlayer;
    if (hasEnemy) return Math.max(PLAYER_CASTLE_X + 260, leftMostEnemy - 120);
    return PLAYER_CASTLE_X + 360;
  }

  private clampCamera(): void {
    const maxCam = Math.max(0, WORLD_WIDTH - this.viewportWorldWidth);
    this.cameraX = Math.max(0, Math.min(maxCam, this.cameraX));
  }

  private finishBattle(outcome: 'victory' | 'defeat'): void {
    const diff = DIFFICULTIES[this.progress.difficulty];
    const cfg = getStageConfig(this.stage, this.progress.difficulty);
    const effectiveStage = this.mode === 'endless' ? this.endlessWave : this.stage;
    const stageMeta = getStageMeta(effectiveStage);
    let stageBonus = 0;
    let hpBonus = 0;
    let timeBonus = 0;

    if (outcome === 'victory') {
      stageBonus = cfg.stageBonusGold;
      hpBonus = Math.round((this.playerCastleHp / Math.max(1, this.playerCastleMaxHp)) * 55 * diff.goldMult);
      timeBonus = Math.max(0, Math.round(Math.max(0, 140 - this.elapsedSec) * 0.45 * diff.goldMult));
      soundFx.playVictory();
    } else {
      if (this.mode === 'endless') {
        stageBonus = Math.round(this.endlessWave * 28 * diff.goldMult);
      }
      soundFx.playDefeat();
    }

    const totalGold = this.battleGoldEarned + stageBonus + hpBonus + timeBonus;
    const isNewBest = this.mode === 'endless' && this.endlessWave > this.progress.bestEndlessWave;

    const stats: MatchStats = {
      unitsProduced: this.unitsProduced,
      unitsProducedByType: { ...this.unitsProducedByType },
      unitsLost: this.unitsLost,
      enemiesDefeated: this.kills,
      bossesDefeated: this.bossesDefeated,
      arrowsFired: this.arrowsFired,
      arrowHits: this.arrowHits,
      powersUsed: this.powersUsed,
      powersUsedByType: { ...this.powersUsedByType },
      damageDealt: this.damageDealt,
      healingDone: this.healingDone,
      peakManaLevel: this.peakManaLevel,
      manaSpent: this.manaSpent,
      castleHpRemaining: Math.ceil(this.playerCastleHp),
      castleMaxHp: this.playerCastleMaxHp,
    };

    this.result = {
      outcome,
      mode: this.mode,
      stage: this.stage,
      endlessWave: this.endlessWave,
      stageName: stageMeta.name,
      difficulty: this.progress.difficulty,
      goldEarned: totalGold,
      killGold: this.battleGoldEarned,
      stageBonus,
      hpBonus,
      timeBonus,
      kills: this.kills,
      elapsedSec: this.elapsedSec,
      isNewBest,
      stats,
    };

    this.onBattleEnd?.(this.result);
  }

  public getHudSnapshot(): BattleHudSnapshot {
    let bossActive: BattleHudSnapshot['bossActive'] = null;
    const minimapUnits: BattleHudSnapshot['minimapUnits'] = [];
    for (const u of this.units) {
      if (u.dying) continue;
      minimapUnits.push({ x: u.x, team: u.team, isBoss: u.isBoss });
      if (u.isBoss) {
        bossActive = { name: u.name, hp: u.hp, maxHp: u.maxHp, color: u.color };
      }
    }

    const effectiveStage = this.mode === 'endless' ? this.endlessWave : this.stage;
    const stageMeta = getStageMeta(effectiveStage);

    return {
      mode: this.mode,
      stage: this.stage,
      endlessWave: this.endlessWave,
      difficulty: this.progress.difficulty,
      playerCastleHp: Math.ceil(this.playerCastleHp),
      playerCastleMaxHp: this.playerCastleMaxHp,
      enemyCastleHp: Math.ceil(this.enemyCastleHp),
      enemyCastleMaxHp: this.enemyCastleMaxHp,
      mana: Math.floor(this.mana),
      maxMana: this.maxMana,
      manaLevel: this.manaLevel,
      maxManaLevel: MAX_MANA_LEVEL,
      manaUpgradeCost: this.getManaUpgradeCost(),
      manaPerSec: Number((this.manaPerSec * (this.timeWarpTimer > 0 ? 2 : 1)).toFixed(1)),
      gold: this.progress.gold + this.battleGoldEarned,
      battleGoldEarned: this.battleGoldEarned,
      kills: this.kills,
      elapsedSec: this.elapsedSec,
      speedMultiplier: this.speedMultiplier,
      paused: this.paused,
      autoFollow: this.autoFollow,
      cameraX: this.cameraX,
      worldWidth: WORLD_WIDTH,
      viewportWorldWidth: this.viewportWorldWidth,
      unitCooldowns: { ...this.unitCooldowns },
      unitCooldownMax: { ...this.unitCooldownMax },
      selectedArrow: this.selectedArrow,
      bowCooldownRatio: this.bowCooldownMax > 0 ? this.bowCooldown / this.bowCooldownMax : 0,
      powerCooldowns: { ...this.powerCooldowns },
      powerCooldownMax: { ...this.powerCooldownMax },
      meteorLockedReason: this.getMeteorLockedReason(),
      targetingMeteor: this.targetingMeteor,
      battleCryTimer: this.battleCryTimer,
      freezeWaveTimer: this.freezeWaveTimer,
      timeWarpTimer: this.timeWarpTimer,
      aegisTimer: this.aegisTimer,
      secretUnlockPopupOpen: this.secretUnlockPopupOpen,
      stageName: stageMeta.name,
      chapterName: stageMeta.chapterName,
      bossActive,
      minimapUnits,
      result: this.result,
    };
  }
}
