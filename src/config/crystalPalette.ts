import { BrickInstance, BrickTypeId } from '../game/types';

export type CrystalGemId =
  | 'ruby-red'
  | 'sapphire-blue'
  | 'emerald-green'
  | 'amethyst-purple'
  | 'aquamarine-cyan'
  | 'citrine-yellow'
  | 'amber-orange'
  | 'pink-diamond';

export const CRYSTAL_GEM_IDS: CrystalGemId[] = [
  'ruby-red',
  'sapphire-blue',
  'emerald-green',
  'amethyst-purple',
  'aquamarine-cyan',
  'citrine-yellow',
  'amber-orange',
  'pink-diamond',
];

export const CRYSTAL_GEM_COLORS: Record<CrystalGemId, string> = {
  'ruby-red': '#ff2244',
  'sapphire-blue': '#1e78ff',
  'emerald-green': '#00d964',
  'amethyst-purple': '#a833ff',
  'aquamarine-cyan': '#00e5ff',
  'citrine-yellow': '#ffd500',
  'amber-orange': '#ff7b00',
  'pink-diamond': '#ff4da6',
};

const BRICK_TYPE_TO_GEM: Partial<Record<BrickTypeId, CrystalGemId>> = {
  armored: 'sapphire-blue',
  explosive: 'amber-orange',
  electric: 'aquamarine-cyan',
  ice: 'aquamarine-cyan',
  invisible: 'amethyst-purple',
  regeneration: 'emerald-green',
  mirror: 'aquamarine-cyan',
  gravity: 'amethyst-purple',
  split: 'amber-orange',
  teleport: 'aquamarine-cyan',
  poison: 'emerald-green',
  magnetic: 'ruby-red',
  jackpot: 'citrine-yellow',
  shield: 'sapphire-blue',
  crystal: 'pink-diamond',
  time: 'sapphire-blue',
  chaos: 'pink-diamond',
  quantum: 'amethyst-purple',
  black_hole: 'amethyst-purple',
};

export function resolveBrickCrystalGem(brick: BrickInstance): CrystalGemId {
  if (brick.type === 'quantum') {
    if (brick.quantumState === 0) return 'emerald-green';
    if (brick.quantumState === 1) return 'aquamarine-cyan';
    return 'pink-diamond';
  }
  if (brick.type !== 'normal') {
    return BRICK_TYPE_TO_GEM[brick.type] ?? 'sapphire-blue';
  }
  const rowBand = Math.abs(Math.round((brick.baseZ + 11.2) / 1.25));
  const colBand = Math.abs(Math.round((brick.baseX + 10) / 3.84));
  return CRYSTAL_GEM_IDS[(rowBand * 2 + colBand) % CRYSTAL_GEM_IDS.length];
}

export function resolveBrickGemColor(brick: BrickInstance): string {
  return CRYSTAL_GEM_COLORS[resolveBrickCrystalGem(brick)];
}
