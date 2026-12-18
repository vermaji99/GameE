import { GameModeId } from '../game/types';

export interface GameModeConfig {
  id: GameModeId;
  name: string;
  tagline: string;
  description: string;
  accent: string;
  lives: number;
  timeLimitSeconds: number | null;
}

export const GAME_MODES: GameModeConfig[] = [
  {
    id: 'story',
    name: 'Story Mode',
    tagline: '100-Sector Campaign · 10 Regions · 21 Bosses',
    description: 'Battle across 10 futuristic regions, clear every sector, and shatter The Apocalypse Core.',
    accent: '#00e5ff',
    lives: 3,
    timeLimitSeconds: null,
  },
  {
    id: 'endless',
    name: 'Endless Mode',
    tagline: 'Infinite Procedural Waves',
    description: 'Destroy ever-escalating brick formations with escalating speed and boss raids every 5 waves.',
    accent: '#00f5d4',
    lives: 3,
    timeLimitSeconds: null,
  },
  {
    id: 'time_attack',
    name: 'Time Attack',
    tagline: '120-Second Destruction Blitz',
    description: 'Maximize destruction before the countdown expires. Clearing waves adds bonus time.',
    accent: '#ff9e00',
    lives: 5,
    timeLimitSeconds: 120,
  },
  {
    id: 'boss_rush',
    name: 'Boss Rush',
    tagline: '5 Titans Back-to-Back',
    description: 'Confront Iron Titan, Void Master, Brick Queen, The Destroyer, and Apocalypse Core sequentially.',
    accent: '#ff2a6d',
    lives: 4,
    timeLimitSeconds: null,
  },
  {
    id: 'chaos',
    name: 'Chaos Mode',
    tagline: 'Rapid Reality Shifts',
    description: 'Physics mutates every 12 seconds with living bricks, chaos events, and high coin multipliers.',
    accent: '#9d4edd',
    lives: 4,
    timeLimitSeconds: null,
  },
  {
    id: 'one_ball',
    name: 'One Ball Challenge',
    tagline: '1 Life • 1 Ball • High Stakes',
    description: 'Pure arcade mastery: one life, no multi-ball safety net, 2.5x score & reward multiplier.',
    accent: '#ffd700',
    lives: 1,
    timeLimitSeconds: null,
  },
  {
    id: 'survival',
    name: 'Survival Mode',
    tagline: 'Advancing Brick Swarm',
    description: 'Formations descend periodically toward your paddle. Hold the line or face overload.',
    accent: '#76ff03',
    lives: 3,
    timeLimitSeconds: null,
  },
  {
    id: 'daily',
    name: 'Daily Challenge',
    tagline: 'Deterministic Seeded Sector',
    description: 'Today’s custom-seeded gauntlet with bonus coins and XP upon first daily victory.',
    accent: '#48bfe3',
    lives: 3,
    timeLimitSeconds: null,
  },
  {
    id: 'precision',
    name: 'Precision Mode',
    tagline: 'Sniper Trajectory Mastery',
    description: 'Predictive aim guide enabled, smaller paddle, massive combo bonuses for clean streaks.',
    accent: '#ff66ff',
    lives: 3,
    timeLimitSeconds: null,
  },
];
