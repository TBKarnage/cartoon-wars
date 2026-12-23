import type {
  ArrowTypeDef,
  ArrowTypeId,
  CosmeticThemeDef,
  CosmeticThemeId,
  DifficultyConfig,
  DifficultyId,
  EnemyUnitDef,
  EnemyUnitId,
  PlayerUnitDef,
  PlayerUnitId,
  SaveProgress,
  SpecialPowerDef,
  SpecialPowerId,
} from './types';

export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 585;
export const PLAYER_CASTLE_X = 120;
export const ENEMY_CASTLE_X = 2280;
export const MAX_CAMPAIGN_STAGE = 20;
export const MAX_MANA_LEVEL = 8;
export const BASE_UPGRADE_CAP = 15;
export const SECRET_UPGRADE_CAP = 30;
export const SECRET_ENDLESS_WAVE_GOAL = 100;
export const METEOR_MANA_COST = 400;

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    description: 'Relaxed enemy waves with -20% Gold — great for learning!',
    enemyHpMult: 0.75,
    enemyDmgMult: 0.75,
    spawnRateMult: 0.82,
    goldMult: 0.8,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    description: 'Classic Cartoon Wars tug-of-war balance.',
    enemyHpMult: 1.0,
    enemyDmgMult: 1.0,
    spawnRateMult: 1.0,
    goldMult: 1.0,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    description: 'Fierce Color Tribe swarms with +40% bonus Gold!',
    enemyHpMult: 1.35,
    enemyDmgMult: 1.25,
    spawnRateMult: 1.22,
    goldMult: 1.4,
  },
};

export const PLAYER_UNITS: PlayerUnitDef[] = [
  {
    id: 'swordsman',
    tier: 1,
    name: 'Swordsman',
    shortName: 'Sword',
    manaCost: 25,
    hp: 80,
    damage: 12,
    range: 46,
    speed: 98,
    attackCooldown: 0.78,
    spawnCooldown: 1.1,
    unlockCost: 0,
    role: 'Cheap frontline spam',
    knockback: 18,
    knockbackResist: 0.1,
    scale: 1.0,
  },
  {
    id: 'archer',
    tier: 2,
    name: 'Archer',
    shortName: 'Archer',
    manaCost: 45,
    hp: 55,
    damage: 14,
    range: 320,
    speed: 74,
    attackCooldown: 1.15,
    spawnCooldown: 1.8,
    unlockCost: 0,
    role: 'Fires arcing arrows',
    knockback: 14,
    knockbackResist: 0.05,
    isRanged: true,
    scale: 0.96,
  },
  {
    id: 'shield_knight',
    tier: 3,
    name: 'Shield Knight',
    shortName: 'Knight',
    manaCost: 70,
    hp: 220,
    damage: 10,
    range: 48,
    speed: 54,
    attackCooldown: 1.05,
    spawnCooldown: 2.6,
    unlockCost: 0,
    role: 'High HP tank, resists knockback',
    knockback: 32,
    knockbackResist: 0.82,
    scale: 1.12,
  },
  {
    id: 'spearman',
    tier: 4,
    name: 'Spearman',
    shortName: 'Spear',
    manaCost: 85,
    hp: 110,
    damage: 24,
    range: 92,
    speed: 76,
    attackCooldown: 0.95,
    spawnCooldown: 2.4,
    unlockCost: 180,
    role: 'Long melee, pierces 2 enemies',
    knockback: 34,
    knockbackResist: 0.25,
    pierceCount: 2,
    scale: 1.04,
  },
  {
    id: 'mage',
    tier: 5,
    name: 'Mage',
    shortName: 'Mage',
    manaCost: 120,
    hp: 75,
    damage: 38,
    range: 360,
    speed: 56,
    attackCooldown: 1.85,
    spawnCooldown: 3.4,
    unlockCost: 340,
    role: 'Launches AoE fireball',
    knockback: 58,
    knockbackResist: 0.1,
    isRanged: true,
    splashRadius: 72,
    scale: 1.0,
  },
  {
    id: 'ninja',
    tier: 6,
    name: 'Ninja',
    shortName: 'Ninja',
    manaCost: 160,
    hp: 130,
    damage: 45,
    range: 52,
    speed: 142,
    attackCooldown: 0.56,
    spawnCooldown: 3.8,
    unlockCost: 560,
    role: 'Very fast, high DPS & crits',
    knockback: 26,
    knockbackResist: 0.2,
    critChance: 0.32,
    scale: 0.98,
  },
  {
    id: 'angel',
    tier: 7,
    name: 'Angel Cleric',
    shortName: 'Angel',
    manaCost: 210,
    hp: 140,
    damage: 0,
    range: 260,
    speed: 58,
    attackCooldown: 2.2,
    spawnCooldown: 5.2,
    unlockCost: 820,
    role: 'Heals nearby allies periodically',
    knockback: 0,
    knockbackResist: 0.3,
    healAmount: 42,
    healRadius: 210,
    scale: 1.08,
  },
  {
    id: 'golem',
    tier: 8,
    name: 'Giant Mech',
    shortName: 'Mech',
    manaCost: 320,
    hp: 750,
    damage: 85,
    range: 74,
    speed: 40,
    attackCooldown: 1.65,
    spawnCooldown: 8.5,
    unlockCost: 1300,
    role: 'Heavy splash slam + massive knockback',
    knockback: 115,
    knockbackResist: 0.92,
    splashRadius: 96,
    scale: 1.65,
  },
];

