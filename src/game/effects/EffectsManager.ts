import { MAX_PARTICLES_MAP } from '../../config/constants';
import {
  ContactFlash,
  CrystalRipple,
  FacetReflectionSweep,
  GlassShard,
  LightningArc,
  ParticleBurst,
  QualityPreset,
  ShockwaveRing,
} from '../types';

const SHARD_POOL_SIZE = 320;
const FLASH_POOL_SIZE = 32;
const RIPPLE_POOL_SIZE = 32;
const SWEEP_POOL_SIZE = 32;

export class EffectsManager {
  particles: ParticleBurst[] = [];
  shockwaves: ShockwaveRing[] = [];
  lightningArcs: LightningArc[] = [];

  // Fixed-size pre-allocated object pools (zero GC during gameplay)
  shards: GlassShard[] = [];
  contactFlashes: ContactFlash[] = [];
  crystalRipples: CrystalRipple[] = [];
  reflectionSweeps: FacetReflectionSweep[] = [];

  screenShake = 0;
  slowMoTimer = 0;
  paddleFlashTimer = 0;
  private nextId = 1;
  private shardCursor = 0;
  private flashCursor = 0;
  private rippleCursor = 0;
  private sweepCursor = 0;
  private quality: QualityPreset = 'HIGH';
  private shakeEnabled = true;

