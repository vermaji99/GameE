import {
  BRICK_COLS,
  BRICK_COL_STEP,
  BRICK_ROW_STEP,
  BRICK_TOP_Z,
  TOTAL_STORY_SECTORS,
} from '../../config/constants';
import {
  BossId,
  BrickTypeId,
  EnvironmentId,
  GameModeId,
  LevelDefinition,
} from '../types';
import { getTodayKey } from '../systems/SaveManager';

type BrickPlacement = {
  col: number;
  row: number;
  type: BrickTypeId;
  living?: boolean;
};

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) + 1;
}

export function gridToWorld(col: number, row: number): { x: number; z: number } {
  const halfCols = (BRICK_COLS - 1) / 2;
  return {
    x: (col - halfCols) * BRICK_COL_STEP,
    z: BRICK_TOP_Z + row * BRICK_ROW_STEP,
  };
}

const CHAR_MAP: Record<string, BrickTypeId> = {
  '.': 'normal',
  A: 'armored',
  E: 'explosive',
  Z: 'electric',
  I: 'ice',
  V: 'invisible',
  R: 'regeneration',
  M: 'mirror',
  G: 'gravity',
  S: 'split',
  T: 'teleport',
  P: 'poison',
  N: 'magnetic',
  J: 'jackpot',
  H: 'shield',
  C: 'crystal',
  K: 'time',
  X: 'chaos',
  Q: 'quantum',
  B: 'black_hole',
};

function parseLayout(lines: string[], livingRows: number[] = []): BrickPlacement[] {
  const out: BrickPlacement[] = [];
  lines.forEach((line, row) => {
    for (let col = 0; col < Math.min(line.length, BRICK_COLS); col++) {
      const ch = line[col];
      if (ch === ' ' || ch === '_') continue;
      const type = CHAR_MAP[ch] ?? 'normal';
      out.push({
        col,
        row,
        type,
        living: livingRows.includes(row),
      });
    }
  });
  return out;
}

