export type ScreenMode = 'title' | 'battle' | 'shop' | 'history';

export type DifficultyId = 'easy' | 'normal' | 'hard';

export type GameMode = 'campaign' | 'endless';

export type PlayerUnitId =
  | 'swordsman'
  | 'archer'
  | 'shield_knight'
  | 'spearman'
  | 'mage'
  | 'ninja'
  | 'angel'
  | 'golem';

export type EnemyUnitId =
  | 'red_imp'
  | 'green_goblin'
  | 'orange_bomber'
  | 'purple_wizard'
  | 'teal_brute'
  | 'boss_warlord'
  | 'boss_dragon';

export type ArrowTypeId = 'standard' | 'piercing' | 'explosive';

export type SpecialPowerId =
  | 'meteor'
  | 'freeze'
  | 'battle_cry'
  | 'lightning_storm'
  | 'time_warp'
  | 'titan_aegis';

export type CosmeticThemeId =
  | 'sketchbook'
  | 'knight_steel'
  | 'samurai_ink'
  | 'royal_gold'
  | 'neon_comic';

export interface PlayerUnitDef {
  id: PlayerUnitId;
  tier: number;
  name: string;
  shortName: string;
  manaCost: number;
  hp: number;
  damage: number;
  range: number; // px
  speed: number; // px/sec
  attackCooldown: number; // sec
  spawnCooldown: number; // sec
  unlockCost: number; // 0 = unlocked from start
  role: string;
  knockback: number;
  knockbackResist: number; // 0..1
  pierceCount?: number;
  splashRadius?: number;
  critChance?: number;
  healAmount?: number;
  healRadius?: number;
  isRanged?: boolean;
  scale: number;
}

export interface EnemyUnitDef {
  id: EnemyUnitId;
  name: string;
  color: string;
  accentColor: string;
  hp: number;
  damage: number;
  range: number;
  speed: number;
  attackCooldown: number;
  goldReward: number;
  knockback: number;
  knockbackResist: number;
  isBoss?: boolean;
  isBomber?: boolean;
  isRanged?: boolean;
  splashRadius?: number;
  scale: number;
}

export interface ArrowTypeDef {
  id: ArrowTypeId;
  name: string;
  description: string;
  unlockCost: number;
  damageMult: number;
  reloadMult: number;
  pierceCount: number;
  splashRadius: number;
  knockback: number;
  color: string;
}

export interface SpecialPowerDef {
  id: SpecialPowerId;
  name: string;
  shortName: string;
  description: string;
  unlockCost: number;
  cooldown: number; // sec
  manaCost?: number;
  color: string;
  isUltimate?: boolean;
  secretOnly?: boolean;
}

export interface CosmeticThemeDef {
  id: CosmeticThemeId;
  name: string;
  description: string;
  unlockCost: number;
  skyTop: string;
  skyBottom: string;
  groundFill: string;
  groundStroke: string;
  paperGrid: string;
  castleFill: string;
  castleTrim: string;
  castleFlag: string;
  unitStroke: string;
  unitFill: string;
  unitAccent: string;
  hatStyle: 'none' | 'helm' | 'kasa' | 'crown' | 'visor';
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  description: string;
  enemyHpMult: number;
  enemyDmgMult: number;
  spawnRateMult: number;
  goldMult: number;
}

export interface SaveProgress {
  gold: number;
  highestStageCleared: number; // 0..20
  selectedStage: number; // 1..20
  bestEndlessWave: number;
  difficulty: DifficultyId;
  castleHpLevel: number; // 1..15 (up to 30 with secret vault)
  manaEconLevel: number; // 1..15 (up to 30 with secret vault)
  bowDamageLevel: number; // 1..15 (up to 30 with secret vault)
  bowReloadLevel: number; // 1..15 (up to 30 with secret vault)
  unlockedUnits: PlayerUnitId[];
  unitLevels: Record<PlayerUnitId, number>;
  unlockedArrows: ArrowTypeId[];
  selectedArrow: ArrowTypeId;
  unlockedPowers: SpecialPowerId[];
  unlockedThemes: CosmeticThemeId[];
  selectedTheme: CosmeticThemeId;
  secretUnlocked: boolean;
  secretTabSeen: boolean;
  stats: {
    totalKills: number;
    totalVictories: number;
    totalBossesDefeated: number;
  };
}

