export type QualityPreset = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';

export type DifficultyId = 'EASY' | 'NORMAL' | 'HARD';

export type ScreenState =
  | 'MAIN_MENU'
  | 'LEVEL_SELECT'
  | 'MODE_SELECT'
  | 'PROFILE'
  | 'POWERUP_INVENTORY'
  | 'BALL_COLLECTION'
  | 'PADDLE_COLLECTION'
  | 'SHOP'
  | 'ACHIEVEMENTS'
  | 'LEADERBOARD'
  | 'SETTINGS'
  | 'PLAYING'
  | 'PAUSED'
  | 'VICTORY'
  | 'GAME_OVER';

export type GameModeId =
  | 'story'
  | 'endless'
  | 'time_attack'
  | 'boss_rush'
  | 'chaos'
  | 'one_ball'
  | 'survival'
  | 'daily'
  | 'precision';

export type EnvironmentId =
  | 'cyber_city'
  | 'space_station'
  | 'volcanic_core'
  | 'frozen_dimension'
  | 'quantum_lab'
  | 'alien_world'
  | 'dark_matter'
  | 'cosmic_battlefield';

export type BrickTypeId =
  | 'normal'
  | 'armored'
  | 'explosive'
  | 'electric'
  | 'ice'
  | 'invisible'
  | 'regeneration'
  | 'mirror'
  | 'gravity'
  | 'split'
  | 'teleport'
  | 'poison'
  | 'magnetic'
  | 'jackpot'
  | 'shield'
  | 'crystal'
  | 'time'
  | 'chaos'
  | 'quantum'
  | 'black_hole';

export type BallTypeId =
  | 'normal'
  | 'fireball'
  | 'lightning'
  | 'plasma'
  | 'ice'
  | 'nuclear'
  | 'laser'
  | 'ghost'
  | 'gravity'
  | 'split'
  | 'quantum'
  | 'meteor';

export type PaddleTypeId =
  | 'standard'
  | 'wider'
  | 'magnetic'
  | 'laser'
  | 'shield'
  | 'split'
  | 'reflective'
  | 'plasma'
  | 'quantum';

export type PowerUpTypeId =
  | 'multi_ball'
  | 'extra_life'
  | 'paddle_expand'
  | 'speed_boost'
  | 'slow_motion'
  | 'laser_attack'
  | 'energy_shield'
  | 'magnet_mode'
  | 'explosive_ball'
  | 'score_multiplier'
  | 'time_rewind'
  | 'gravity_control'
  | 'ghost_ball'
  | 'invincibility';

export type BossId =
  | 'iron_titan'
  | 'void_master'
  | 'brick_queen'
  | 'the_destroyer'
  | 'apocalypse_core';

export type RealityShiftType =
  | 'none'
  | 'reverse_gravity'
  | 'reduced_gravity'
  | 'hyper_speed'
  | 'slow_motion'
  | 'rotating_arena'
  | 'moving_boundaries';

export interface BrickConfig {
  id: BrickTypeId;
  name: string;
  description: string;
  hp: number;
  score: number;
  color: string;
  emissive: string;
  metalness: number;
  roughness: number;
  shape: 'box' | 'octa' | 'hex' | 'crystal' | 'core';
  indestructible?: boolean;
  behaviorTag?: string;
}

export interface BallConfig {
  id: BallTypeId;
  name: string;
  description: string;
  color: string;
  emissive: string;
  trailColor: string;
  baseSpeed: number;
  damage: number;
  pierce: boolean;
  cost: number;
  unlockRequirement: string;
  abilityTag: string;
}

export interface PaddleConfig {
  id: PaddleTypeId;
  name: string;
  description: string;
  color: string;
  accentColor: string;
  widthMultiplier: number;
  speedMultiplier: number;
  cost: number;
  abilityDescription: string;
}

export interface EnvironmentConfig {
  id: EnvironmentId;
  name: string;
  subtitle: string;
  primaryColor: string;
  secondaryColor: string;
  floorColor: string;
  fogColor: string;
  ambientColor: string;
  wallColor: string;
  skyTop: string;
  skyBottom: string;
  particleColor: string;
  unlockLevel: number;
}

export interface BrickInstance {
  id: number;
  type: BrickTypeId;
  x: number;
  y: number;
  z: number;
  baseX: number;
  baseZ: number;
  width: number;
  height: number;
  depth: number;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  /** Seconds to wait before a damaged shield may start regenerating. */
  shieldRegenDelay: number;
  score: number;
  frozenTimer: number;
  burnTimer: number;
  poisonTimer: number;
  hitFlash: number;
  visibleAlpha: number;
  phaseTimer: number;
  quantumState: number;
  livingMode: 'idle' | 'evade' | 'guard' | 'merge';
  age: number;
  evolved: boolean;
  isSubBrick?: boolean;
  alive: boolean;
}

export interface BallInstance {
  id: number;
  type: BallTypeId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  speed: number;
  damage: number;
  stuckToPaddle: boolean;
  paddleOffsetX: number;
  explosiveTimer: number;
  quantumTimer: number;
  quantumElement: 'fire' | 'ice' | 'electric' | 'plasma';
  laserCooldown: number;
  ghostMode: boolean;
  trail: Array<{ x: number; y: number; z: number }>;
  alive: boolean;
}

export interface PowerUpInstance {
  id: number;
  type: PowerUpTypeId;
  x: number;
  y: number;
  z: number;
  vz: number;
  color: string;
  label: string;
  alive: boolean;
}

export interface ProjectileInstance {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  color: string;
  radius: number;
  alive: boolean;
}

export interface HazardZone {
  id: number;
  kind: 'poison' | 'black_hole' | 'gravity_well' | 'time_bubble' | 'electric_field';
  x: number;
  z: number;
  radius: number;
  timer: number;
  strength: number;
}

