import { BossId, BossState, BrickTypeId } from '../types';

export interface BossDefinition {
  id: BossId;
  name: string;
  subtitle: string;
  hp: number;
  armor: number;
  shieldHp: number;
  maxPhases: number;
  width: number;
  depth: number;
}

export const BOSS_DEFINITIONS: Record<BossId, BossDefinition> = {
  iron_titan: {
    id: 'iron_titan',
    name: 'THE IRON TITAN',
    subtitle: 'Heavy Siege Dreadnought',
    // First boss of the campaign: trimmed HP/armor so the fight ends in reasonable
    // time and a new player is not worn down by a marathon of projectiles.
    hp: 13,
    armor: 5,
    shieldHp: 3,
    maxPhases: 3,
    width: 5.4,
    depth: 2.2,
  },
  void_master: {
    id: 'void_master',
    name: 'THE VOID MASTER',
    subtitle: 'Singularity Architect',
    hp: 44,
    armor: 10,
    shieldHp: 14,
    maxPhases: 3,
    width: 4.8,
    depth: 2.2,
  },
  brick_queen: {
    id: 'brick_queen',
    name: 'THE BRICK QUEEN',
    subtitle: 'Swarm Matriarch',
    hp: 52,
    armor: 14,
    shieldHp: 12,
    maxPhases: 3,
    width: 5.2,
    depth: 2.3,
  },
  the_destroyer: {
    id: 'the_destroyer',
    name: 'THE DESTROYER',
    subtitle: 'World-Shatterer Construct',
    hp: 64,
    armor: 18,
    shieldHp: 14,
    maxPhases: 4,
    width: 5.8,
    depth: 2.4,
  },
  apocalypse_core: {
    id: 'apocalypse_core',
    name: 'THE APOCALYPSE CORE',
    subtitle: 'Final Omega Entity',
    hp: 88,
    armor: 22,
    shieldHp: 18,
    maxPhases: 4,
    width: 6.2,
    depth: 2.6,
  },
};

export interface BossActionCallbacks {
  onFireProjectile: (x: number, z: number, vx: number, vz: number, color: string) => void;
  onSpawnBrick: (type: BrickTypeId, x: number, z: number) => void;
  onCreateHazard: (kind: 'black_hole' | 'gravity_well' | 'poison', x: number, z: number) => void;
  onRealityPulse: () => void;
  onStatusMessage: (msg: string) => void;
  onDefeated: () => void;
}

export class BossManager {
  boss: BossState | null = null;
  private time = 0;

  clear(): void {
    this.boss = null;
    this.time = 0;
  }

  spawnBoss(id: BossId): BossState {
    const def = BOSS_DEFINITIONS[id];
    this.time = 0;
    this.boss = {
      id,
      name: def.name,
      subtitle: def.subtitle,
      hp: def.hp,
      maxHp: def.hp,
      armor: def.armor,
      maxArmor: def.armor,
      shieldHp: def.shieldHp,
      maxShieldHp: def.shieldHp,
      phase: 1,
      maxPhases: def.maxPhases,
      x: 0,
      z: -8.2,
      targetX: 0,
      targetZ: -8.2,
      width: def.width,
      depth: def.depth,
      attackTimer: 2.6,
      specialTimer: 6.5,
      weakPointX: 0,
      weakPointZ: -7.1,
      shieldActive: true,
      telegraphing: false,
      hitFlash: 0,
      shieldRechargeDelay: 0,
      alive: true,
      defeatedSequenceTimer: 0,
    };
    return this.boss;
  }

  damageBoss(rawDamage: number, hitX: number, bypassShield = false): {
    damaged: boolean;
    hitWeakPoint: boolean;
    phaseChanged: boolean;
    defeated: boolean;
  } {
    if (!this.boss || !this.boss.alive) {
      return { damaged: false, hitWeakPoint: false, phaseChanged: false, defeated: false };
    }

    const b = this.boss;
    b.hitFlash = 1.0;
    // Sustained damage delays the Iron Titan's shield recharge so it cannot sit at
    // full shield forever and become unbeatable for a single-ball player.
    b.shieldRechargeDelay = 6.0;

    const hitWeakPoint = Math.abs(hitX - b.weakPointX) < 1.1;
    let dmg = rawDamage * (hitWeakPoint ? 1.85 : 1.0);

    if (b.shieldActive && b.shieldHp > 0 && !bypassShield) {
      b.shieldHp = Math.max(0, b.shieldHp - dmg);
      if (b.shieldHp <= 0) {
        b.shieldActive = false;
      }
      return { damaged: true, hitWeakPoint, phaseChanged: false, defeated: false };
    }

    if (b.armor > 0) {
      const armorDmg = Math.min(b.armor, dmg * 0.8);
      b.armor = Math.max(0, b.armor - armorDmg);
      dmg *= 0.45;
    }

    b.hp = Math.max(0, b.hp - dmg);
    const hpRatio = b.hp / b.maxHp;
    const expectedPhase = Math.min(
      b.maxPhases,
      1 + Math.floor((1 - hpRatio) * b.maxPhases)
    );
    const phaseChanged = expectedPhase > b.phase;
    if (phaseChanged) {
      b.phase = expectedPhase;
      b.shieldHp = Math.round(b.maxShieldHp * 0.65);
      b.shieldActive = b.shieldHp > 0;
    }

    if (b.hp <= 0) {
      b.alive = false;
      b.defeatedSequenceTimer = 1.6;
      return { damaged: true, hitWeakPoint, phaseChanged, defeated: true };
    }

    return { damaged: true, hitWeakPoint, phaseChanged, defeated: false };
  }