export const PLAYER_UNIT_MAP: Record<PlayerUnitId, PlayerUnitDef> = Object.fromEntries(
  PLAYER_UNITS.map((u) => [u.id, u]),
) as Record<PlayerUnitId, PlayerUnitDef>;

export const ENEMY_UNITS: Record<EnemyUnitId, EnemyUnitDef> = {
  red_imp: {
    id: 'red_imp',
    name: 'Red Imp',
    color: '#ef4444',
    accentColor: '#fecaca',
    hp: 58,
    damage: 10,
    range: 42,
    speed: 108,
    attackCooldown: 0.72,
    goldReward: 8,
    knockback: 14,
    knockbackResist: 0.05,
    scale: 0.86,
  },
  green_goblin: {
    id: 'green_goblin',
    name: 'Green Goblin',
    color: '#22c55e',
    accentColor: '#bbf7d0',
    hp: 110,
    damage: 16,
    range: 64,
    speed: 78,
    attackCooldown: 0.92,
    goldReward: 13,
    knockback: 22,
    knockbackResist: 0.2,
    scale: 1.0,
  },
  orange_bomber: {
    id: 'orange_bomber',
    name: 'Orange Bomber',
    color: '#f97316',
    accentColor: '#fed7aa',
    hp: 72,
    damage: 62,
    range: 54,
    speed: 122,
    attackCooldown: 0.3,
    goldReward: 18,
    knockback: 82,
    knockbackResist: 0.15,
    isBomber: true,
    splashRadius: 92,
    scale: 0.96,
  },
  purple_wizard: {
    id: 'purple_wizard',
    name: 'Purple Wizard',
    color: '#9333ea',
    accentColor: '#e9d5ff',
    hp: 95,
    damage: 24,
    range: 340,
    speed: 58,
    attackCooldown: 1.65,
    goldReward: 22,
    knockback: 28,
    knockbackResist: 0.15,
    isRanged: true,
    scale: 1.04,
  },
  teal_brute: {
    id: 'teal_brute',
    name: 'Teal Brute',
    color: '#14b8a6',
    accentColor: '#99f6e4',
    hp: 340,
    damage: 34,
    range: 62,
    speed: 48,
    attackCooldown: 1.35,
    goldReward: 32,
    knockback: 68,
    knockbackResist: 0.75,
    splashRadius: 60,
    scale: 1.34,
  },
  boss_warlord: {
    id: 'boss_warlord',
    name: 'Color Warlord',
    color: '#e11d48',
    accentColor: '#fde047',
    hp: 1150,
    damage: 78,
    range: 88,
    speed: 44,
    attackCooldown: 1.55,
    goldReward: 160,
    knockback: 115,
    knockbackResist: 0.92,
    isBoss: true,
    splashRadius: 105,
    scale: 1.9,
  },
  boss_dragon: {
    id: 'boss_dragon',
    name: 'Prismatic Dragon',
    color: '#7c3aed',
    accentColor: '#fb923c',
    hp: 1750,
    damage: 96,
    range: 250,
    speed: 42,
    attackCooldown: 1.9,
    goldReward: 260,
    knockback: 120,
    knockbackResist: 0.95,
    isBoss: true,
    isRanged: true,
    splashRadius: 115,
    scale: 2.15,
  },
};

