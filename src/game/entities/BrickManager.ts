import { BRICK_CONFIGS } from '../../config/bricks';
import {
  BRICK_DEPTH,
  BRICK_HEIGHT,
  BRICK_WIDTH,
  BRICK_Y,
} from '../../config/constants';
import { BrickInstance, BrickTypeId, LevelDefinition } from '../types';
import { gridToWorld } from '../levels/LevelManager';

export interface BrickHitResult {
  destroyed: boolean;
  brick: BrickInstance;
  shieldBroken: boolean;
  reflectedSpecial: boolean;
}

export class BrickManager {
  bricks: BrickInstance[] = [];
  totalInitialBricks = 0;
  private nextId = 1;

  clear(): void {
    this.bricks = [];
    this.totalInitialBricks = 0;
  }

  loadFromLevel(level: LevelDefinition): BrickInstance[] {
    this.clear();
    for (const item of level.bricks) {
      const pos = gridToWorld(item.col, item.row);
      this.createBrick(item.type, pos.x, pos.z, Boolean(item.living));
    }
    this.totalInitialBricks = this.bricks.length;
    return this.bricks;
  }

  createBrick(
    type: BrickTypeId,
    x: number,
    z: number,
    living = false,
    scale = 1.0,
    isSubBrick = false
  ): BrickInstance {
    const cfg = BRICK_CONFIGS[type];
    const shieldHp = type === 'shield' ? 2 : 0;
    const brick: BrickInstance = {
      id: this.nextId++,
      type,
      x,
      y: BRICK_Y,
      z,
      baseX: x,
      baseZ: z,
      width: BRICK_WIDTH * scale,
      height: BRICK_HEIGHT * scale,
      depth: BRICK_DEPTH * scale,
      hp: cfg.hp,
      maxHp: cfg.hp,
      shieldHp,
      maxShieldHp: shieldHp,
      shieldRegenDelay: 0,
      score: cfg.score,
      frozenTimer: 0,
      burnTimer: 0,
      poisonTimer: 0,
      hitFlash: 0,
      visibleAlpha: type === 'invisible' ? 0.15 : 1,
      phaseTimer: Math.random() * 6,
      quantumState: 0,
      livingMode: living ? 'evade' : 'idle',
      age: 0,
      evolved: false,
      isSubBrick,
      alive: true,
    };
    this.bricks.push(brick);
    return brick;
  }

  getById(id: number): BrickInstance | undefined {
    return this.bricks.find((b) => b.id === id && b.alive);
  }

  getAliveBricks(): BrickInstance[] {
    return this.bricks.filter((b) => b.alive);
  }

  damageBrick(id: number, rawDamage: number, bypassShield = false): BrickHitResult | null {
    const brick = this.getById(id);
    if (!brick) return null;

    brick.hitFlash = 1.0;
    if (brick.type === 'invisible') {
      brick.visibleAlpha = 1.0;
    }
    // Any hit pauses a shield's regeneration so sustained attacks always break through.
    if (brick.type === 'shield') {
      brick.shieldRegenDelay = 3.0;
    }

    let effectiveDamage = rawDamage;
    if (brick.frozenTimer > 0) {
      effectiveDamage *= 2.0;
    }

    let shieldBroken = false;
    if (brick.shieldHp > 0 && !bypassShield) {
      brick.shieldHp -= effectiveDamage;
      if (brick.shieldHp <= 0) {
        brick.shieldHp = 0;
        shieldBroken = true;
      }
      return {
        destroyed: false,
        brick,
        shieldBroken,
        reflectedSpecial: brick.type === 'mirror',
      };
    }

    brick.hp -= effectiveDamage;
    if (brick.hp <= 0) {
      brick.hp = 0;
      brick.alive = false;
      return {
        destroyed: true,
        brick,
        shieldBroken,
        reflectedSpecial: brick.type === 'mirror',
      };
    }

    return {
      destroyed: false,
      brick,
      shieldBroken,
      reflectedSpecial: brick.type === 'mirror',
    };
  }

  getNearbyBricks(x: number, z: number, radius: number, excludeId?: number): BrickInstance[] {
    const r2 = radius * radius;
    return this.bricks.filter((b) => {
      if (!b.alive || b.id === excludeId) return false;
      const dx = b.x - x;
      const dz = b.z - z;
      return dx * dx + dz * dz <= r2;
    });
  }

  updatePassiveTimers(
    dt: number,
    ballPositions: Array<{ x: number; z: number }>,
    onDoTDestroyed: (brick: BrickInstance) => void
  ): void {
    // Endgame mercy rule: healing bricks stop regenerating once only a handful of
    // bricks remain. A single ball can't out-damage continuous regeneration on an
    // isolated brick, which could otherwise make a level impossible to finish.
    let aliveCount = 0;
    for (const b of this.bricks) if (b.alive) aliveCount++;
    const regenSuppressed = aliveCount <= 8;

    for (const b of this.bricks) {
      if (!b.alive) continue;
      b.age += dt;
      b.phaseTimer += dt;
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 5);
      if (b.frozenTimer > 0) b.frozenTimer = Math.max(0, b.frozenTimer - dt);

      // Regeneration Brick heals over time (only while it still has support nearby)
      if (
        !regenSuppressed &&
        b.type === 'regeneration' &&
        b.hp < b.maxHp &&
        b.frozenTimer <= 0
      ) {
        b.hp = Math.min(b.maxHp, b.hp + dt * 0.18);
      }

      // Shield Brick only regenerates its barrier after a short lull, and slowly.
      // This keeps it a "chip through it" obstacle instead of an invincible one when
      // a single ball cannot land hits faster than the barrier would otherwise refill.
      if (!regenSuppressed && b.type === 'shield' && b.shieldHp < b.maxShieldHp) {
        if (b.shieldRegenDelay > 0) {
          b.shieldRegenDelay = Math.max(0, b.shieldRegenDelay - dt);
        } else {
          b.shieldHp = Math.min(b.maxShieldHp, b.shieldHp + dt * 0.08);
        }
      }

      // Invisible Brick stealth shimmer + proximity reveal
      if (b.type === 'invisible') {
        let minD2 = 999;
        for (const bp of ballPositions) {
          const d2 = (bp.x - b.x) ** 2 + (bp.z - b.z) ** 2;
          if (d2 < minD2) minD2 = d2;
        }
        const targetAlpha = minD2 < 18 ? 1.0 : 0.12 + 0.18 * (0.5 + 0.5 * Math.sin(b.phaseTimer * 2.2));
        b.visibleAlpha += (targetAlpha - b.visibleAlpha) * Math.min(1, dt * 6);
      }

      // Quantum Brick cycles superposition states (0: standard, 1: armored aura, 2: volatile crystal)
      if (b.type === 'quantum') {
        b.quantumState = Math.floor(b.phaseTimer / 3.5) % 3;
      }

      // Burn & Poison DoT
      if (b.burnTimer > 0) {
        b.burnTimer = Math.max(0, b.burnTimer - dt);
        b.hp -= dt * 0.65;
        if (b.hp <= 0) {
          b.alive = false;
          onDoTDestroyed(b);
          continue;
        }
      }

      if (b.poisonTimer > 0) {
        b.poisonTimer = Math.max(0, b.poisonTimer - dt);
        b.hp -= dt * 0.45;
        if (b.hp <= 0) {
          b.alive = false;
          onDoTDestroyed(b);
        }
      }
    }
  }
}
