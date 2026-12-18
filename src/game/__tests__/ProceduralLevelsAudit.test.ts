import { beforeEach, describe, expect, it } from 'vitest';
import { ARENA_HALF_W, TOTAL_STORY_SECTORS } from '../../config/constants';
import { GameEngine } from '../engine/GameEngine';
import { levelManager, STORY_REGIONS } from '../levels/LevelManager';
import { saveManager } from '../systems/SaveManager';
import { BossId, BrickTypeId, EnvironmentId, GameModeId } from '../types';

const VALID_BRICKS = new Set<BrickTypeId>([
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
]);

const VALID_ENVS = new Set<EnvironmentId>([
  'cyber_city',
  'space_station',
  'volcanic_core',
  'frozen_dimension',
  'quantum_lab',
  'alien_world',
  'dark_matter',
  'cosmic_battlefield',
]);

const VALID_BOSSES = new Set<BossId>([
  'iron_titan',
  'void_master',
  'brick_queen',
  'the_destroyer',
  'apocalypse_core',
]);

// Every mode that builds its waves procedurally (Story & Boss Rush are fixed).
const PROCEDURAL_MODES: GameModeId[] = [
  'endless',
  'time_attack',
  'chaos',
  'one_ball',
  'survival',
  'precision',
];

const MAX_WAVE = 100;