const HANDCRAFTED_STORY_LEVELS: LevelDefinition[] = [
  {
    id: 1,
    name: 'Sector 01: Neon Breach',
    environment: 'cyber_city',
    difficulty: 'ROOKIE',
    rewardCoins: 120,
    rewardXp: 100,
    experimentalEnabled: false,
    bricks: parseLayout([
      '..C..J..C..',
      '.A.E...E.A.',
      '...Z...Z...',
      '...........',
      '..S.....S..',
    ]),
  },
  {
    id: 2,
    name: 'Sector 02: Voltaic Grid',
    environment: 'cyber_city',
    difficulty: 'ROOKIE',
    rewardCoins: 150,
    rewardXp: 130,
    experimentalEnabled: true,
    bricks: parseLayout([
      '.Z.A.J.A.Z.',
      '..E.C.C.E..',
      '.I.......I.',
      '..M..S..M..',
      '.N.......N.',
    ]),
  },
  {
    id: 3,
    name: 'Sector 03: Orbital Bastion',
    environment: 'space_station',
    difficulty: 'ROOKIE',
    rewardCoins: 180,
    rewardXp: 160,
    experimentalEnabled: true,
    bricks: parseLayout(
      [
        'H.A.C.C.A.H',
        '.E.Z...Z.E.',
        '..T..J..T..',
        '.R..I.I..R.',
        '.....S.....',
      ],
      [4]
    ),
    pillars: [
      { x: -6.5, z: 3.5, hp: 4 },
      { x: 6.5, z: 3.5, hp: 4 },
    ],
    rocks: [
      { x: -4.4, z: 1.6, variant: 1, hp: 3 },
      { x: 4.4, z: 1.6, variant: 2, hp: 4 },
    ],
  },
  {
    id: 4,
    name: 'Sector 04: The Iron Titan',
    environment: 'space_station',
    difficulty: 'VETERAN',
    bossId: 'iron_titan',
    rewardCoins: 380,
    rewardXp: 350,
    experimentalEnabled: true,
    bricks: parseLayout([
      'H.A.....A.H',
      '.E...J...E.',
    ]),
    pillars: [
      { x: -7.5, z: 2.8, hp: 5 },
      { x: 7.5, z: 2.8, hp: 5 },
    ],
  },
  {
    id: 5,
    name: 'Sector 05: Magma Conduit',
    environment: 'volcanic_core',
    difficulty: 'VETERAN',
    rewardCoins: 220,
    rewardXp: 200,
    experimentalEnabled: true,
    bricks: parseLayout(
      [
        '.E.A.E.A.E.',
        'A.P.C.C.P.A',
        '.G...J...G.',
        '..R.S.S.R..',
        '.N...K...N.',
      ],
      [3]
    ),
    rocks: [
      { x: 0, z: 1.8, variant: 1, hp: 4 },
    ],
  },
  {
    id: 6,
    name: 'Sector 06: Glacial Prism',
    environment: 'frozen_dimension',
    difficulty: 'VETERAN',
    rewardCoins: 240,
    rewardXp: 220,
    experimentalEnabled: true,
    bricks: parseLayout(
      [
        'I.C.H.H.C.I',
        '.I.M.J.M.I.',
        '..V..Z..V..',
        '.S..I.I..S.',
        '..K.....K..',
      ],
      [2]
    ),
  },
  {
    id: 7,
    name: 'Sector 07: Cryo Labyrinth',
    environment: 'frozen_dimension',
    difficulty: 'VETERAN',
    rewardCoins: 260,
    rewardXp: 240,
    experimentalEnabled: true,
    bricks: parseLayout(
      [
        'A.I.T.T.I.A',
        '.H.R.C.R.H.',
        '.I.E.J.E.I.',
        '..N..G..N..',
        '.V...S...V.',
      ],
      [4]
    ),
    pillars: [{ x: 0, z: 3.8, hp: 6 }],
    rocks: [
      { x: -5.2, z: 1.4, variant: 2, hp: 4 },
      { x: 5.2, z: 1.4, variant: 3, hp: 4 },
    ],
  },
  {
    id: 8,
    name: 'Sector 08: The Void Master',
    environment: 'dark_matter',
    difficulty: 'ELITE',
    bossId: 'void_master',
    rewardCoins: 460,
    rewardXp: 420,
    experimentalEnabled: true,
    bricks: parseLayout([
      'G.B..J..B.G',
      '.T...K...T.',
    ]),
  },
  {
    id: 9,
    name: 'Sector 09: Collider Ring',
    environment: 'quantum_lab',
    difficulty: 'ELITE',
    rewardCoins: 290,
    rewardXp: 270,
    experimentalEnabled: true,
    bricks: parseLayout(
      [
        '.Q.H.C.H.Q.',
        'K.Z..J..Z.K',
        '.M.T.E.T.M.',
        '..Q.S.S.Q..',
        '.V...X...V.',
      ],
      [3, 4]
    ),
  },
  {
    id: 10,
    name: 'Sector 10: Xeno Hive',
    environment: 'alien_world',
    difficulty: 'ELITE',
    rewardCoins: 320,
    rewardXp: 300,
    experimentalEnabled: true,
    bricks: parseLayout(
      [
        'P.R.A.A.R.P',
        '.P.E.J.E.P.',
        '..S.C.C.S..',
        '.N..G.G..N.',
        '..R..X..R..',
      ],
      [2, 4]
    ),
    rocks: [
      { x: -3.8, z: 1.8, variant: 3, hp: 5 },
      { x: 3.8, z: 1.8, variant: 2, hp: 4 },
    ],
  },
  {
    id: 11,
    name: 'Sector 11: Biolume Citadel',
    environment: 'alien_world',
    difficulty: 'ELITE',
    rewardCoins: 340,
    rewardXp: 320,
    experimentalEnabled: true,
    bricks: parseLayout(
      [
        'H.P.R.R.P.H',
        '.Q.Z.J.Z.Q.',
        'A.I.M.M.I.A',
        '.T..S.S..T.',
        '..K..B..K..',
      ],
      [3]
    ),
    pillars: [
      { x: -5.5, z: 3.4, hp: 6 },
      { x: 5.5, z: 3.4, hp: 6 },
    ],
  },
  {
    id: 12,
    name: 'Sector 12: The Brick Queen',
    environment: 'alien_world',
    difficulty: 'ELITE',
    bossId: 'brick_queen',
    rewardCoins: 540,
    rewardXp: 500,
    experimentalEnabled: true,
    bricks: parseLayout([
      'H.R..J..R.H',
      '.P..S.S..P.',
    ]),
  },
  {
    id: 13,
    name: 'Sector 13: Event Horizon',
    environment: 'dark_matter',
    difficulty: 'NIGHTMARE',
    rewardCoins: 380,
    rewardXp: 360,
    experimentalEnabled: true,
    bricks: parseLayout(
      [
        'B.G.H.H.G.B',
        '.Q.V.J.V.Q.',
        'M.E.T.T.E.M',
        '.N..X.X..N.',
        '..K.C.C.K..',
      ],
      [1, 3]
    ),
    rocks: [
      { x: 0, z: 2.0, variant: 3, hp: 5 },
    ],
  },
  {
    id: 14,
    name: 'Sector 14: Chrono Singularity',
    environment: 'quantum_lab',
    difficulty: 'NIGHTMARE',
    rewardCoins: 400,
    rewardXp: 380,
    experimentalEnabled: true,
    bricks: parseLayout(
      [
        'K.Q.A.A.Q.K',
        '.Z.B.J.B.Z.',
        'H.T.M.M.T.H',
        '.R..X.X..R.',
        '..S.I.I.S..',
      ],
      [3, 4]
    ),
  },
  {
    id: 15,
    name: 'Sector 15: Solar Inferno',
    environment: 'volcanic_core',
    difficulty: 'NIGHTMARE',
    rewardCoins: 430,
    rewardXp: 400,
    experimentalEnabled: true,
    bricks: parseLayout(
      [
        'A.E.H.H.E.A',
        '.E.X.J.X.E.',
        'G.P.Q.Q.P.G',
        '.R.Z.C.Z.R.',
        '..N..B..N..',
      ],
      [3]
    ),
    rocks: [
      { x: 0, z: 1.8, variant: 1, hp: 4 },
    ],
  },
  {
    id: 16,
    name: 'Sector 16: The Destroyer',
    environment: 'cosmic_battlefield',
    difficulty: 'NIGHTMARE',
    bossId: 'the_destroyer',
    rewardCoins: 650,
    rewardXp: 600,
    experimentalEnabled: true,
    bricks: parseLayout([
      'H.A..J..A.H',
      '.E..X.X..E.',
    ]),
    pillars: [
      { x: -7.0, z: 3.5, hp: 7 },
      { x: 0, z: 3.5, hp: 7 },
      { x: 7.0, z: 3.5, hp: 7 },
    ],
  },
  {
    id: 17,
    name: 'Sector 17: Entropy Storm',
    environment: 'cosmic_battlefield',
    difficulty: 'APOCALYPSE',
    rewardCoins: 480,
    rewardXp: 460,
    experimentalEnabled: true,
    bricks: parseLayout(
      [
        'Q.B.H.H.B.Q',
        'X.E.Z.Z.E.X',
        '.K.V.J.V.K.',
        'M.R.P.P.R.M',
        '.S..G.G..S.',
      ],
      [2, 4]
    ),
    rocks: [
      { x: -3.8, z: 1.8, variant: 3, hp: 5 },
      { x: 3.8, z: 1.8, variant: 2, hp: 4 },
    ],
  },
  {
    id: 18,
    name: 'Sector 18: Void Citadel',
    environment: 'dark_matter',
    difficulty: 'APOCALYPSE',
    rewardCoins: 520,
    rewardXp: 500,
    experimentalEnabled: true,
    bricks: parseLayout(
      [
        'H.Q.B.B.Q.H',
        'A.N.T.T.N.A',
        '.X.C.J.C.X.',
        'I.Z.E.E.Z.I',
        '.R..S.S..R.',
      ],
      [2, 4]
    ),
    rocks: [
      { x: -3.8, z: 1.8, variant: 3, hp: 5 },
      { x: 3.8, z: 1.8, variant: 2, hp: 4 },
    ],
  },
  {
    id: 19,
    name: 'Sector 19: Omega Gauntlet',
    environment: 'cosmic_battlefield',
    difficulty: 'APOCALYPSE',
    rewardCoins: 580,
    rewardXp: 550,
    experimentalEnabled: true,
    bricks: parseLayout(
      [
        'B.H.Q.Q.H.B',
        'E.X.K.K.X.E',
        'Z.M.J.J.M.Z',
        'P.R.G.G.R.P',
        'S.V.I.I.V.S',
      ],
      [1, 3, 4]
    ),
    pillars: [
      { x: -6.0, z: 3.6, hp: 8 },
      { x: 6.0, z: 3.6, hp: 8 },
    ],
  },
  {
    id: 20,
    name: 'Sector 20: The Apocalypse Core',
    environment: 'cosmic_battlefield',
    difficulty: 'APOCALYPSE',
    bossId: 'apocalypse_core',
    rewardCoins: 1200,
    rewardXp: 1000,
    experimentalEnabled: true,
    bricks: parseLayout([
      'H.Q..J..Q.H',
      '.B..E.E..B.',
    ]),
    pillars: [
      { x: -7.2, z: 3.4, hp: 8 },
      { x: 7.2, z: 3.4, hp: 8 },
    ],
  },
];

