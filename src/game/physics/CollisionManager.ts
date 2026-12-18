import {
  ARENA_HALF_D,
  BALL_MAX_SPEED,
  BALL_MIN_SPEED,
  BALL_MIN_VZ_RATIO,
  PADDLE_DEPTH,
  PADDLE_Z,
} from '../../config/constants';
import { BallInstance } from '../types';

export class CollisionManager {
  normalizeBallVelocity(ball: BallInstance, targetSpeed: number): void {
    const clampedTarget = Math.max(BALL_MIN_SPEED, Math.min(BALL_MAX_SPEED, targetSpeed));
    let vx = ball.vx;
    let vz = ball.vz;
    let mag = Math.hypot(vx, vz);

    if (mag < 0.001) {
      vx = 0.25;
      vz = -1;
      mag = Math.hypot(vx, vz);
    }

    vx /= mag;
    vz /= mag;

    // Prevent horizontal infinite-loop stall
    if (Math.abs(vz) < BALL_MIN_VZ_RATIO) {
      const signZ = vz >= 0 ? 1 : -1;
      vz = signZ * BALL_MIN_VZ_RATIO;
      const rem = Math.sqrt(Math.max(0.01, 1 - vz * vz));
      vx = (vx >= 0 ? 1 : -1) * rem;
    }

    ball.vx = vx * clampedTarget;
    ball.vz = vz * clampedTarget;
    ball.speed = clampedTarget;
  }

  computePaddleBounce(
    ball: BallInstance,
    paddleX: number,
    paddleWidth: number,
    paddleVelocityX: number,
    speedMultiplier = 1.0
  ): void {
    const halfW = Math.max(0.5, paddleWidth / 2);
    const rel = Math.max(-1, Math.min(1, (ball.x - paddleX) / halfW));
    const maxAngle = (64 * Math.PI) / 180;
    const angle = rel * maxAngle;

    const newSpeed = Math.max(
      BALL_MIN_SPEED,
      Math.min(BALL_MAX_SPEED, ball.speed * speedMultiplier)
    );

    let vx = Math.sin(angle) * newSpeed + paddleVelocityX * 0.14;
    let vz = -Math.cos(angle) * newSpeed;

    // Re-normalize to exact newSpeed
    const mag = Math.hypot(vx, vz) || 1;
    vx = (vx / mag) * newSpeed;
    vz = -Math.abs((vz / mag) * newSpeed);

    ball.vx = vx;
    ball.vz = vz;
    ball.speed = newSpeed;
    ball.z = Math.min(ball.z, PADDLE_Z - PADDLE_DEPTH / 2 - ball.radius - 0.04);
    this.normalizeBallVelocity(ball, newSpeed);
  }

  enforceArenaContainment(
    ball: BallInstance,
    boundaryHalfW: number
  ): { bouncedWall: boolean; missedBottom: boolean } {
    let bouncedWall = false;
    let missedBottom = false;

    const minX = -boundaryHalfW + ball.radius + 0.02;
    const maxX = boundaryHalfW - ball.radius - 0.02;
    if (ball.x < minX) {
      ball.x = minX;
      ball.vx = Math.abs(ball.vx);
      bouncedWall = true;
    } else if (ball.x > maxX) {
      ball.x = maxX;
      ball.vx = -Math.abs(ball.vx);
      bouncedWall = true;
    }

    const minZ = -ARENA_HALF_D + ball.radius + 0.02;
    if (ball.z < minZ) {
      ball.z = minZ;
      ball.vz = Math.abs(ball.vz);
      bouncedWall = true;
    }

    if (ball.z > ARENA_HALF_D + 1.4) {
      missedBottom = true;
    }

    return { bouncedWall, missedBottom };
  }
}
