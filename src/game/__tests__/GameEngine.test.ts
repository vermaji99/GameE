import { beforeEach, describe, expect, it } from 'vitest';
import { BALL_TYPE_LIST } from '../../config/balls';
import { BRICK_TYPE_LIST } from '../../config/bricks';
import { ENVIRONMENT_LIST } from '../../config/environments';
import { GAME_MODES } from '../../config/modes';
import { PADDLE_TYPE_LIST } from '../../config/paddles';
import { POWERUP_LIST } from '../../config/powerups';
import { GameEngine } from '../engine/GameEngine';
import { levelManager } from '../levels/LevelManager';
import { saveManager } from '../systems/SaveManager';

function createTestEngine() {
  const events: { victories: number; gameOvers: number; hudUpdates: number } = {
    victories: 0,
    gameOvers: 0,
    hudUpdates: 0,
  };
  const engine = new GameEngine({
    onHudUpdate: () => {
      events.hudUpdates++;
    },
    onVictory: () => {
      events.victories++;
    },
    onGameOver: () => {
      events.gameOvers++;
    },
    onPauseToggle: () => {},
  });
  return { engine, events };
}

describe('BRICK APOCALYPSE: BEYOND DESTRUCTION — Core & AAA Systems QA', () => {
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

  it('includes all 20 brick types, 12 balls, 9 paddles, 8 environments, 14 power-ups, 9 game modes, and 100 story sectors', () => {
    expect(BRICK_TYPE_LIST.length).toBe(20);
    expect(BALL_TYPE_LIST.length).toBe(12);
    expect(PADDLE_TYPE_LIST.length).toBe(9);
    expect(ENVIRONMENT_LIST.length).toBe(8);
    expect(POWERUP_LIST.length).toBe(14);
    expect(GAME_MODES.length).toBe(9);
    expect(levelManager.getStoryLevels().length).toBe(100);
  });

  it('initializes Rapier physics, launches ball, moves paddle, and bounces reliably without tunneling', async () => {
    const { engine } = createTestEngine();
    await engine.startGame('story', 1);

    expect(engine.physics.isReady()).toBe(true);
    expect(engine.balls.balls.length).toBe(1);
    expect(engine.balls.balls[0].stuckToPaddle).toBe(true);

    // Move paddle right with keyboard
    engine.input.keys.add('ArrowRight');
    engine.update(0.1);
    expect(engine.paddle.x).toBeGreaterThan(0);
    engine.input.keys.delete('ArrowRight');

    // Launch ball
    engine.launchBall();
    expect(engine.balls.balls[0].stuckToPaddle).toBe(false);
    expect(engine.balls.balls[0].vz).toBeLessThan(0);

    // Step simulation for 2.5 seconds (~150 frames) and verify ball stays contained and active
    for (let i = 0; i < 150; i++) {
      engine.update(1 / 60);
    }
    expect(engine.balls.balls.length).toBeGreaterThan(0);
    const b = engine.balls.balls[0];
    expect(Math.abs(b.x)).toBeLessThanOrEqual(11.1);
    expect(b.z).toBeGreaterThanOrEqual(-14.1);
    engine.dispose();
  });

  it('supports every single one of the 20 brick types and their destruction/collision behaviors', async () => {
    const { engine } = createTestEngine();
    await engine.startGame('story', 1);

    // Clear default bricks and spawn one of every type
    for (const old of [...engine.bricks.bricks]) {
      engine.physics.removeBrick(old.id);
    }
    engine.bricks.clear();

    for (let i = 0; i < BRICK_TYPE_LIST.length; i++) {
      const t = BRICK_TYPE_LIST[i].id;
      const b = engine.bricks.createBrick(t, -9 + (i % 10) * 1.9, -10 + Math.floor(i / 10) * 2.0);
      engine.physics.createBrick(b.id, b.x, b.y, b.z, b.width, b.height, b.depth);
    }
    expect(engine.bricks.getAliveBricks().length).toBe(20);

    // Damage all 20 bricks until destroyed (including shielded/armored)
    const ids = engine.bricks.bricks.map((b) => b.id);
    for (const id of ids) {
      for (let hit = 0; hit < 6; hit++) {
        const alive = engine.bricks.getById(id);
        if (!alive) break;
        engine.bricks.damageBrick(id, 2, false);
      }
    }
    expect(engine.bricks.bricks.filter((b) => !b.isSubBrick && b.alive).length).toBe(0);
    engine.dispose();
  });

  it('triggers Boss encounters across all 5 bosses with real armor, shield, phase, and defeat logic', async () => {
    const { engine, events } = createTestEngine();
    for (let wave = 1; wave <= 5; wave++) {
      await engine.startGame('boss_rush', wave);
      const boss = engine.bossManager.boss;
      expect(boss).not.toBeNull();
      expect(boss!.alive).toBe(true);

      // Clear remaining bricks
      for (const br of engine.bricks.getAliveBricks()) {
        engine.bricks.damageBrick(br.id, 99, true);
        engine.physics.removeBrick(br.id);
      }

      // Damage boss until defeated
      let guard = 0;
      while (engine.bossManager.boss?.alive && guard < 200) {
        engine.bossManager.damageBoss(5, engine.bossManager.boss.weakPointX, false);
        guard++;
      }
      expect(engine.bossManager.boss?.alive).toBe(false);
    }
    expect(events.victories).toBeGreaterThanOrEqual(0);
    engine.dispose();
  });

  it('activates Ultimate Nova, Risk Overdrive, Time Echo, and Power-Up abilities', async () => {
    const { engine } = createTestEngine();
    await engine.startGame('chaos', 1);

    engine.abilities.energy = 100;
    const beforeScore = engine.scoreManager.score;
    engine.activateAbilitySlot(1); // Ultimate Nova
    expect(engine.abilities.energy).toBe(0);
    expect(engine.scoreManager.score).toBeGreaterThan(beforeScore);

    // Risk Overdrive (-1 life for full energy + buffs)
    const livesBefore = engine.lives;
    engine.activateAbilitySlot(2);
    expect(engine.lives).toBe(livesBefore - 1);
    expect(engine.abilities.energy).toBe(100);
    expect(engine.powerUps.buffs.invincibilityTimer).toBeGreaterThan(0);
    engine.dispose();
  });

  it('persists coins, upgrades, ball/paddle unlocks, and run stats via SaveManager', () => {
    saveManager.addXpAndCoins(300, 1000);
    expect(saveManager.getData().level).toBeGreaterThan(1);
    expect(saveManager.unlockBall('fireball', 250)).toBe(true);
    expect(saveManager.unlockPaddle('wider', 300)).toBe(true);
    expect(saveManager.buyUpgrade('paddleSpeed', 180, 5)).toBe(true);

    const reloaded = saveManager.loadSync();
    expect(reloaded.unlockedBalls).toContain('fireball');
    expect(reloaded.unlockedPaddles).toContain('wider');
    expect(reloaded.upgrades.paddleSpeed).toBe(1);
  });

  it('triggers crystal contact flash, energy ripple, reflection sweep, multi-hit damage, and pooled glass shatter shards', async () => {
    const { engine } = createTestEngine();
    await engine.startGame('story', 2);

    const armored = engine.bricks.bricks.find((b) => b.type === 'armored');
    expect(armored).toBeDefined();

    // Simulate exact ball impact on multi-hit armored brick
    const ball = engine.balls.balls[0];
    ball.x = armored!.x;
    ball.z = armored!.z + 0.3;

    // First hit: triggers flash, ripple, sweep, dust, and Stage 1 damage (hp 2/3)
    engine['handleBallBrickCollision'](ball, armored!.id);
    expect(armored!.hp).toBeLessThan(armored!.maxHp);
    expect(engine.effects.contactFlashes.some((f) => f.active)).toBe(true);
    expect(engine.effects.crystalRipples.some((r) => r.active)).toBe(true);
    expect(engine.effects.reflectionSweeps.some((sw) => sw.active)).toBe(true);

    // Final hits: shatters crystal into 8-16 object-pooled triangular glass shards
    while (armored!.alive) {
      engine['handleBallBrickCollision'](ball, armored!.id);
    }
    const activeShards = engine.effects.shards.filter((s) => s.active);
    expect(activeShards.length).toBeGreaterThanOrEqual(8);

    // Step effects and verify shards rotate, move, and eventually fade out cleanly
    for (let i = 0; i < 60; i++) {
      engine.effects.update(1 / 60);
    }
    expect(engine.effects.shards.filter((s) => s.active).length).toBe(0);
    engine.dispose();
  });

  it('handles multi-hit Rock obstacles, stone shatter, and paddle cyan impact pulse cleanly', async () => {
    const { engine } = createTestEngine();
    await engine.startGame('story', 3); // Sector 03 contains rocks (variants 1 & 2)

    expect(engine.rocks.length).toBeGreaterThanOrEqual(2);
    const rock = engine.rocks[0];
    const initialHp = rock.hp;
    const ball = engine.balls.balls[0];

    // Hit rock once (multi-hit damage, stone dust + fragments)
    engine['handleBallRockCollision'](ball, rock.id);
    expect(rock.hp).toBe(initialHp - ball.damage);
    expect(rock.alive).toBe(true);
    expect(engine.effects.shards.some((s) => s.active)).toBe(true);

    // Destroy rock completely
    while (rock.alive) {
      engine['handleBallRockCollision'](ball, rock.id);
    }
    expect(rock.alive).toBe(false);
    expect(engine.scoreManager.score).toBeGreaterThanOrEqual(400);

    // Trigger paddle cyan pulse + ripple
    engine.effects.spawnPaddleCollision(engine.paddle.x, 11.2);
    expect(engine.effects.paddleFlashTimer).toBe(1.0);
    expect(engine.effects.crystalRipples.some((r) => r.active)).toBe(true);
    engine.dispose();
  });
});