const ALL_ENVS: EnvironmentId[] = [
  'cyber_city',
  'space_station',
  'volcanic_core',
  'frozen_dimension',
  'quantum_lab',
  'alien_world',
  'dark_matter',
  'cosmic_battlefield',
];

const BOSS_ORDER: BossId[] = [
  'iron_titan',
  'void_master',
  'brick_queen',
  'the_destroyer',
  'apocalypse_core',
];

const SPECIAL_POOL: BrickTypeId[] = [
  'normal',
  'normal',
  'armored',
  'explosive',
  'electric',
  'ice',
  'invisible',
  'regeneration',
  'mirror',
  'gravity',
  'split',
  'teleport',
  'poison',
  'magnetic',
  'jackpot',
  'shield',
  'crystal',
  'time',
  'chaos',
  'quantum',
  'black_hole',
];

/**
 * The Story campaign is organised into 10 "regions" of 10 sectors each.
 * Sectors 1-20 are hand-authored; 21-100 are procedurally generated from a
 * deterministic seed so every player faces the exact same campaign.
 */
const REGION_ENVS: EnvironmentId[] = [
  'cyber_city',
  'space_station',
  'volcanic_core',
  'frozen_dimension',
  'quantum_lab',
  'alien_world',
  'dark_matter',
  'cosmic_battlefield',
  'dark_matter',
  'cosmic_battlefield',
];