describe('NEON BREACH — Level Audit (waves 1–100)', () => {
  beforeEach(() => {
    const store: Record<string, string> = {};
    (globalThis as unknown as { localStorage: Storage }).localStorage = {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => {
        store[k] = v;
      },
      removeItem: (k: string) => {
        delete store[k];
      },
      clear: () => {
        for (const k of Object.keys(store)) delete store[k];
      },
      key: (i: number) => Object.keys(store)[i] ?? null,
      get length() {
        return Object.keys(store).length;
      },
    };
    saveManager.resetProgress();
  });

  function assertLevelShape(
    label: string,
    lvl: ReturnType<typeof levelManager.getLevel>,
    expectBoss: boolean
  ) {
    expect(lvl.bricks.length, `${label}: should have bricks`).toBeGreaterThan(0);
    expect(VALID_ENVS.has(lvl.environment), `${label}: invalid env`).toBe(true);
    expect(lvl.rewardCoins, `${label}: reward should be positive`).toBeGreaterThan(0);
    expect(lvl.rewardXp, `${label}: xp should be positive`).toBeGreaterThan(0);

    for (const b of lvl.bricks) {
      expect(VALID_BRICKS.has(b.type), `${label}: invalid brick type ${b.type}`).toBe(true);
    }

    // No two bricks may occupy the same grid cell.
    const cells = new Set(lvl.bricks.map((b) => `${b.col},${b.row}`));
    expect(cells.size, `${label}: duplicate brick cells`).toBe(lvl.bricks.length);

    if (expectBoss) {
      expect(lvl.bossId && VALID_BOSSES.has(lvl.bossId), `${label}: expected a valid boss`).toBe(true);
    }
  }

  it('generates structurally valid, escalating waves for every procedural mode', () => {
    let checked = 0;
    for (const mode of PROCEDURAL_MODES) {
      let prevCoins = 0;
      for (let wave = 1; wave <= MAX_WAVE; wave++) {
        const lvl = levelManager.getLevel(mode, wave);
        const isBossWave = wave % 5 === 0;
        assertLevelShape(`${mode} wave ${wave}`, lvl, isBossWave);

        // Rewards must scale monotonically with the wave number.
        expect(lvl.rewardCoins, `${mode} wave ${wave}: reward should scale`).toBeGreaterThan(
          prevCoins
        );
        prevCoins = lvl.rewardCoins;
        checked++;
      }
    }
    // 6 procedural modes × 100 waves.
    expect(checked).toBe(PROCEDURAL_MODES.length * MAX_WAVE);
  }, 30000);

  it('validates all 100 story sectors, the world map regions and boss-rush entries', () => {
    const story = levelManager.getStoryLevels();
    expect(story.length).toBe(TOTAL_STORY_SECTORS);
    expect(story.map((l) => l.id)).toEqual(
      Array.from({ length: TOTAL_STORY_SECTORS }, (_, i) => i + 1)
    );
    story.forEach((lvl) => assertLevelShape(`story ${lvl.id}`, lvl, Boolean(lvl.bossId)));

    // Every 5th sector from 20 onward is a boss encounter — 21 bosses across 100 sectors.
    const bossSectors = story.filter((l) => l.bossId);
    expect(bossSectors.length).toBe(21);
    expect(story[19].bossId, 'sector 20 should be the hand-authored finale boss').toBe(
      'apocalypse_core'
    );

    // World map: 10 contiguous regions of 10 sectors covering 1..100 exactly once.
    expect(STORY_REGIONS.length).toBe(10);
    STORY_REGIONS.forEach((region, i) => {
      expect(region.fromSector).toBe(i * 10 + 1);
      expect(region.toSector).toBe((i + 1) * 10);
      expect(VALID_ENVS.has(region.environment), `region ${i}: invalid env`).toBe(true);
    });

    for (let i = 1; i <= 5; i++) {
      const lvl = levelManager.getLevel('boss_rush', i);
      assertLevelShape(`boss_rush ${i}`, lvl, true);
    }
  }, 15000);

  function makeEngine() {
    return new GameEngine({
      onHudUpdate: () => {},
      onVictory: () => {},
      onGameOver: () => {},
      onPauseToggle: () => {},
    });
  }

  /** Immortal tracking bot. For endless-family modes, stops once a wave is cleared. */
  function autoPlay(engine: GameEngine, maxFrames: number, startWave?: number) {
    for (let frame = 0; frame < maxFrames && !engine.finished; frame++) {
      if (startWave !== undefined && engine.currentLevel.id > startWave) break;
      engine.lives = 999;
      if (engine.balls.balls.some((b) => b.stuckToPaddle)) engine.launchBall();
      const live = engine.balls.balls.filter((b) => b.alive && !b.stuckToPaddle);
      let targetX = 0;
      if (live.length > 0) {
        const lowest = live.reduce((a, b) => (b.z > a.z ? b : a));
        targetX = lowest.x;
        const boss = engine.bossManager.boss;
        if (boss?.alive && engine.bricks.getAliveBricks().length === 0 && lowest.vz > 0) {
          const dir = Math.sign(boss.x - lowest.x) || 1;
          targetX = lowest.x - dir * engine.paddle.width * 0.32;
        }
      }
      const limitX = Math.max(0.5, ARENA_HALF_W - engine.paddle.width / 2 - 0.12);
      engine.input.setPointerNormalizedX(Math.max(-1, Math.min(1, targetX / limitX)));
      engine.update(1 / 60);
    }
    return {
      victory: engine.finished && engine.bricks.getAliveBricks().length === 0 && !engine.bossManager.boss?.alive,
      advanced: startWave !== undefined && engine.currentLevel.id > startWave,
      bricksLeft: engine.bricks.getAliveBricks().length,
      bossHpRatio: engine.bossManager.boss
        ? engine.bossManager.boss.hp / Math.max(1, engine.bossManager.boss.maxHp)
        : 0,
    };
  }

  it('plays a representative sample of waves without crashing or soft-locking', async () => {
    // Endless-family modes auto-advance on clear, so progress = wave id increasing.
    // (Waves that are multiples of 5 are boss waves — handled separately below.)
    const sample = [1, 3, 4, 7, 12, 18, 42, 99];
    const bossSample = [5, 25, 75, 100];

    for (const wave of sample) {
      const engine = makeEngine();
      await engine.startGame('endless', wave);
      let res = { advanced: false, bricksLeft: 0 } as ReturnType<typeof autoPlay>;
      for (let attempt = 0; attempt < 3 && !res.advanced; attempt++) {
        if (attempt > 0) await engine.startGame('endless', wave);
        res = autoPlay(engine, 60 * 300, wave);
      }
      // eslint-disable-next-line no-console
      console.log(`endless wave ${wave}: ${res.advanced ? 'CLEARED → next wave' : 'STALLED'}`);
      expect(res.advanced, `endless wave ${wave} never cleared (bricks left: ${res.bricksLeft})`).toBe(
        true
      );
      engine.dispose();
    }

    for (const wave of bossSample) {
      const engine = makeEngine();
      await engine.startGame('endless', wave);
      const res = autoPlay(engine, 60 * 150);
      // eslint-disable-next-line no-console
      console.log(
        `endless boss wave ${wave}: bossHp=${(res.bossHpRatio * 100).toFixed(0)}% (${
          res.advanced ? 'defeated' : 'damaged'
        })`
      );
      expect(res.bossHpRatio, `boss wave ${wave} took no damage — possible soft-lock`).toBeLessThan(1);
      engine.dispose();
    }
  }, 900000);

  it('plays a representative sample of generated story sectors without soft-locking', async () => {
    // Non-boss generated sectors must be fully clearable.
    const storySample = [21, 27, 34, 41, 47, 58, 63, 76, 88, 96, 99];
    for (const sector of storySample) {
      const engine = makeEngine();
      let res = { victory: false, bricksLeft: 0, bossHpRatio: 0 } as ReturnType<typeof autoPlay>;
      for (let attempt = 0; attempt < 3 && !res.victory; attempt++) {
        await engine.startGame('story', sector);
        res = autoPlay(engine, 60 * 360);
      }
      // eslint-disable-next-line no-console
      console.log(`story sector ${sector}: ${res.victory ? 'CLEARED' : 'STALLED'}`);
      expect(res.victory, `story sector ${sector} never cleared (bricks left: ${res.bricksLeft})`).toBe(
        true
      );
      engine.dispose();
    }

    // Generated boss sectors must at least take meaningful damage (no hard soft-lock).
    for (const sector of [25, 50, 75]) {
      const engine = makeEngine();
      await engine.startGame('story', sector);
      const res = autoPlay(engine, 60 * 600);
      // eslint-disable-next-line no-console
      console.log(
        `story boss sector ${sector}: bossHp=${(res.bossHpRatio * 100).toFixed(0)}% (${
          res.victory ? 'defeated' : 'damaged'
        })`
      );
      expect(res.bossHpRatio, `story boss sector ${sector} took no damage`).toBeLessThan(1);
      engine.dispose();
    }
  }, 900000);
});
