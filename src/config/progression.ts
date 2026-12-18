import { AchievementDef, MissionDef } from '../game/types';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_blood',
    title: 'First Fracture',
    description: 'Destroy 25 bricks across any mode.',
    rewardCoins: 100,
    target: 25,
  },
  {
    id: 'demolition_expert',
    title: 'Demolition Expert',
    description: 'Destroy 500 bricks total.',
    rewardCoins: 350,
    target: 500,
  },
  {
    id: 'apocalypse_architect',
    title: 'Apocalypse Architect',
    description: 'Destroy 2,500 bricks total.',
    rewardCoins: 1000,
    target: 2500,
  },
  {
    id: 'combo_master',
    title: 'Combo Domination',
    description: 'Reach a 25x hit combo.',
    rewardCoins: 300,
    target: 25,
  },
  {
    id: 'boss_slayer',
    title: 'Titan Breaker',
    description: 'Defeat your first major boss.',
    rewardCoins: 400,
    target: 1,
  },
  {
    id: 'core_shatterer',
    title: 'Beyond Destruction',
    description: 'Defeat 5 bosses across any mode.',
    rewardCoins: 1200,
    target: 5,
  },
  {
    id: 'power_collector',
    title: 'Overcharged',
    description: 'Collect 50 power-ups.',
    rewardCoins: 250,
    target: 50,
  },
  {
    id: 'high_roller',
    title: 'Neon Legend',
    description: 'Score 25,000 points in a single run.',
    rewardCoins: 500,
    target: 25000,
  },
];

export const DAILY_MISSIONS: MissionDef[] = [
  {
    id: 'daily_bricks',
    title: 'Shatter 60 Bricks',
    type: 'bricks',
    target: 60,
    rewardCoins: 180,
    rewardXp: 150,
  },
  {
    id: 'daily_combos',
    title: 'Reach a 12x Combo',
    type: 'combos',
    target: 12,
    rewardCoins: 150,
    rewardXp: 120,
  },
  {
    id: 'daily_powerups',
    title: 'Collect 10 Power-Ups',
    type: 'powerups',
    target: 10,
    rewardCoins: 140,
    rewardXp: 110,
  },
  {
    id: 'daily_boss',
    title: 'Defeat 1 Boss',
    type: 'bosses',
    target: 1,
    rewardCoins: 260,
    rewardXp: 240,
  },
];

export interface UpgradeDef {
  key: 'paddleSpeed' | 'ballPower' | 'energyGain' | 'luck' | 'startingShield';
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export const SHOP_UPGRADES: UpgradeDef[] = [
  {
    key: 'paddleSpeed',
    name: 'Thruster Boosters',
    description: '+8% paddle horizontal movement speed per level.',
    maxLevel: 5,
    baseCost: 180,
    costStep: 140,
  },
  {
    key: 'ballPower',
    name: 'Kinetic Amplifiers',
    description: '+15% energy ball impact damage per level.',
    maxLevel: 5,
    baseCost: 240,
    costStep: 180,
  },
  {
    key: 'energyGain',
    name: 'Flux Capacitors',
    description: '+15% ultimate energy charge rate per level.',
    maxLevel: 5,
    baseCost: 200,
    costStep: 150,
  },
  {
    key: 'luck',
    name: 'Drop Stabilizers',
    description: '+4% power-up drop chance from destroyed bricks per level.',
    maxLevel: 5,
    baseCost: 160,
    costStep: 130,
  },
  {
    key: 'startingShield',
    name: 'Aegis Capacitor',
    description: 'Higher levels start runs with Energy Shield and bonus max energy.',
    maxLevel: 3,
    baseCost: 350,
    costStep: 300,
  },
];
