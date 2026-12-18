import { DifficultyId } from '../game/types';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  /** Short, plain-language summary shown under the selector. */
  description: string;
  /** Extra lives added on top of the mode's base lives. */
  lifeBonus: number;
  /** Multiplier applied to coins & XP earned at the end of a run. */
  rewardMultiplier: number;
  accent: string;
}

export const DIFFICULTY_CONFIGS: Record<DifficultyId, DifficultyConfig> = {
  EASY: {
    id: 'EASY',
    label: 'Easy',
    description: 'One extra life and full rewards. Best for learning the game.',
    lifeBonus: 1,
    rewardMultiplier: 1.0,
    accent: '#00f5d4',
  },
  NORMAL: {
    id: 'NORMAL',
    label: 'Normal',
    description: 'The intended experience — balanced lives and rewards.',
    lifeBonus: 0,
    rewardMultiplier: 1.0,
    accent: '#00e5ff',
  },
  HARD: {
    id: 'HARD',
    label: 'Hard',
    description: 'One fewer life but +30% coins & XP for a real challenge.',
    lifeBonus: -1,
    rewardMultiplier: 1.3,
    accent: '#ff2a6d',
  },
};

export const DIFFICULTY_ORDER: DifficultyId[] = ['EASY', 'NORMAL', 'HARD'];

export function getDifficulty(id: DifficultyId): DifficultyConfig {
  return DIFFICULTY_CONFIGS[id] ?? DIFFICULTY_CONFIGS.NORMAL;
}