export interface BattleUnit {
  uid: number;
  team: 'player' | 'enemy';
  defId: PlayerUnitId | EnemyUnitId;
  name: string;
  x: number;
  y: number;
  vx: number;
  hp: number;
  maxHp: number;
  damage: number;
  range: number;
  speed: number;
  attackCooldown: number;
  attackTimer: number;
  attackAnim: number; // 0..1 swing animation progress
  walkPhase: number;
  hitFlash: number; // sec remaining
  knockback: number;
  knockbackResist: number;
  scale: number;
  color: string;
  accentColor: string;
  isBoss?: boolean;
  isBomber?: boolean;
  isRanged?: boolean;
  pierceCount?: number;
  splashRadius?: number;
  critChance?: number;
  healAmount?: number;
  healRadius?: number;
  goldReward: number;
  frozenTimer: number;
  dying: boolean;
  deathTimer: number;
  deathRot: number;
  deathVx: number;
  deathVy: number;
}

export interface Projectile {
  uid: number;
  team: 'player' | 'enemy';
  kind: 'arrow_standard' | 'arrow_piercing' | 'arrow_explosive' | 'unit_arrow' | 'fireball' | 'magic_bolt' | 'meteor' | 'boss_fire';
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  damage: number;
  splashRadius: number;
  pierceLeft: number;
  knockback: number;
  hitUids: number[];
  color: string;
  radius: number;
  life: number;
  countedBowHit?: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'spark' | 'ring' | 'star' | 'ice';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface LightningBoltEffect {
  targetX: number;
  targetY: number;
  points: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
}

export interface MatchStats {
  unitsProduced: number;
  unitsProducedByType: Partial<Record<PlayerUnitId, number>>;
  unitsLost: number;
  enemiesDefeated: number;
  bossesDefeated: number;
  arrowsFired: number;
  arrowHits: number;
  powersUsed: number;
  powersUsedByType: Partial<Record<SpecialPowerId, number>>;
  damageDealt: number;
  healingDone: number;
  peakManaLevel: number;
  manaSpent: number;
  castleHpRemaining: number;
  castleMaxHp: number;
}

export interface BattleResult {
  outcome: 'victory' | 'defeat';
  mode: GameMode;
  stage: number;
  endlessWave: number;
  stageName: string;
  difficulty: DifficultyId;
  goldEarned: number;
  killGold: number;
  stageBonus: number;
  hpBonus: number;
  timeBonus: number;
  kills: number;
  elapsedSec: number;
  isNewBest?: boolean;
  stats: MatchStats;
}

export interface MatchRecord {
  id: string;
  playedAt: string;
  outcome: 'victory' | 'defeat';
  mode: GameMode;
  stage: number;
  endlessWave: number;
  stageName: string;
  difficulty: DifficultyId;
  elapsedSec: number;
  goldEarned: number;
  killGold: number;
  stageBonus: number;
  hpBonus: number;
  timeBonus: number;
  stats: MatchStats;
}

export interface BattleHudSnapshot {
  mode: GameMode;
  stage: number;
  endlessWave: number;
  difficulty: DifficultyId;
  playerCastleHp: number;
  playerCastleMaxHp: number;
  enemyCastleHp: number;
  enemyCastleMaxHp: number;
  mana: number;
  maxMana: number;
  manaLevel: number;
  maxManaLevel: number;
  manaUpgradeCost: number;
  manaPerSec: number;
  gold: number;
  battleGoldEarned: number;
  kills: number;
  elapsedSec: number;
  speedMultiplier: 1 | 2;
  paused: boolean;
  autoFollow: boolean;
  cameraX: number;
  worldWidth: number;
  viewportWorldWidth: number;
  unitCooldowns: Record<PlayerUnitId, number>;
  unitCooldownMax: Record<PlayerUnitId, number>;
  selectedArrow: ArrowTypeId;
  bowCooldownRatio: number; // 0 = ready, 1 = just fired
  powerCooldowns: Record<SpecialPowerId, number>;
  powerCooldownMax: Record<SpecialPowerId, number>;
  meteorLockedReason: string | null;
  targetingMeteor: boolean;
  battleCryTimer: number;
  freezeWaveTimer: number;
  timeWarpTimer: number;
  aegisTimer: number;
  secretUnlockPopupOpen: boolean;
  stageName: string;
  chapterName: string;
  bossActive: { name: string; hp: number; maxHp: number; color: string } | null;
  minimapUnits: Array<{ x: number; team: 'player' | 'enemy'; isBoss?: boolean }>;
  result: BattleResult | null;
}

export interface FeedbackReport {
  id: string;
  kind: 'bug' | 'idea';
  category: string;
  activity?: string;
  note: string;
  createdAt: string;
  deliveryStatus: 'local_only' | 'sent' | 'failed';
}