const REGION_NAMES = [
  'Neon Reach',
  'Orbital Belt',
  'Magma Veins',
  'Cryo Expanse',
  'Quanta Field',
  'Xeno Bloom',
  'Null Void',
  'Starlight Rim',
  'Singularity Deep',
  'Omega Horizon',
];

const NAME_PREFIX = [
  'Ion', 'Nova', 'Vex', 'Zen', 'Astra', 'Kryo', 'Pulsar', 'Quasar',
  'Helix', 'Nyx', 'Onyx', 'Rift', 'Solar', 'Tera', 'Umbra', 'Vega',
  'Wraith', 'Xeno', 'Yara', 'Zephyr', 'Aeon', 'Cinder', 'Drift', 'Echo',
  'Flux', 'Halo', 'Karma', 'Lumen',
];

const NAME_SUFFIX = [
  'Drift', 'Spire', 'Gate', 'Core', 'Nexus', 'Array', 'Reef', 'Vault',
  'Storm', 'Citadel', 'Rift', 'Bloom', 'Cascade', 'Forge', 'Halo', 'Prism',
];

function difficultyForSector(id: number): LevelDefinition['difficulty'] {
  if (id <= 28) return 'APOCALYPSE';
  if (id <= 40) return 'OMEGA';
  if (id <= 55) return 'SINGULARITY';
  return 'TRANSCENDENT';
}

function generateStorySector(id: number): LevelDefinition {
  const rng = seededRandom(id * 104729 + 2654435761);
  const regionIndex = Math.min(REGION_NAMES.length - 1, Math.floor((id - 1) / 10));
  const environment = REGION_ENVS[regionIndex];

  const isBoss = id % 5 === 0;
  const bossId = isBoss ? BOSS_ORDER[(Math.floor(id / 5) - 1) % BOSS_ORDER.length] : undefined;

  const step = id - 20; // 1..80 — how deep into the generated campaign we are
  const rows = Math.min(6, 3 + Math.floor(step / 16));
  const actualRows = bossId ? 2 : rows;

  const bricks: BrickPlacement[] = [];
  const specialPool = Math.min(SPECIAL_POOL.length, 8 + Math.floor(step / 8));
  for (let r = 0; r < actualRows; r++) {
    for (let c = 0; c < BRICK_COLS; c++) {
      const gapChance = bossId ? 0.34 : Math.max(0.08, 0.18 - step * 0.0008);
      if (rng() < gapChance) continue;
      bricks.push({
        col: c,
        row: r,
        type: SPECIAL_POOL[Math.floor(rng() * specialPool)],
        living: r === actualRows - 1 && rng() < 0.3,
      });
    }
  }
  if (bricks.length === 0) {
    bricks.push({ col: 5, row: 1, type: 'jackpot' });
  }

  const pillars =
    !bossId && id % 3 === 0
      ? [
          { x: -6.2, z: 3.4, hp: Math.min(12, 5 + Math.floor(step / 12)) },
          { x: 6.2, z: 3.4, hp: Math.min(12, 5 + Math.floor(step / 12)) },
        ]
      : undefined;

  const rocks =
    !bossId && id % 4 === 0
      ? [
          { x: -3.6, z: 1.7, variant: 2 as const, hp: Math.min(10, 4 + Math.floor(step / 16)) },
          { x: 3.6, z: 1.7, variant: 3 as const, hp: Math.min(10, 4 + Math.floor(step / 16)) },
        ]
      : undefined;

  const codename = `${NAME_PREFIX[Math.floor(rng() * NAME_PREFIX.length)]} ${
    NAME_SUFFIX[Math.floor(rng() * NAME_SUFFIX.length)]
  }`;

  return {
    id,
    name: `Sector ${String(id).padStart(2, '0')}: ${codename}`,
    environment,
    difficulty: difficultyForSector(id),
    bossId,
    rewardCoins: 240 + id * 42,
    rewardXp: 200 + id * 36,
    experimentalEnabled: true,
    bricks,
    pillars,
    rocks,
  };
}

