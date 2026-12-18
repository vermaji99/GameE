import { ARENA_HALF_W } from '../../config/constants';
import { BallInstance, BrickInstance } from '../types';

export class BrickBehaviorSystem {
  // Tracks player ball-lane destruction distribution (left, center, right)
  laneHits = { left: 0, center: 0, right: 0 };
  destructionMemoryLevel = 0;
  private memoryAdaptCooldown = 0;
  private evolutionTimer = 0;
  finalChaosTriggered = false;

  reset(): void {
    this.laneHits = { left: 0, center: 0, right: 0 };
    this.destructionMemoryLevel = 0;
    this.memoryAdaptCooldown = 0;
    this.evolutionTimer = 0;
    this.finalChaosTriggered = false;
  }

  recordDestructionPosition(x: number): void {
    if (x < -3.5) this.laneHits.left += 1;
    else if (x > 3.5) this.laneHits.right += 1;
    else this.laneHits.center += 1;
  }

  update(
    dt: number,
    enabled: boolean,
    bricks: BrickInstance[],
    balls: BallInstance[],
    onMoveBrick: (brick: BrickInstance) => void,
    onEvolveBrick: (brick: BrickInstance) => void,
    onFinalChaos: () => void,
    onMemoryAdapt: (dominantLane: 'left' | 'center' | 'right') => void
  ): void {
    if (!enabled) return;

    const alive = bricks.filter((b) => b.alive);
    if (alive.length === 0) return;

    // J. FINAL CHAOS: When <= 3 bricks remain (and not initial tiny wave)
    if (!this.finalChaosTriggered && alive.length <= 3 && bricks.length >= 8) {
      this.finalChaosTriggered = true;
      for (const b of alive) {
        b.livingMode = 'evade';
      }
      onFinalChaos();
    }

    // A. LIVING BRICKS: Move, evade incoming balls, guard neighbors, or combine
    for (const b of alive) {
      if (b.livingMode === 'idle' || b.frozenTimer > 0) continue;

      let targetX = b.baseX + Math.sin(b.phaseTimer * 1.4) * 1.1;
      let targetZ = b.baseZ;

      // Evade nearest approaching ball
      let closestDist2 = 999;
      let evadeDirX = 0;
      for (const ball of balls) {
        if (!ball.alive || ball.stuckToPaddle) continue;
        const dx = b.x - ball.x;
        const dz = b.z - ball.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < 14 && d2 < closestDist2) {
          closestDist2 = d2;
          evadeDirX = dx >= 0 ? 1 : -1;
        }
      }

      if (closestDist2 < 14) {
        targetX = b.x + evadeDirX * 2.2;
      }

      const maxBound = ARENA_HALF_W - b.width / 2 - 0.4;
      targetX = Math.max(-maxBound, Math.min(maxBound, targetX));
      targetZ = Math.max(-11.8, Math.min(3.2, targetZ));

      const speed = this.finalChaosTriggered ? 3.8 : 2.2;
      const dx = targetX - b.x;
      const dz = targetZ - b.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.04) {
        const step = Math.min(dist, speed * dt);
        b.x += (dx / dist) * step;
        b.z += (dz / dist) * step;
        onMoveBrick(b);
      }
    }

    // F. BRICK EVOLUTION: Surviving normal bricks evolve after 26s
    this.evolutionTimer += dt;
    if (this.evolutionTimer >= 12) {
      this.evolutionTimer = 0;
      const candidate = alive.find((b) => !b.evolved && b.type === 'normal' && b.age > 20);
      if (candidate) {
        candidate.evolved = true;
        candidate.type = 'armored';
        candidate.maxHp = 3;
        candidate.hp = 3;
        candidate.score = 320;
        onEvolveBrick(candidate);
      }
    }

    // B. DESTRUCTION MEMORY: Detect repetitive lane targeting and fortify
    if (this.memoryAdaptCooldown > 0) {
      this.memoryAdaptCooldown -= dt;
    } else {
      const total = this.laneHits.left + this.laneHits.center + this.laneHits.right;
      if (total >= 12) {
        let dominant: 'left' | 'center' | 'right' = 'center';
        if (this.laneHits.left >= this.laneHits.center && this.laneHits.left >= this.laneHits.right) {
          dominant = 'left';
        } else if (this.laneHits.right >= this.laneHits.center && this.laneHits.right >= this.laneHits.left) {
          dominant = 'right';
        }
        const domVal = this.laneHits[dominant];
        if (domVal / total > 0.56) {
          this.destructionMemoryLevel += 1;
          this.memoryAdaptCooldown = 18;
          this.laneHits = { left: 0, center: 0, right: 0 };
          // Reinforce bricks in that lane with shield or evasion
          for (const b of alive) {
            const inLane =
              (dominant === 'left' && b.x < -3.5) ||
              (dominant === 'right' && b.x > 3.5) ||
              (dominant === 'center' && Math.abs(b.x) <= 3.5);
            if (inLane && b.shieldHp === 0) {
              b.shieldHp = 1;
              b.maxShieldHp = 1;
              break;
            }
          }
          onMemoryAdapt(dominant);
        }
      }
    }
  }
}