export const ARROW_TYPES: ArrowTypeDef[] = [
  {
    id: 'standard',
    name: 'Standard Arrow',
    description: 'Fast fire rate, reliable single-target shot with light knockback.',
    unlockCost: 0,
    damageMult: 1.0,
    reloadMult: 1.0,
    pierceCount: 1,
    splashRadius: 0,
    knockback: 28,
    color: '#1b1d24',
  },
  {
    id: 'piercing',
    name: 'Piercing Bolt',
    description: 'Heavy steel bolt that skews right through up to 3 Color Tribe foes!',
    unlockCost: 220,
    damageMult: 1.25,
    reloadMult: 1.28,
    pierceCount: 3,
    splashRadius: 0,
    knockback: 46,
    color: '#0284c7',
  },
  {
    id: 'explosive',
    name: 'Fire Arrow',
    description: 'Blazing arrow that detonates on impact for fiery AoE splash damage.',
    unlockCost: 440,
    damageMult: 1.45,
    reloadMult: 1.45,
    pierceCount: 1,
    splashRadius: 88,
    knockback: 78,
    color: '#ea580c',
  },
];

export const ARROW_TYPE_MAP: Record<ArrowTypeId, ArrowTypeDef> = Object.fromEntries(
  ARROW_TYPES.map((a) => [a.id, a]),
) as Record<ArrowTypeId, ArrowTypeDef>;

export const SPECIAL_POWERS: SpecialPowerDef[] = [
  {
    id: 'meteor',
    name: 'Meteor Strike',
    shortName: 'Meteor',
    description: `Costs ${METEOR_MANA_COST} Mana. Tap anywhere on the battlefield to unleash a blazing meteor barrage!`,
    unlockCost: 0,
    cooldown: 45,
    manaCost: METEOR_MANA_COST,
    color: '#ea580c',
    isUltimate: true,
  },
  {
    id: 'freeze',
    name: 'Freeze Wave',
    shortName: 'Freeze',
    description: 'Chills all Color Tribe enemies solid for 5 seconds and deals frost damage.',
    unlockCost: 300,
    cooldown: 28,
    color: '#0ea5e9',
  },
  {
    id: 'battle_cry',
    name: 'Battle Cry',
    shortName: 'Cry',
    description: 'Inspires all Black-and-White troops (+45% damage & faster swings for 8s).',
    unlockCost: 420,
    cooldown: 30,
    color: '#eab308',
  },
  {
    id: 'lightning_storm',
    name: 'Chain Lightning',
    shortName: 'Storm',
    description: 'Strikes up to 8 foes across the battlefield with jagged sky lightning for massive shock damage & knockback!',
    unlockCost: 2400,
    cooldown: 32,
    color: '#f59e0b',
    secretOnly: true,
  },
  {
    id: 'time_warp',
    name: 'Chrono Overdrive',
    shortName: 'Warp',
    description: 'Resets all unit summon cooldowns, doubles Mana regen, and boosts allied move & attack speed by +60% for 7s!',
    unlockCost: 3600,
    cooldown: 42,
    color: '#8b5cf6',
    secretOnly: true,
  },
  {
    id: 'titan_aegis',
    name: 'Divine Aegis',
    shortName: 'Aegis',
    description: 'Repairs your Castle by 25% HP, heals all allies to full, and wraps your army in an 80% damage barrier for 6s!',
    unlockCost: 4800,
    cooldown: 45,
    color: '#10b981',
    secretOnly: true,
  },
];

export const SPECIAL_POWER_MAP: Record<SpecialPowerId, SpecialPowerDef> = Object.fromEntries(
  SPECIAL_POWERS.map((p) => [p.id, p]),
) as Record<SpecialPowerId, SpecialPowerDef>;

