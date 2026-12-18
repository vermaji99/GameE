import {
  PADDLE_BASE_SPEED,
  PADDLE_BASE_WIDTH,
} from '../../config/constants';
import { PADDLE_CONFIGS } from '../../config/paddles';
import { PaddleTypeId } from '../types';

export class PaddleController {
  x = 0;
  vx = 0;
  width = PADDLE_BASE_WIDTH;
  paddleType: PaddleTypeId = 'standard';
  laserCooldown = 0;
  splitActive = false;
  private speedUpgradeLevel = 0;
  private expandActive = false;
  private precisionMode = false;

  reset(
    paddleType: PaddleTypeId,
    speedUpgradeLevel: number,
    precisionMode: boolean
  ): void {
    this.x = 0;
    this.vx = 0;
    this.paddleType = paddleType;
    this.speedUpgradeLevel = speedUpgradeLevel;
    this.precisionMode = precisionMode;
    this.laserCooldown = 0;
    this.splitActive = false;
    this.expandActive = false;
    this.recomputeWidth();
  }

  setExpandActive(active: boolean): void {
    this.expandActive = active;
    this.recomputeWidth();
  }

  setSplitActive(active: boolean): void {
    this.splitActive = active;
    this.recomputeWidth();
  }

  private recomputeWidth(): void {
    const cfg = PADDLE_CONFIGS[this.paddleType];
    let w = PADDLE_BASE_WIDTH * cfg.widthMultiplier;
    if (this.precisionMode) w *= 0.8;
    if (this.expandActive) w *= 1.42;
    if (this.splitActive) w *= 1.35;
    this.width = Math.max(2.0, Math.min(8.2, w));
  }

  update(
    dt: number,
    keyboardDir: number,
    pointerNormX: number | null,
    boundaryHalfW: number,
    sensitivity = 1.0
  ): void {
    const cfg = PADDLE_CONFIGS[this.paddleType];
    const maxSpeed =
      PADDLE_BASE_SPEED * cfg.speedMultiplier * (1 + this.speedUpgradeLevel * 0.08);
    const limitX = Math.max(0.5, boundaryHalfW - this.width / 2 - 0.12);
    const prevX = this.x;

    if (keyboardDir !== 0) {
      this.x += keyboardDir * maxSpeed * dt;
    } else if (pointerNormX !== null) {
      const targetX = pointerNormX * limitX * sensitivity;
      const diff = targetX - this.x;
      // Framerate-independent easing. The previous `dt * 24` clamp hit 1.0 at any
      // frame-rate below ~42 FPS, making the paddle teleport to the pointer target
      // (twitchy / "snapping back") whenever the game hitched.
      const lerpFactor = 1 - Math.exp(-dt * 16);
      this.x += diff * lerpFactor;
    }

    this.x = Math.max(-limitX, Math.min(limitX, this.x));
    this.vx = dt > 0.0001 ? (this.x - prevX) / dt : 0;

    if (this.laserCooldown > 0) {
      this.laserCooldown = Math.max(0, this.laserCooldown - dt);
    }
  }
}