  constructor() {
    for (let i = 0; i < SHARD_POOL_SIZE; i++) {
      this.shards.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        color: '#ffffff',
        scaleX: 0.2,
        scaleY: 0.2,
        scaleZ: 0.2,
        life: 0,
        maxLife: 1,
      });
    }
    for (let i = 0; i < FLASH_POOL_SIZE; i++) {
      this.contactFlashes.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        color: '#ffffff',
        size: 1,
        life: 0,
        maxLife: 0.14,
      });
    }
    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      this.crystalRipples.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        color: '#ffffff',
        radius: 0.1,
        maxRadius: 1.5,
        life: 0,
        maxLife: 0.34,
      });
    }
    for (let i = 0; i < SWEEP_POOL_SIZE; i++) {
      this.reflectionSweeps.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        width: 1.75,
        depth: 0.95,
        color: '#ffffff',
        life: 0,
        maxLife: 0.28,
      });
    }
  }

  setConfig(quality: QualityPreset, shakeEnabled: boolean): void {
    this.quality = quality;
    this.shakeEnabled = shakeEnabled;
  }

  clear(): void {
    this.particles = [];
    this.shockwaves = [];
    this.lightningArcs = [];
    for (const s of this.shards) s.active = false;
    for (const f of this.contactFlashes) f.active = false;
    for (const r of this.crystalRipples) r.active = false;
    for (const sw of this.reflectionSweeps) sw.active = false;
    this.screenShake = 0;
    this.slowMoTimer = 0;
    this.paddleFlashTimer = 0;
  }

  addShake(amount: number): void {
    if (!this.shakeEnabled) return;
    this.screenShake = Math.min(1.4, this.screenShake + amount);
  }

  triggerSlowMo(duration: number): void {
    this.slowMoTimer = Math.max(this.slowMoTimer, duration);
  }

  /**
   * Triggers realistic crystal ball-collision effects:
   * A) Specular Contact Flash at exact collision point
   * B) Crystal Energy Ripple across the crystal surface
   * C) Facet Reflection Sweep highlight
   * D) Subtle crystal dust particles matching brick colour
   */
  spawnCrystalCollision(
    impactX: number,
    impactZ: number,
    brickX: number,
    brickY: number,
    brickZ: number,
    brickWidth: number,
    brickDepth: number,
    color: string
  ): void {
    // A. Contact Flash
    const flash = this.contactFlashes[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % FLASH_POOL_SIZE;
    flash.active = true;
    flash.x = impactX;
    flash.y = brickY + 0.24;
    flash.z = impactZ;
    flash.color = color;
    flash.size = 1.35;
    flash.life = 0.14;
    flash.maxLife = 0.14;

    // B. Crystal Energy Ripple
    const ripple = this.crystalRipples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % RIPPLE_POOL_SIZE;
    ripple.active = true;
    ripple.x = impactX;
    ripple.y = brickY + 0.14;
    ripple.z = impactZ;
    ripple.color = color;
    ripple.radius = 0.18;
    ripple.maxRadius = Math.max(1.4, brickWidth * 0.95);
    ripple.life = 0.34;
    ripple.maxLife = 0.34;

    // C. Reflection Sweep across impacted brick
    const sweep = this.reflectionSweeps[this.sweepCursor];
    this.sweepCursor = (this.sweepCursor + 1) % SWEEP_POOL_SIZE;
    sweep.active = true;
    sweep.x = brickX;
    sweep.y = brickY + 0.12;
    sweep.z = brickZ;
    sweep.width = brickWidth * 1.08;
    sweep.depth = brickDepth * 0.92;
    sweep.color = color;
    sweep.life = 0.26;
    sweep.maxLife = 0.26;

    // D. Subtle Crystal Dust Micro-Particles
    this.spawnExplosion(impactX, brickY + 0.1, impactZ, color, 7, 4.5, 0.08);
  }

  /**
   * Paddle Collision: short cyan light pulse, contact flash, and subtle energy ripple.
   */
  spawnPaddleCollision(impactX: number, impactZ: number): void {
    this.paddleFlashTimer = 1.0;

    const flash = this.contactFlashes[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % FLASH_POOL_SIZE;
    flash.active = true;
    flash.x = impactX;
    flash.y = 0.65;
    flash.z = impactZ;
    flash.color = '#00e5ff';
    flash.size = 1.45;
    flash.life = 0.15;
    flash.maxLife = 0.15;

    const ripple = this.crystalRipples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % RIPPLE_POOL_SIZE;
    ripple.active = true;
    ripple.x = impactX;
    ripple.y = 0.56;
    ripple.z = impactZ;
    ripple.color = '#00e5ff';
    ripple.radius = 0.2;
    ripple.maxRadius = 1.65;
    ripple.life = 0.3;
    ripple.maxLife = 0.3;
  }

  /**
   * Rock Collision: stone dust particles, mineral flecks, and small stone fragments.
   */
  spawnRockCollision(
    impactX: number,
    impactZ: number,
    rockX: number,
    rockZ: number,
    variant: 1 | 2 | 3
  ): void {
    const mineralColor = variant === 2 ? '#2979ff' : variant === 3 ? '#a833ff' : '#8a95a5';
    this.spawnExplosion(impactX, 0.5, impactZ, '#7c8798', 7, 3.6, 0.085);
    if (variant !== 1) {
      this.spawnExplosion(impactX, 0.52, impactZ, mineralColor, 4, 4.2, 0.075);
    }

    const flash = this.contactFlashes[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % FLASH_POOL_SIZE;
    flash.active = true;
    flash.x = impactX;
    flash.y = 0.62;
    flash.z = impactZ;
    flash.color = mineralColor;
    flash.size = 0.95;
    flash.life = 0.11;
    flash.maxLife = 0.11;

    // 3 small chipped stone fragments
    this.spawnStoneFragments(rockX, rockZ, impactX, impactZ, variant, 3, 0.75);
  }

  /**
   * Rock Destruction: heavier downward irregular stone & mineral fragments + dust cloud.
   */
  spawnRockShatter(
    rockX: number,
    rockZ: number,
    impactX: number,
    impactZ: number,
    variant: 1 | 2 | 3
  ): void {
    const mineralColor = variant === 2 ? '#2979ff' : variant === 3 ? '#a833ff' : '#6c7585';
    this.spawnStoneFragments(rockX, rockZ, impactX, impactZ, variant, 14, 1.15);
    this.spawnExplosion(rockX, 0.45, rockZ, '#646f80', 12, 4.0, 0.1);
    if (variant !== 1) {
      this.spawnExplosion(rockX, 0.5, rockZ, mineralColor, 7, 4.8, 0.085);
    }
  }

  private spawnStoneFragments(
    rockX: number,
    rockZ: number,
    impactX: number,
    impactZ: number,
    variant: 1 | 2 | 3,
    count: number,
    scaleMult: number
  ): void {
    const mineralHex = variant === 2 ? '#1e78ff' : variant === 3 ? '#9d3dff' : '#586272';
    for (let i = 0; i < count; i++) {
      const shard = this.shards[this.shardCursor];
      this.shardCursor = (this.shardCursor + 1) % SHARD_POOL_SIZE;

      const sx = rockX + (Math.random() - 0.5) * 0.9;
      const sz = rockZ + (Math.random() - 0.5) * 0.9;
      let dx = sx - impactX;
      let dz = sz - impactZ;
      const d = Math.hypot(dx, dz) || 0.25;
      dx /= d;
      dz /= d;

      const spd = 2.0 + Math.random() * 3.8;
      shard.active = true;
      shard.x = sx;
      shard.y = 0.48 + Math.random() * 0.22;
      shard.z = sz;
      shard.vx = dx * spd + (Math.random() - 0.5) * 1.4;
      // Heavier downward stone movement
      shard.vy = 0.4 + Math.random() * 1.8;
      shard.vz = dz * spd + 1.8 + Math.random() * 2.2;
      shard.rx = Math.random() * Math.PI * 2;
      shard.ry = Math.random() * Math.PI * 2;
      shard.rz = Math.random() * Math.PI * 2;
      shard.vrx = (Math.random() - 0.5) * 9;
      shard.vry = (Math.random() - 0.5) * 9;
      shard.vrz = (Math.random() - 0.5) * 9;
      shard.color = i % 3 === 0 ? mineralHex : '#3a4250';
      shard.scaleX = (0.18 + Math.random() * 0.22) * scaleMult;
      shard.scaleY = (0.16 + Math.random() * 0.2) * scaleMult;
      shard.scaleZ = (0.18 + Math.random() * 0.22) * scaleMult;
      const maxLife = 0.58 + Math.random() * 0.35;
      shard.life = maxLife;
      shard.maxLife = maxLife;
    }
  }

  /**
   * Object-pooled ultra-realistic glass shatter: 8-16 triangular/polygon crystal fragments
   * bursting outward from exact impact point with rotation, gravity, drag, and smooth fade.
   */
  spawnGlassShatter(
    brickX: number,
    brickY: number,
    brickZ: number,
    impactX: number,
    impactZ: number,
    color: string,
    count = 13
  ): void {
    const actualCount =
      this.quality === 'LOW'
        ? Math.max(8, Math.round(count * 0.7))
        : Math.min(16, Math.max(8, count));

    for (let i = 0; i < actualCount; i++) {
      const shard = this.shards[this.shardCursor];
      this.shardCursor = (this.shardCursor + 1) % SHARD_POOL_SIZE;

      const ox = (Math.random() - 0.5) * 1.25;
      const oz = (Math.random() - 0.5) * 0.65;
      const sx = brickX + ox;
      const sz = brickZ + oz;

      // Outward velocity away from exact ball collision point
      let dx = sx - impactX;
      let dz = sz - impactZ;
      const d = Math.hypot(dx, dz) || 0.2;
      dx /= d;
      dz /= d;

      const spd = 3.2 + Math.random() * 5.8;
      shard.active = true;
      shard.x = sx;
      shard.y = brickY + (Math.random() - 0.3) * 0.25;
      shard.z = sz;
      shard.vx = dx * spd + (Math.random() - 0.5) * 2.2;
      shard.vy = 1.6 + Math.random() * 4.2;
      shard.vz = dz * spd + (Math.random() - 0.5) * 2.2;
      shard.rx = Math.random() * Math.PI * 2;
      shard.ry = Math.random() * Math.PI * 2;
      shard.rz = Math.random() * Math.PI * 2;
      shard.vrx = (Math.random() - 0.5) * 14;
      shard.vry = (Math.random() - 0.5) * 14;
      shard.vrz = (Math.random() - 0.5) * 14;
      shard.color = color;
      shard.scaleX = 0.14 + Math.random() * 0.22;
      shard.scaleY = 0.12 + Math.random() * 0.18;
      shard.scaleZ = 0.14 + Math.random() * 0.22;
      const maxLife = 0.52 + Math.random() * 0.38;
      shard.life = maxLife;
      shard.maxLife = maxLife;
    }

    // Brief crystal sparkle dust alongside shards
    this.spawnExplosion(brickX, brickY + 0.15, brickZ, color, 10, 6.2, 0.09);
  }

  spawnExplosion(
    x: number,
    y: number,
    z: number,
    color: string,
    count = 12,
    speed = 6,
    baseSize = 0.1
  ): void {
    const cap = MAX_PARTICLES_MAP[this.quality];
    const scaledCount =
      this.quality === 'LOW'
        ? Math.ceil(count * 0.4)
        : this.quality === 'MEDIUM'
          ? Math.ceil(count * 0.7)
          : count;

    for (let i = 0; i < scaledCount; i++) {
      if (this.particles.length >= cap) {
        this.particles.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      const vy = 1.2 + Math.random() * 4.5;
      const maxLife = 0.26 + Math.random() * 0.34;
      this.particles.push({
        id: this.nextId++,
        x,
        y,
        z,
        vx: Math.cos(angle) * spd,
        vy,
        vz: Math.sin(angle) * spd,
        color,
        size: baseSize + Math.random() * (baseSize * 0.8),
        life: maxLife,
        maxLife,
      });
    }
  }

  spawnShockwave(x: number, z: number, color: string, maxRadius = 4.2, duration = 0.42): void {
    if (this.shockwaves.length > 24) {
      this.shockwaves.shift();
    }
    this.shockwaves.push({
      id: this.nextId++,
      x,
      y: 0.35,
      z,
      color,
      radius: 0.3,
      maxRadius,
      life: duration,
      maxLife: duration,
    });
  }

  spawnLightning(x1: number, z1: number, x2: number, z2: number, color = '#ffe600'): void {
    if (this.lightningArcs.length > 32) {
      this.lightningArcs.shift();
    }
    this.lightningArcs.push({
      id: this.nextId++,
      x1,
      z1,
      x2,
      z2,
      color,
      life: 0.24,
      maxLife: 0.24,
    });
  }

  update(dt: number): void {
    this.screenShake = Math.max(0, this.screenShake - dt * 3.0);
    if (this.paddleFlashTimer > 0) {
      this.paddleFlashTimer = Math.max(0, this.paddleFlashTimer - dt * 5.8);
    }
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
    }

    // Update object-pooled glass shatter shards (gravity + subtle air drag)
    const drag = Math.pow(0.92, dt * 60);
    for (const s of this.shards) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      s.vx *= drag;
      s.vz *= drag;
      s.vy -= 12.5 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.rx += s.vrx * dt;
      s.ry += s.vry * dt;
      s.rz += s.vrz * dt;
    }

    // Update pooled contact flashes
    for (const f of this.contactFlashes) {
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) f.active = false;
    }

    // Update pooled crystal energy ripples
    for (const r of this.crystalRipples) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      r.radius = 0.18 + (r.maxRadius - 0.18) * prog;
    }

    // Update pooled facet reflection sweeps
    for (const sw of this.reflectionSweeps) {
      if (!sw.active) continue;
      sw.life -= dt;
      if (sw.life <= 0) sw.active = false;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 12 * dt;
      if (p.y < 0.08) {
        p.y = 0.08;
        p.vy *= -0.3;
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const prog = 1 - s.life / s.maxLife;
      s.radius = 0.3 + (s.maxRadius - 0.3) * prog;
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      const a = this.lightningArcs[i];
      a.life -= dt;
      if (a.life <= 0) {
        this.lightningArcs.splice(i, 1);
      }
    }
  }
}