/** Full 100-sector story campaign: 20 hand-authored + 80 generated sectors. */
const STORY_LEVELS: LevelDefinition[] = [
  ...HANDCRAFTED_STORY_LEVELS,
  ...Array.from({ length: TOTAL_STORY_SECTORS - HANDCRAFTED_STORY_LEVELS.length }, (_, i) =>
    generateStorySector(HANDCRAFTED_STORY_LEVELS.length + 1 + i)
  ),
];

/** Region metadata for the Sector World Map UI. */
export interface StoryRegion {
  index: number;
  name: string;
  environment: EnvironmentId;
  fromSector: number;
  toSector: number;
}

export const STORY_REGIONS: StoryRegion[] = Array.from({ length: 10 }, (_, i) => ({
  index: i,
  name: REGION_NAMES[i],
  environment: REGION_ENVS[i],
  fromSector: i * 10 + 1,
  toSector: (i + 1) * 10,
}));

export class LevelManager {
  getStoryLevels(): LevelDefinition[] {
    return STORY_LEVELS;
  }

  getLevel(mode: GameModeId, levelIndex: number): LevelDefinition {
    if (mode === 'story') {
      const clamped = Math.max(1, Math.min(STORY_LEVELS.length, levelIndex));
      return STORY_LEVELS[clamped - 1];
    }

    if (mode === 'boss_rush') {
      const bossIdx = (levelIndex - 1) % BOSS_ORDER.length;
      const bossId = BOSS_ORDER[bossIdx];
      const env = ALL_ENVS[(bossIdx * 2) % ALL_ENVS.length];
      return {
        id: levelIndex,
        name: `Boss Rush ${levelIndex}/5`,
        environment: env,
        difficulty: 'APOCALYPSE',
        bossId,
        rewardCoins: 400 + bossIdx * 150,
        rewardXp: 350 + bossIdx * 120,
        experimentalEnabled: true,
        bricks: parseLayout([
          'H.E..J..E.H',
        ]),
      };
    }

    if (mode === 'daily') {
      return this.generateProceduralLevel(
        levelIndex,
        hashString(getTodayKey()) + levelIndex * 97,
        'Daily Sector: ' + getTodayKey(),
        true
      );
    }

    return this.generateProceduralLevel(
      levelIndex,
      levelIndex * 7919 + hashString(mode),
      `${mode.replace('_', ' ').toUpperCase()} — Wave ${levelIndex}`,
      mode !== 'precision'
    );
  }

  private generateProceduralLevel(
    wave: number,
    seed: number,
    name: string,
    experimentalEnabled: boolean
  ): LevelDefinition {
    const rng = seededRandom(seed);
    const env = ALL_ENVS[(wave - 1) % ALL_ENVS.length];
    const rows = Math.min(6, 4 + Math.floor(wave / 3));
    const bricks: BrickPlacement[] = [];

    const bossId = wave % 5 === 0 ? BOSS_ORDER[(Math.floor(wave / 5) - 1) % BOSS_ORDER.length] : undefined;
    const actualRows = bossId ? 2 : rows;

    for (let r = 0; r < actualRows; r++) {
      for (let c = 0; c < BRICK_COLS; c++) {
        if (rng() < 0.16) continue;
        const maxPool = Math.min(SPECIAL_POOL.length, 8 + wave * 2);
        const type = SPECIAL_POOL[Math.floor(rng() * maxPool)];
        bricks.push({
          col: c,
          row: r,
          type,
          living: r >= actualRows - 1 && rng() < 0.35,
        });
      }
    }

    if (bricks.length === 0) {
      bricks.push({ col: 5, row: 1, type: 'jackpot' });
    }

    return {
      id: wave,
      name,
      environment: env,
      difficulty: wave >= 10 ? 'APOCALYPSE' : wave >= 6 ? 'NIGHTMARE' : wave >= 3 ? 'ELITE' : 'VETERAN',
      bossId,
      rewardCoins: 140 + wave * 40,
      rewardXp: 120 + wave * 35,
      experimentalEnabled,
      bricks,
    };
  }
}

export const levelManager = new LevelManager();
