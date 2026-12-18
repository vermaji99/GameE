import { PowerUpTypeId } from '../game/types';

export interface PowerUpConfig {
  id: PowerUpTypeId;
  name: string;
  shortLabel: string;
  color: string;
  duration: number; // 0 for instant
  weight: number;
}

export const POWERUP_CONFIGS: Record<PowerUpTypeId, PowerUpConfig> = {
  multi_ball: {
    id: 'multi_ball',
    name: 'Multi Ball',
    shortLabel: 'x3 BALL',
    color: '#00e5ff',
    duration: 0,
    weight: 14,
  },
  extra_life: {
    id: 'extra_life',
    name: 'Extra Life',
    shortLabel: '+1 LIFE',
    color: '#ff2a6d',
    duration: 0,
    weight: 5,
  },
  paddle_expand: {
    id: 'paddle_expand',
    name: 'Paddle Expansion',
    shortLabel: 'WIDE',
    color: '#00f5d4',
    duration: 14,
    weight: 12,
  },
  speed_boost: {
    id: 'speed_boost',
    name: 'Ball Speed Boost',
    shortLabel: 'TURBO',
    color: '#ff9e00',
    duration: 10,
    weight: 9,
  },
  slow_motion: {
    id: 'slow_motion',
    name: 'Slow Motion',
    shortLabel: 'CHRONO',
    color: '#90e0ef',
    duration: 9,
    weight: 10,
  },
  laser_attack: {
    id: 'laser_attack',
    name: 'Laser Attack',
    shortLabel: 'LASER',
    color: '#ff3b30',
    duration: 12,
    weight: 11,
  },
  energy_shield: {
    id: 'energy_shield',
    name: 'Energy Shield',
    shortLabel: 'SHIELD',
    color: '#3a86ff',
    duration: 0,
    weight: 10,
  },
  magnet_mode: {
    id: 'magnet_mode',
    name: 'Magnet Mode',
    shortLabel: 'MAGNET',
    color: '#ff007f',
    duration: 13,
    weight: 9,
  },
  explosive_ball: {
    id: 'explosive_ball',
    name: 'Explosive Ball',
    shortLabel: 'BLAST',
    color: '#ff5400',
    duration: 11,
    weight: 10,
  },
  score_multiplier: {
    id: 'score_multiplier',
    name: 'Score Multiplier',
    shortLabel: '2X SCORE',
    color: '#ffd700',
    duration: 14,
    weight: 10,
  },
  time_rewind: {
    id: 'time_rewind',
    name: 'Time Rewind',
    shortLabel: 'ECHO+',
    color: '#48bfe3',
    duration: 0,
    weight: 7,
  },
  gravity_control: {
    id: 'gravity_control',
    name: 'Gravity Control',
    shortLabel: 'GRAV-AIM',
    color: '#9d4edd',
    duration: 11,
    weight: 8,
  },
  ghost_ball: {
    id: 'ghost_ball',
    name: 'Ghost Ball',
    shortLabel: 'GHOST',
    color: '#a2d2ff',
    duration: 10,
    weight: 9,
  },
  invincibility: {
    id: 'invincibility',
    name: 'Temporary Invincibility',
    shortLabel: 'AEGIS',
    color: '#76ff03',
    duration: 9,
    weight: 6,
  },
};

export const POWERUP_LIST = Object.values(POWERUP_CONFIGS);
