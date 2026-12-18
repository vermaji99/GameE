import { QualityPreset } from '../game/types';

export const ARENA_HALF_W = 11.0;
export const ARENA_HALF_D = 14.0;
export const ARENA_WIDTH = ARENA_HALF_W * 2;
export const ARENA_DEPTH = ARENA_HALF_D * 2;

export const PADDLE_Z = 11.6;
export const PADDLE_Y = 0.45;
export const PADDLE_BASE_WIDTH = 3.2;
export const PADDLE_HEIGHT = 0.55;
export const PADDLE_DEPTH = 0.9;
export const PADDLE_BASE_SPEED = 24;

export const BALL_Y = 0.45;
export const BALL_BASE_RADIUS = 0.36;
export const BALL_MIN_SPEED = 11.5;
export const BALL_MAX_SPEED = 28.0;
export const BALL_MIN_VZ_RATIO = 0.28; // Prevents horizontal infinite loops

export const BRICK_Y = 0.5;
export const BRICK_WIDTH = 1.75;
export const BRICK_HEIGHT = 0.72;
export const BRICK_DEPTH = 0.95;
export const BRICK_COLS = 11;
export const BRICK_COL_STEP = 1.92;
export const BRICK_ROW_STEP = 1.25;
export const BRICK_TOP_Z = -11.2;

/** Total number of hand-authored + generated sectors in the Story campaign. */
export const TOTAL_STORY_SECTORS = 100;

export const MAX_SIMULTANEOUS_BALLS = 14;
export const MAX_PARTICLES_MAP: Record<QualityPreset, number> = {
  LOW: 160,
  MEDIUM: 360,
  HIGH: 700,
  ULTRA: 1200,
};

export interface QualitySettings {
  dpr: [number, number];
  shadows: boolean;
  bloom: boolean;
  bloomIntensity: number;
  envParticles: number;
  trailLength: number;
  maxParticles: number;
}

export const QUALITY_PRESETS: Record<QualityPreset, QualitySettings> = {
  LOW: {
    dpr: [1, 1],
    shadows: false,
    bloom: false,
    bloomIntensity: 0,
    envParticles: 40,
    trailLength: 8,
    maxParticles: 160,
  },
  MEDIUM: {
    dpr: [1, 1.5],
    shadows: false,
    bloom: true,
    bloomIntensity: 0.45,
    envParticles: 90,
    trailLength: 12,
    maxParticles: 360,
  },
  HIGH: {
    dpr: [1, 1.5],
    shadows: true,
    bloom: true,
    bloomIntensity: 0.75,
    envParticles: 160,
    trailLength: 18,
    maxParticles: 700,
  },
  ULTRA: {
    dpr: [1.5, 2],
    shadows: true,
    bloom: true,
    bloomIntensity: 1.05,
    envParticles: 280,
    trailLength: 24,
    maxParticles: 1200,
  },
};