export const COSMETIC_THEMES: CosmeticThemeDef[] = [
  {
    id: 'sketchbook',
    name: 'Comic Sketchbook',
    description: 'Classic crisp black ink on warm sketchbook paper with bright daytime sky.',
    unlockCost: 0,
    skyTop: '#eef6ff',
    skyBottom: '#f8f4e8',
    groundFill: '#e8dfc9',
    groundStroke: '#1b1d24',
    paperGrid: 'rgba(27, 29, 36, 0.055)',
    castleFill: '#ffffff',
    castleTrim: '#1b1d24',
    castleFlag: '#1b1d24',
    unitStroke: '#1b1d24',
    unitFill: '#ffffff',
    unitAccent: '#475569',
    hatStyle: 'none',
  },
  {
    id: 'knight_steel',
    name: 'Iron Citadel',
    description: 'Tempered steel battlements and knight helms for your stick-figure army.',
    unlockCost: 260,
    skyTop: '#dbeafe',
    skyBottom: '#f1f5f9',
    groundFill: '#d6dce5',
    groundStroke: '#0f172a',
    paperGrid: 'rgba(15, 23, 42, 0.055)',
    castleFill: '#e2e8f0',
    castleTrim: '#0f172a',
    castleFlag: '#2563eb',
    unitStroke: '#0f172a',
    unitFill: '#f8fafc',
    unitAccent: '#3b82f6',
    hatStyle: 'helm',
  },
  {
    id: 'samurai_ink',
    name: 'Brushstroke Dojo',
    description: 'Sumi-e parchment arena with straw ronin hats and crimson dojo banners.',
    unlockCost: 420,
    skyTop: '#fef3c7',
    skyBottom: '#fde68a',
    groundFill: '#e7d7b9',
    groundStroke: '#1c1917',
    paperGrid: 'rgba(28, 25, 23, 0.05)',
    castleFill: '#fafaf9',
    castleTrim: '#1c1917',
    castleFlag: '#dc2626',
    unitStroke: '#1c1917',
    unitFill: '#fffbeb',
    unitAccent: '#dc2626',
    hatStyle: 'kasa',
  },
  {
    id: 'royal_gold',
    name: 'Gilded Keep',
    description: 'Royal white-marble fortress and golden crowns for every champion.',
    unlockCost: 650,
    skyTop: '#e0f2fe',
    skyBottom: '#fef9c3',
    groundFill: '#efe5c6',
    groundStroke: '#1f2937',
    paperGrid: 'rgba(180, 83, 9, 0.06)',
    castleFill: '#fffdf7',
    castleTrim: '#b45309',
    castleFlag: '#eab308',
    unitStroke: '#111827',
    unitFill: '#ffffff',
    unitAccent: '#eab308',
    hatStyle: 'crown',
  },
  {
    id: 'neon_comic',
    name: 'Midnight Halftone',
    description: 'High-contrast graphic novel night sky with crisp white-ink heroes.',
    unlockCost: 850,
    skyTop: '#0f172a',
    skyBottom: '#1e293b',
    groundFill: '#334155',
    groundStroke: '#f8fafc',
    paperGrid: 'rgba(248, 250, 252, 0.06)',
    castleFill: '#1e293b',
    castleTrim: '#38bdf8',
    castleFlag: '#38bdf8',
    unitStroke: '#f8fafc',
    unitFill: '#0f172a',
    unitAccent: '#38bdf8',
    hatStyle: 'visor',
  },
];

export const COSMETIC_THEME_MAP: Record<CosmeticThemeId, CosmeticThemeDef> = Object.fromEntries(
  COSMETIC_THEMES.map((t) => [t.id, t]),
) as Record<CosmeticThemeId, CosmeticThemeDef>;

export function createDefaultProgress(): SaveProgress {
  return {
    gold: 100,
    highestStageCleared: 0,
    selectedStage: 1,
    bestEndlessWave: 0,
    difficulty: 'normal',
    castleHpLevel: 1,
    manaEconLevel: 1,
    bowDamageLevel: 1,
    bowReloadLevel: 1,
    unlockedUnits: ['swordsman', 'archer', 'shield_knight'],
    unitLevels: {
      swordsman: 1,
      archer: 1,
      shield_knight: 1,
      spearman: 1,
      mage: 1,
      ninja: 1,
      angel: 1,
      golem: 1,
    },
    unlockedArrows: ['standard'],
    selectedArrow: 'standard',
    unlockedPowers: ['meteor'],
    unlockedThemes: ['sketchbook'],
    selectedTheme: 'sketchbook',
    secretUnlocked: false,
    secretTabSeen: false,
    stats: {
      totalKills: 0,
      totalVictories: 0,
      totalBossesDefeated: 0,
    },
  };
}

export function getPlayerCastleMaxHp(level: number): number {
  return 500 + (Math.max(1, level) - 1) * 120;
}

export function getBaseManaRegen(manaEconLevel: number, inMatchLevel: number): number {
  const shopBonus = (Math.max(1, manaEconLevel) - 1) * 1.4;
  const matchBonus = (Math.max(1, inMatchLevel) - 1) * 2.6;
  return Number((8 + shopBonus + matchBonus).toFixed(1));
}

export function getMaxManaPool(manaEconLevel: number, inMatchLevel: number): number {
  const shopBonus = (Math.max(1, manaEconLevel) - 1) * 20;
  const matchBonus = (Math.max(1, inMatchLevel) - 1) * 50;
  return 100 + shopBonus + matchBonus;
}

export function getInMatchManaUpgradeCost(inMatchLevel: number): number {
  return Math.round(55 + (inMatchLevel - 1) * 45);
}

export function getBowDamage(bowDamageLevel: number): number {
  return Math.round(24 + (Math.max(1, bowDamageLevel) - 1) * 8);
}

export function getBowReloadSec(bowReloadLevel: number): number {
  const lv = Math.max(1, bowReloadLevel);
  if (lv <= BASE_UPGRADE_CAP) {
    return Number(Math.max(0.32, 0.95 - (lv - 1) * 0.045).toFixed(3));
  }
  return Number(Math.max(0.11, 0.32 * Math.pow(0.935, lv - BASE_UPGRADE_CAP)).toFixed(3));
}

