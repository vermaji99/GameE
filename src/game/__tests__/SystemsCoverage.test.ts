import { beforeEach, describe, expect, it } from 'vitest';
import { BALL_TYPE_LIST } from '../../config/balls';
import { GAME_MODES } from '../../config/modes';
import { PADDLE_TYPE_LIST } from '../../config/paddles';
import { POWERUP_LIST } from '../../config/powerups';
import { GameEngine } from '../engine/GameEngine';
import { saveManager } from '../systems/SaveManager';

describe('BRICK APOCALYPSE — Exhaustive Systems & Edge-Case Verification', () => {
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
    const state = { victory: false, gameOver: false };
    const engine = new GameEngine({
      onHudUpdate: () => {},
      onVictory: () => {
        state.victory = true;
      },
      onGameOver: () => {
        state.gameOver = true;
      },
      onPauseToggle: () => {},
    });
    return { engine, state };
  }

  it('runs all 9 game modes cleanly without errors', async () => {
    const { engine } = makeEngine();
    for (const mode of GAME_MODES) {
      await engine.startGame(mode.id, 1);
      engine.launchBall();
      for (let i = 0; i < 30; i++) {
        engine.update(1 / 60);
      }
      expect(engine.running).toBe(true);
      expect(engine.bricks.bricks.length).toBeGreaterThan(0);
    }
    engine.dispose();
  });

  it('verifies all 12 ball types and 9 paddle types function during live simulation', async () => {
    const { engine } = makeEngine();
    for (const ballCfg of BALL_TYPE_LIST) {
      saveManager.getData().selectedBall = ballCfg.id;
      await engine.startGame('story', 1);
      engine.launchBall();
      for (let i = 0; i < 20; i++) {
        engine.update(1 / 60);
      }
      expect(engine.balls.balls[0].type).toBe(ballCfg.id);
    }

    for (const padCfg of PADDLE_TYPE_LIST) {
      saveManager.getData().selectedPaddle = padCfg.id;
      await engine.startGame('story', 1);
      engine.input.setPointerFromClientX(750, 0, 1000);
      engine.update(0.05);
      expect(engine.paddle.paddleType).toBe(padCfg.id);
      expect(engine.paddle.x).toBeGreaterThan(0);
    }
    engine.dispose();
  });

  it('collects all 13 power-ups via paddle pickup', async () => {
    const { engine } = makeEngine();
    await engine.startGame('story', 1);
    engine.launchBall();

    for (const pu of POWERUP_LIST) {
      engine.powerUps.spawnSpecificDrop(pu.id, engine.paddle.x, 11.5);
      engine.update(0.05);
    }
    expect(engine.scoreManager.powerUpsCollected).toBe(POWERUP_LIST.length);
    expect(engine.balls.balls.length).toBeGreaterThanOrEqual(3); // multi_ball worked
    engine.dispose();
  });

  it('handles pause, resume, restart, and game-over conditions accurately', async () => {
    const { engine, state } = makeEngine();
    await engine.startGame('one_ball', 1);
    engine.launchBall();

    // Pause blocks simulation progression
    engine.paused = true;
    const xPaused = engine.balls.balls[0].x;
    const zPaused = engine.balls.balls[0].z;
    engine.update(0.1);
    expect(engine.balls.balls[0].x).toBe(xPaused);
    expect(engine.balls.balls[0].z).toBe(zPaused);

    // Resume advances simulation
    engine.paused = false;
    engine.update(0.1);
    expect(engine.balls.balls[0].z).not.toBe(zPaused);

    // Force ball out of bounds to trigger Game Over in One Ball mode
    engine.powerUps.buffs.shieldActive = false;
    engine.balls.balls[0].z = 16;
    engine.physics.setBallState(engine.balls.balls[0].id, 0, 16, 0, 15);
    engine.update(0.05);
    expect(state.gameOver).toBe(true);
    expect(engine.finished).toBe(true);
    engine.dispose();
  });
});
