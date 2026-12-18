import { beforeEach, describe, expect, it } from 'vitest';
import { ARENA_HALF_W } from '../../config/constants';
import { GameEngine } from '../engine/GameEngine';
import { levelManager } from '../levels/LevelManager';
import { saveManager } from '../systems/SaveManager';

/**
 * Headless auto-play winnability verification.
 *
 * A tracking bot steers the paddle toward the lowest ball (the one about to
 * reach the paddle) and launches any stuck ball. To focus purely on the level's
 * geometry & brick mechanics, the bot is granted unlimited lives: running out of
 * lives is a player-skill outcome, whereas the failure we care about is a
 * genuine soft-lock (e.g. an invincible regeneration/shield brick, or a boss that
 * can never be broken through). All 100 story sectors — including all 21 boss
 * arenas — must therefore be fully clearable within a generous time budget.
 */
describe('NEON BREACH — Sector Winnability (headless auto-play)', () => {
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

  function makeEngine() {
    return new GameEngine({
      onHudUpdate: () => {},
      onVictory: () => {},
      onGameOver: () => {},
      onPauseToggle: () => {},
    });
  }

  interface RunResult {
    victory: boolean;
    bricksLeft: number;
    bossAlive: boolean;
    seconds: number;
  }

  /** Drives one full auto-play run (with unlimited lives) and reports the outcome. */
  function autoPlay(engine: GameEngine, maxFrames: number): RunResult {
    let frames = 0;
    for (; frames < maxFrames && !engine.finished; frames++) {
      // Unlimited lives so the run only ends via a real win condition.
      engine.lives = 999;

      if (engine.balls.balls.some((b) => b.stuckToPaddle)) {
        engine.launchBall();
      }
      const live = engine.balls.balls.filter((b) => b.alive && !b.stuckToPaddle);
      let targetX = 0;
      if (live.length > 0) {
        const lowest = live.reduce((a, b) => (b.z > a.z ? b : a));
        targetX = lowest.x;

        // Boss-only arena: once the field is clear, steer the ball's return angle
        // toward the boss so the fight resolves in a fair amount of time instead
        // of relying on lucky stray hits.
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
    const bricksLeft = engine.bricks.getAliveBricks().length;
    const bossAlive = Boolean(engine.bossManager.boss?.alive);
    return {
      victory: engine.finished && bricksLeft === 0 && !bossAlive,
      bricksLeft,
      bossAlive,
      seconds: frames / 60,
    };
  }

  // Every one of the 100 story sectors is simulated exhaustively here so a player
  // can be certain each finite sector is genuinely clearable (never an endless /
  // soft-locked level). The generator is deterministic, so this is a stable gate.
  const STORY_LEVELS = levelManager.getStoryLevels();
  // A sector that still has bricks/boss standing after its budget is soft-locked.
  // Boss arenas legitimately require a long, patient single-ball fight (the final
  // boss can take ~8 minutes of sustained chip damage), so boss budgets are large;
  // ordinary brick sectors clear far faster and use a tighter budget to stay quick.
  const BRICK_FRAMES = 60 * 300; // 5 min simulated for a normal brick sector
  const BOSS_FRAMES = 60 * 900; // 15 min simulated for a boss sector

  it('clears every story sector (1–100) without a soft-lock', async () => {
    const failures: string[] = [];

    for (const level of STORY_LEVELS) {
      const isBoss = Boolean(level.bossId);
      const maxFrames = isBoss ? BOSS_FRAMES : BRICK_FRAMES;
      let result = { victory: false, bricksLeft: 0, bossAlive: false, seconds: 0 };

      // Up to 3 attempts: an unlucky bounce stream can stall a single run even in
      // a fair sector, but a genuinely soft-locked sector can never be cleared.
      for (let attempt = 0; attempt < (isBoss ? 3 : 2) && !result.victory; attempt++) {
        const engine = makeEngine();
        await engine.startGame('story', level.id);
        result = autoPlay(engine, maxFrames);
        engine.dispose();
      }

      // eslint-disable-next-line no-console
      console.log(
        `Sector ${String(level.id).padStart(2, '0')} — ${result.victory ? 'CLEARED' : 'LOCKED '} ` +
          `in ${result.seconds.toFixed(1)}s (bricks left: ${result.bricksLeft}, boss alive: ${result.bossAlive}) ` +
          `— ${level.name}`
      );

      if (!result.victory) {
        failures.push(
          `${level.id} (${level.name}: ${result.bricksLeft} bricks left, boss alive: ${result.bossAlive})`
        );
      }
    }

    expect(failures, `Soft-locked sectors: ${failures.join('; ')}`).toEqual([]);
  }, 2400000);
});