  update(dt: number, paddleX: number, callbacks: BossActionCallbacks): void {
    const b = this.boss;
    if (!b) return;

    if (!b.alive) {
      if (b.defeatedSequenceTimer > 0) {
        b.defeatedSequenceTimer -= dt;
        if (b.defeatedSequenceTimer <= 0) {
          callbacks.onDefeated();
        }
      }
      return;
    }

    this.time += dt;
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 5);
    if (b.shieldRechargeDelay > 0) b.shieldRechargeDelay = Math.max(0, b.shieldRechargeDelay - dt);

    // Boss movement pattern
    const speedFactor = 0.9 + b.phase * 0.35;
    const swayAmp = b.id === 'void_master' ? 5.6 : 4.8;
    b.targetX = Math.sin(this.time * speedFactor) * swayAmp;
    b.x += (b.targetX - b.x) * Math.min(1, dt * 4.5);

    // Moving weak point across hull
    b.weakPointX = b.x + Math.sin(this.time * (1.8 + b.phase * 0.4)) * (b.width * 0.36);
    b.weakPointZ = b.z + b.depth * 0.5;

    // Telegraphing before attack
    b.attackTimer -= dt;
    b.telegraphing = b.attackTimer < 0.55;

    if (b.attackTimer <= 0) {
      // The Iron Titan is the campaign's FIRST boss, so it holds fire a little longer and
      // throws slower shots — giving new players room to dodge while still returning the ball.
      const isFirstBoss = b.id === 'iron_titan';
      b.attackTimer = isFirstBoss
        ? Math.max(2.6, 7.8 - b.phase * 0.9)
        : Math.max(1.25, 3.1 - b.phase * 0.42);
      const dx = paddleX - b.x;
      const dz = 11.6 - b.z;
      const mag = Math.hypot(dx, dz) || 1;
      const spd = isFirstBoss ? 4.2 + b.phase * 0.55 : 8.5 + b.phase * 1.4;

      if (b.phase >= 2 && !isFirstBoss) {
        // Fan burst
        for (const offset of [-0.22, 0, 0.22]) {
          const ang = Math.atan2(dx, dz) + offset;
          callbacks.onFireProjectile(
            b.x,
            b.z + b.depth * 0.6,
            Math.sin(ang) * spd,
            Math.cos(ang) * spd,
            b.id === 'void_master' ? '#9d4edd' : '#ff2a6d'
          );
        }
      } else {
        callbacks.onFireProjectile(
          b.x,
          b.z + b.depth * 0.6,
          (dx / mag) * spd,
          (dz / mag) * spd,
          '#ff5400'
        );
      }
    }

    // Signature special ability per boss
    b.specialTimer -= dt;
    if (b.specialTimer <= 0) {
      b.specialTimer = Math.max(4.5, 8.2 - b.phase * 0.8);

      switch (b.id) {
        case 'iron_titan':
          // Only recharges after a lull in damage, so a player who keeps hitting the
          // boss can always break through instead of fighting an endless shield.
          if (b.shieldRechargeDelay <= 0) {
            b.shieldHp = Math.min(b.maxShieldHp, b.shieldHp + 2);
            b.shieldActive = true;
            callbacks.onStatusMessage('IRON TITAN: Armor Shield Recharged!');
          } else {
            callbacks.onStatusMessage('IRON TITAN: Shield Recharge Interrupted!');
          }
          break;

        case 'void_master':
          b.x = (Math.random() - 0.5) * 9;
          callbacks.onCreateHazard('black_hole', (Math.random() - 0.5) * 10, -2 + Math.random() * 4);
          callbacks.onStatusMessage('VOID MASTER: Singularity Rift Opened!');
          break;

        case 'brick_queen': {
          const spawnTypes: BrickTypeId[] = ['shield', 'regeneration', 'explosive', 'normal'];
          for (let i = -1; i <= 1; i++) {
            const t = spawnTypes[Math.floor(Math.random() * spawnTypes.length)];
            callbacks.onSpawnBrick(t, Math.max(-8.5, Math.min(8.5, b.x + i * 2.2)), -4.2);
          }
          callbacks.onStatusMessage('BRICK QUEEN: Swarm Reinforcements Deployed!');
          break;
        }

        case 'the_destroyer':
          callbacks.onRealityPulse();
          callbacks.onFireProjectile(b.x - 2.5, b.z + 1.2, -1.8, 9.5, '#ffbe0b');
          callbacks.onFireProjectile(b.x + 2.5, b.z + 1.2, 1.8, 9.5, '#ffbe0b');
          callbacks.onStatusMessage('THE DESTROYER: Arena Geometry Shifted!');
          break;

        case 'apocalypse_core':
          callbacks.onRealityPulse();
          callbacks.onCreateHazard('black_hole', (Math.random() - 0.5) * 9, -1.5);
          callbacks.onSpawnBrick('quantum', (Math.random() - 0.5) * 12, -4.4);
          callbacks.onStatusMessage('APOCALYPSE CORE: Omega Cataclysm!');
          break;
      }
    }
  }
}
