import { PADDLE_DEPTH, PADDLE_Z } from '../../config/constants';
import { POWERUP_CONFIGS, POWERUP_LIST } from '../../config/powerups';
import { ActiveBuffs, PowerUpInstance, PowerUpTypeId } from '../types';

export class PowerUpManager {
  drops: PowerUpInstance[] = [];
  buffs: ActiveBuffs = this.createEmptyBuffs();
  /** Stored charges per power-up type, deployable on demand from the HUD. */
  inventory: Partial<Record<PowerUpTypeId, number>> = {};
  /** Remaining re-deploy cooldown (seconds) per power-up type. */
  cooldowns: Partial<Record<PowerUpTypeId, number>> = {};
  static readonly DEPLOY_COOLDOWN = 7;
  private nextId = 1;

  private createEmptyBuffs(): ActiveBuffs {
    return {
      paddleExpandTimer: 0,
      speedBoostTimer: 0,
      slowMotionTimer: 0,
      laserTimer: 0,
      shieldActive: false,
      magnetTimer: 0,
      explosiveBallTimer: 0,
      scoreMultiplierTimer: 0,
      gravityControlTimer: 0,
      ghostBallTimer: 0,
      invincibilityTimer: 0,
      comboDominationTimer: 0,
    };
  }

  clear(): void {
    this.drops = [];
    this.buffs = this.createEmptyBuffs();
    this.inventory = {};
    this.cooldowns = {};
  }

  addToInventory(type: PowerUpTypeId): void {
    this.inventory[type] = (this.inventory[type] ?? 0) + 1;
  }

  tickInventory(dt: number): void {
    for (const key of Object.keys(this.cooldowns) as PowerUpTypeId[]) {
      const remaining = this.cooldowns[key] ?? 0;
      if (remaining > 0) {
        this.cooldowns[key] = Math.max(0, remaining - dt);
      }
    }
  }

  canDeploy(type: PowerUpTypeId): boolean {
    return (this.inventory[type] ?? 0) > 0 && (this.cooldowns[type] ?? 0) <= 0;
  }

  consumeForDeploy(type: PowerUpTypeId): boolean {
    if (!this.canDeploy(type)) return false;
    this.inventory[type] = (this.inventory[type] ?? 0) - 1;
    this.cooldowns[type] = PowerUpManager.DEPLOY_COOLDOWN;
    return true;
  }

  maybeSpawnDrop(x: number, z: number, luckLevel: number, force = false, oneBallMode = false): PowerUpInstance | null {
    const chance = force ? 1.0 : 0.19 + luckLevel * 0.04;
    if (Math.random() > chance) return null;

    const pool = oneBallMode
      ? POWERUP_LIST.filter((p) => p.id !== 'multi_ball')
      : POWERUP_LIST;

    const totalWeight = pool.reduce((sum, p) => sum + p.weight, 0);
    let r = Math.random() * totalWeight;
    let chosen = pool[0];
    for (const item of pool) {
      r -= item.weight;
      if (r <= 0) {
        chosen = item;
        break;
      }
    }

    const drop: PowerUpInstance = {
      id: this.nextId++,
      type: chosen.id,
      x,
      y: 0.55,
      z,
      vz: 5.6,
      color: chosen.color,
      label: chosen.shortLabel,
      alive: true,
    };
    this.drops.push(drop);
    return drop;
  }

  spawnSpecificDrop(type: PowerUpTypeId, x: number, z: number): PowerUpInstance {
    const cfg = POWERUP_CONFIGS[type];
    const drop: PowerUpInstance = {
      id: this.nextId++,
      type,
      x,
      y: 0.55,
      z,
      vz: 5.2,
      color: cfg.color,
      label: cfg.shortLabel,
      alive: true,
    };
    this.drops.push(drop);
    return drop;
  }

  updateDrops(
    dt: number,
    paddleX: number,
    paddleWidth: number,
    magnetActive: boolean,
    onCollect: (type: PowerUpTypeId) => void
  ): void {
    // Update timers
    const b = this.buffs;
    if (b.paddleExpandTimer > 0) b.paddleExpandTimer = Math.max(0, b.paddleExpandTimer - dt);
    if (b.speedBoostTimer > 0) b.speedBoostTimer = Math.max(0, b.speedBoostTimer - dt);
    if (b.slowMotionTimer > 0) b.slowMotionTimer = Math.max(0, b.slowMotionTimer - dt);
    if (b.laserTimer > 0) b.laserTimer = Math.max(0, b.laserTimer - dt);
    if (b.magnetTimer > 0) b.magnetTimer = Math.max(0, b.magnetTimer - dt);
    if (b.explosiveBallTimer > 0) b.explosiveBallTimer = Math.max(0, b.explosiveBallTimer - dt);
    if (b.scoreMultiplierTimer > 0) b.scoreMultiplierTimer = Math.max(0, b.scoreMultiplierTimer - dt);
    if (b.gravityControlTimer > 0) b.gravityControlTimer = Math.max(0, b.gravityControlTimer - dt);
    if (b.ghostBallTimer > 0) b.ghostBallTimer = Math.max(0, b.ghostBallTimer - dt);
    if (b.invincibilityTimer > 0) b.invincibilityTimer = Math.max(0, b.invincibilityTimer - dt);
    if (b.comboDominationTimer > 0) b.comboDominationTimer = Math.max(0, b.comboDominationTimer - dt);

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (!d.alive) {
        this.drops.splice(i, 1);
        continue;
      }

      if (magnetActive) {
        const dx = paddleX - d.x;
        d.x += Math.sign(dx) * Math.min(Math.abs(dx), 8 * dt);
      }

      d.z += d.vz * dt;

      // Paddle pickup check
      if (
        Math.abs(d.z - PADDLE_Z) <= PADDLE_DEPTH / 2 + 0.55 &&
        Math.abs(d.x - paddleX) <= paddleWidth / 2 + 0.5
      ) {
        d.alive = false;
        this.drops.splice(i, 1);
        onCollect(d.type);
        continue;
      }

      if (d.z > PADDLE_Z + 3.2) {
        d.alive = false;
        this.drops.splice(i, 1);
      }
    }
  }
}