export function getUnitStatMultiplier(level: number): number {
  return 1 + (Math.max(1, level) - 1) * 0.15;
}

export function getUpgradeCost(baseCost: number, currentLevel: number): number {
  const lv = Math.max(1, currentLevel);
  if (lv <= BASE_UPGRADE_CAP) {
    return Math.round(baseCost * Math.pow(1.42, lv - 1));
  }
  const baseAtCap = baseCost * Math.pow(1.42, BASE_UPGRADE_CAP - 1);
  return Math.round(baseAtCap * Math.pow(1.15, lv - BASE_UPGRADE_CAP));
}

export interface StageWaveConfig {
  stage: number;
  enemyCastleMaxHp: number;
  spawnIntervalSec: number;
  enemyStatScale: number;
  pool: Array<{ id: EnemyUnitId; weight: number }>;
  bossId: EnemyUnitId | null;
  stageBonusGold: number;
}

export function getStageConfig(stage: number, difficulty: DifficultyId): StageWaveConfig {
  const diff = DIFFICULTIES[difficulty];
  const s = Math.max(1, stage);
  const pool: Array<{ id: EnemyUnitId; weight: number }> = [{ id: 'red_imp', weight: 5 }];
  if (s >= 2) pool.push({ id: 'green_goblin', weight: 4 });
  if (s >= 3) pool.push({ id: 'orange_bomber', weight: s >= 6 ? 3 : 2 });
  if (s >= 4) pool.push({ id: 'purple_wizard', weight: 3 });
  if (s >= 6) pool.push({ id: 'teal_brute', weight: s >= 10 ? 3 : 2 });

  const isBossStage = s % 5 === 0;
  const bossId: EnemyUnitId | null = isBossStage
    ? s % 10 === 0
      ? 'boss_dragon'
      : 'boss_warlord'
    : null;

  const baseCastleHp = Math.round((420 + (s - 1) * 165 + (isBossStage ? 300 : 0)) * diff.enemyHpMult);
  const spawnIntervalSec = Math.max(
    1.15,
    (3.4 - Math.min(2.0, (s - 1) * 0.11)) / diff.spawnRateMult,
  );
  const enemyStatScale = (1 + (s - 1) * 0.14) * diff.enemyHpMult;
  const stageBonusGold = Math.round((85 + s * 32 + (isBossStage ? 120 : 0)) * diff.goldMult);

  return {
    stage: s,
    enemyCastleMaxHp: baseCastleHp,
    spawnIntervalSec,
    enemyStatScale,
    pool,
    bossId,
    stageBonusGold,
  };
}

export interface StageMeta {
  stage: number;
  name: string;
  chapterName: string;
  musicGenre: 'meadow' | 'canyon' | 'frost' | 'volcano';
  bgPath: string;
}

const STAGE_NAMES: string[] = [
  'Sunny Meadow',
  'Windmill Valley',
  'Stone Bridge Crossing',
  'Autumn Maple Woods',
  'Stormy Ridge (Boss)',
  'Red Rock Mesa',
  'Bandit Canyon Gorge',
  'Golden Oasis Dunes',
  'Sunset Badlands',
  "Dragon's Canyon Rim (Boss)",
  'Pine Snowfields',
  'Frozen Glacial Pass',
  'Ancient Stone Ruins',
  'Moonlit Ruin Keep',
  'Aurora Summit (Boss)',
  'Ashen Foothills',
  'Crimson Magma Gorge',
  'Iron Foundry Canyon',
  'Cloudtop Sky Citadel',
  'Prismatic Storm Abyss (Boss)',
];

export function getStageMeta(stage: number): StageMeta {
  const s = ((Math.max(1, stage) - 1) % MAX_CAMPAIGN_STAGE) + 1;
  const chapterName =
    s <= 5
      ? 'Sketchbook Meadows'
      : s <= 10
        ? 'Canyon Outlands'
        : s <= 15
          ? 'Frostpeak & Ruins'
          : 'Volcanic & Sky Spire';
  const musicGenre: StageMeta['musicGenre'] =
    s <= 5 ? 'meadow' : s <= 10 ? 'canyon' : s <= 15 ? 'frost' : 'volcano';
  const padded = String(s).padStart(2, '0');
  return {
    stage: s,
    name: STAGE_NAMES[s - 1] ?? `Stage ${s}`,
    chapterName,
    musicGenre,
    bgPath: `./backgrounds/stage-${padded}.webp`,
  };
}