export interface ArenaPillar {
  id: number;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  radius: number;
  alive: boolean;
}

export interface RockObstacle {
  id: number;
  variant: 1 | 2 | 3;
  x: number;
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  alive: boolean;
}

export interface BossState {
  id: BossId;
  name: string;
  subtitle: string;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  shieldHp: number;
  maxShieldHp: number;
  phase: number;
  maxPhases: number;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  width: number;
  depth: number;
  attackTimer: number;
  specialTimer: number;
  weakPointX: number;
  weakPointZ: number;
  shieldActive: boolean;
  telegraphing: boolean;
  hitFlash: number;
  /** Seconds to wait after taking damage before the boss may recharge its shield. */
  shieldRechargeDelay: number;
  alive: boolean;
  defeatedSequenceTimer: number;
}

export interface ParticleBurst {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface ShockwaveRing {
  id: number;
  x: number;
  y: number;
  z: number;
  color: string;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

export interface LightningArc {
  id: number;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface ContactFlash {
  active: boolean;
  x: number;
  y: number;
  z: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface CrystalRipple {
  active: boolean;
  x: number;
  y: number;
  z: number;
  color: string;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

export interface GlassShard {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  color: string;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  life: number;
  maxLife: number;
}

export interface FacetReflectionSweep {
  active: boolean;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface LevelDefinition {
  id: number;
  name: string;
  environment: EnvironmentId;
  difficulty:
    | 'ROOKIE'
    | 'VETERAN'
    | 'ELITE'
    | 'NIGHTMARE'
    | 'APOCALYPSE'
    | 'OMEGA'
    | 'SINGULARITY'
    | 'TRANSCENDENT';
  bossId?: BossId;
  rewardCoins: number;
  rewardXp: number;
  experimentalEnabled: boolean;
  bricks: Array<{
    col: number;
    row: number;
    type: BrickTypeId;
    living?: boolean;
  }>;
  pillars?: Array<{ x: number; z: number; hp: number }>;
  rocks?: Array<{ x: number; z: number; variant: 1 | 2 | 3; hp: number }>;
}

export interface ActiveBuffs {
  paddleExpandTimer: number;
  speedBoostTimer: number;
  slowMotionTimer: number;
  laserTimer: number;
  shieldActive: boolean;
  magnetTimer: number;
  explosiveBallTimer: number;
  scoreMultiplierTimer: number;
  gravityControlTimer: number;
  ghostBallTimer: number;
  invincibilityTimer: number;
  comboDominationTimer: number;
}

export interface HudSnapshot {
  score: number;
  bestScore: number;
  lives: number;
  maxLives: number;
  combo: number;
  multiplier: number;
  energy: number;
  maxEnergy: number;
  levelId: number;
  levelName: string;
  environment: EnvironmentId;
  mode: GameModeId;
  bricksRemaining: number;
  bricksTotal: number;
  timeElapsed: number;
  timeRemaining: number | null;
  realityShift: RealityShiftType;
  realityShiftTimer: number;
  finalChaosActive: boolean;
  destructionMemoryLevel: number;
  timeEchoReady: boolean;
  boss: BossState | null;
  activeBuffs: ActiveBuffs;
  fps: number;
  coinsEarned: number;
  starsEarned: number;
  statusMessage: string | null;
  /** Briefly set to the last collected power-up so the HUD can show a small icon sign. */
  pickupSign: PowerUpTypeId | null;
  paddleX: number;
  paddleWidth: number;
  hasStuckBall: boolean;
  ultimateReady: boolean;
  splitPaddleActive: boolean;
  /** Power-up charges currently stored, with re-deploy cooldown state. */
  powerUpInventory: Array<{ type: PowerUpTypeId; count: number; cooldown: number; cooldownMax: number }>;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  target: number;
}

export interface MissionDef {
  id: string;
  title: string;
  type: 'bricks' | 'combos' | 'powerups' | 'bosses' | 'score';
  target: number;
  rewardCoins: number;
  rewardXp: number;
}

export interface LeaderboardEntry {
  id: string;
  mode: GameModeId;
  score: number;
  level: number;
  date: string;
}

export interface PlayerSaveData {
  version: number;
  playerName: string;
  avatarId: string;
  xp: number;
  level: number;
  coins: number;
  gems: number;
  unlockedLevels: number;
  levelStars: Record<number, number>;
  unlockedBalls: BallTypeId[];
  selectedBall: BallTypeId;
  unlockedPaddles: PaddleTypeId[];
  selectedPaddle: PaddleTypeId;
  unlockedEnvironments: EnvironmentId[];
  upgrades: {
    paddleSpeed: number;
    ballPower: number;
    energyGain: number;
    luck: number;
    startingShield: number;
  };
  achievementsUnlocked: string[];
  achievementProgress: Record<string, number>;
  dailyMissionDate: string;
  dailyMissionsProgress: Record<string, number>;
  dailyMissionsClaimed: string[];
  dailyChallengeCompletedDate: string;
  stats: {
    totalBricksDestroyed: number;
    totalGamesPlayed: number;
    totalBossesDefeated: number;
    highestCombo: number;
    highestScore: number;
    totalPowerUpsCollected: number;
    totalPlayTimeSeconds: number;
  };
  highScores: Record<GameModeId, number>;
  leaderboard: LeaderboardEntry[];
  settings: {
    quality: QualityPreset;
    soundVolume: number;
    musicVolume: number;
    muted: boolean;
    screenShake: boolean;
    experimentalMechanics: boolean;
    virtualButtons: boolean;
    preferredOrientation: 'auto' | 'portrait' | 'landscape';
    controlSensitivity: number;
    difficulty: DifficultyId;
    tutorialSeen: boolean;
  };
}
