import { BALL_CONFIGS } from '../../config/balls';
import {
  BALL_BASE_RADIUS,
  BALL_MAX_SPEED,
  BALL_Y,
  MAX_SIMULTANEOUS_BALLS,
  PADDLE_DEPTH,
  PADDLE_Z,
} from '../../config/constants';
import { BallInstance, BallTypeId } from '../types';

export class BallManager {
  balls: BallInstance[] = [];
  private nextId = 1;
  private hitCounters = new Map<number, number>();

  clear(): void {
    this.balls = [];
    this.hitCounters.clear();
  }

  spawnOnPaddle(type: BallTypeId, paddleX: number, offsetX = 0, powerUpgrade = 0): BallInstance {
    const cfg = BALL_CONFIGS[type];
    const id = this.nextId++;
    const ball: BallInstance = {
      id,
      type,
      x: paddleX + offsetX,
      y: BALL_Y,
      z: PADDLE_Z - PADDLE_DEPTH / 2 - BALL_BASE_RADIUS - 0.08,
      vx: 0,
      vz: 0,
      radius: BALL_BASE_RADIUS,
      speed: cfg.baseSpeed,
      damage: cfg.damage * (1 + powerUpgrade * 0.15),
      stuckToPaddle: true,
      paddleOffsetX: offsetX,
      explosiveTimer: 0,
      quantumTimer: 0,
      quantumElement: 'fire',
      laserCooldown: 0.7,
      ghostMode: type === 'ghost',
      trail: [],
      alive: true,
    };
    this.balls.push(ball);
    return ball;
  }

  spawnFreeBall(
    type: BallTypeId,
    x: number,
    z: number,
    vx: number,
    vz: number,
    powerUpgrade = 0,
    radius = BALL_BASE_RADIUS
  ): BallInstance | null {
    if (this.balls.length >= MAX_SIMULTANEOUS_BALLS) return null;
    const cfg = BALL_CONFIGS[type];
    const id = this.nextId++;
    const mag = Math.hypot(vx, vz) || 1;
    const speed = Math.min(BALL_MAX_SPEED, Math.max(cfg.baseSpeed, mag));
    const ball: BallInstance = {
      id,
      type,
      x,
      y: BALL_Y,
      z,
      vx: (vx / mag) * speed,
      vz: (vz / mag) * speed,
      radius,
      speed,
      damage: cfg.damage * (1 + powerUpgrade * 0.15),
      stuckToPaddle: false,
      paddleOffsetX: 0,
      explosiveTimer: 0,
      quantumTimer: 0,
      quantumElement: 'fire',
      laserCooldown: 0.8,
      ghostMode: type === 'ghost',
      trail: [],
      alive: true,
    };
    this.balls.push(ball);
    return ball;
  }

  launchStuckBalls(paddleVelocityX = 0): BallInstance[] {
    const launched: BallInstance[] = [];
    for (const ball of this.balls) {
      if (!ball.stuckToPaddle) continue;
      ball.stuckToPaddle = false;
      const angle = Math.max(-0.55, Math.min(0.55, paddleVelocityX * 0.025 + (Math.random() - 0.5) * 0.24));
      ball.vx = Math.sin(angle) * ball.speed;
      ball.vz = -Math.cos(angle) * ball.speed;
      launched.push(ball);
    }
    return launched;
  }

  incrementHitCounter(ballId: number): number {
    const next = (this.hitCounters.get(ballId) || 0) + 1;
    this.hitCounters.set(ballId, next);
    return next;
  }

  updateTrailsAndTimers(dt: number, trailLimit: number): void {
    const elements: Array<'fire' | 'ice' | 'electric' | 'plasma'> = [
      'fire',
      'ice',
      'electric',
      'plasma',
    ];
    for (const b of this.balls) {
      if (!b.alive) continue;
      if (b.explosiveTimer > 0) b.explosiveTimer = Math.max(0, b.explosiveTimer - dt);
      if (b.laserCooldown > 0) b.laserCooldown = Math.max(0, b.laserCooldown - dt);

      if (b.type === 'quantum') {
        b.quantumTimer += dt;
        if (b.quantumTimer >= 4.0) {
          b.quantumTimer = 0;
          const idx = (elements.indexOf(b.quantumElement) + 1) % elements.length;
          b.quantumElement = elements[idx];
        }
      }

      b.trail.push({ x: b.x, y: b.y, z: b.z });
      if (b.trail.length > trailLimit) {
        b.trail.shift();
      }
    }
  }

  removeDeadBalls(): number[] {
    const removed: number[] = [];
    for (let i = this.balls.length - 1; i >= 0; i--) {
      if (!this.balls[i].alive) {
        removed.push(this.balls[i].id);
        this.hitCounters.delete(this.balls[i].id);
        this.balls.splice(i, 1);
      }
    }
    return removed;
  }
}
