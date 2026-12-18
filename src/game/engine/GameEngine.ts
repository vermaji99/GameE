import { BALL_CONFIGS } from '../../config/balls';
import {
  ARENA_HALF_W,
  BALL_MAX_SPEED,
  BALL_MIN_SPEED,
  PADDLE_DEPTH,
  PADDLE_Z,
  QUALITY_PRESETS,
} from '../../config/constants';
import { resolveBrickGemColor } from '../../config/crystalPalette';
import { getDifficulty } from '../../config/difficulty';
import { ENVIRONMENT_CONFIGS } from '../../config/environments';
import { GAME_MODES } from '../../config/modes';
import { POWERUP_CONFIGS } from '../../config/powerups';
import { AbilityManager } from '../abilities/AbilityManager';
import { audioManager } from '../audio/AudioManager';
import { BossManager } from '../bosses/BossManager';
import { InputManager } from '../controls/InputManager';
import { EffectsManager } from '../effects/EffectsManager';
import { BallManager } from '../entities/BallManager';
import { BrickManager } from '../entities/BrickManager';
import { PaddleController } from '../entities/PaddleController';
import { levelManager } from '../levels/LevelManager';
import { CollisionManager } from '../physics/CollisionManager';
import { PhysicsManager } from '../physics/PhysicsManager';
import { BrickBehaviorSystem } from '../systems/BrickBehaviorSystem';
import { PerformanceManager } from '../systems/PerformanceManager';
import { PowerUpManager } from '../systems/PowerUpManager';
import { saveManager } from '../systems/SaveManager';
import { ScoreManager } from '../systems/ScoreManager';
import {
  ArenaPillar,
  BallInstance,
  BrickInstance,
  EnvironmentId,
  GameModeId,
  HazardZone,
  HudSnapshot,
  LevelDefinition,
  PowerUpTypeId,
  ProjectileInstance,
  QualityPreset,
  RealityShiftType,
  RockObstacle,
} from '../types';
import { TimeEchoPoint } from '../types_internal';

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onVictory: (summary: RunSummary) => void;
  onGameOver: (summary: RunSummary) => void;
  onPauseToggle: () => void;
  onQualityChange?: (quality: QualityPreset) => void;
}

export interface RunSummary {
  victory: boolean;
  mode: GameModeId;
  levelId: number;
  score: number;
  bestScore: number;
  stars: number;
  coinsEarned: number;
  xpEarned: number;
  bricksDestroyed: number;
  maxCombo: number;
  bossesDefeated: number;
  newAchievements: string[];
}

export class GameEngine {
  readonly physics = new PhysicsManager();
  readonly collisions = new CollisionManager();
  readonly balls = new BallManager();
  readonly bricks = new BrickManager();
  readonly brickBehaviors = new BrickBehaviorSystem();
  readonly paddle = new PaddleController();
  readonly powerUps = new PowerUpManager();
  readonly abilities = new AbilityManager();
  readonly bossManager = new BossManager();
  readonly scoreManager = new ScoreManager();
  readonly effects = new EffectsManager();
  readonly perf = new PerformanceManager();
  readonly input: InputManager;

  pillars: ArenaPillar[] = [];
  rocks: RockObstacle[] = [];
  projectiles: ProjectileInstance[] = [];
  hazards: HazardZone[] = [];
  echoBallPos: TimeEchoPoint | null = null;

  mode: GameModeId = 'story';
  currentLevel: LevelDefinition;
  lives = 3;
  maxLives = 3;
  timeElapsed = 0;
  timeRemaining: number | null = null;
  paused = false;
  running = false;
  finished = false;
  private rewardMultiplier = 1;

  realityShift: RealityShiftType = 'none';
  realityShiftTimer = 0;
  arenaRotationTarget = 0;
  arenaRotationCurrent = 0;

  private statusMessage: string | null = null;
  private statusMessageTimer = 0;
  /** Latest collected power-up, shown as a small icon sign instead of a text banner. */
  private pickupSign: PowerUpTypeId | null = null;
  private pickupSignTimer = 0;
  private survivalAdvanceTimer = 0;
  private nextEntityId = 1;
  private hudEmitAccum = 0;
  private suppressEnergyGain = false;
  private callbacks: EngineCallbacks;
  private initialized = false;
  private initPromise: Promise<void> | null = null;

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
    this.currentLevel = levelManager.getLevel('story', 1);
    this.input = new InputManager({
      onLaunch: () => this.launchBall(),
      onPauseToggle: () => {
        if (this.running && !this.finished) {
          this.callbacks.onPauseToggle();
        }
      },
      onAbilitySlot: (slot) => this.activateAbilitySlot(slot),
    });
  }

  async ensureInitialized(): Promise<void> {
    if (this.initialized) return;
    if (!this.initPromise) {
      this.initPromise = this.physics.init().then(() => {
        this.initialized = true;
      });
    }
    await this.initPromise;
  }

  async startGame(mode: GameModeId, levelId: number): Promise<void> {
    await this.ensureInitialized();
    const save = saveManager.getData();
    const modeCfg = GAME_MODES.find((m) => m.id === mode) ?? GAME_MODES[0];
    const difficulty = getDifficulty(save.settings.difficulty);

    this.mode = mode;
    this.currentLevel = levelManager.getLevel(mode, levelId);
    this.maxLives = Math.max(1, modeCfg.lives + difficulty.lifeBonus);
    this.lives = this.maxLives;
    this.rewardMultiplier = difficulty.rewardMultiplier;
    this.timeElapsed = 0;
    this.timeRemaining = modeCfg.timeLimitSeconds;
    this.paused = false;
    this.running = true;
    this.finished = false;
    this.realityShift = 'none';
    this.realityShiftTimer = mode === 'chaos' ? 10 : 22;
    this.arenaRotationTarget = 0;
    this.arenaRotationCurrent = 0;
    this.survivalAdvanceTimer = 14;
    this.projectiles = [];
    this.hazards = [];
    this.pillars = [];
    this.rocks = [];
    this.echoBallPos = null;

    this.physics.resetWorld();
    this.balls.clear();
    this.bricks.clear();
    this.brickBehaviors.reset();
    this.powerUps.clear();
    this.bossManager.clear();
    this.scoreManager.reset();
    this.effects.clear();
    this.effects.setConfig(save.settings.quality, save.settings.screenShake);

    const startShieldUpgrade = save.upgrades.startingShield;
    this.abilities.reset(startShieldUpgrade * 25);

    this.paddle.reset(
      save.selectedPaddle,
      save.upgrades.paddleSpeed,
      mode === 'precision'
    );
    this.physics.createPaddle(this.paddle.x, this.paddle.width);

    if (save.selectedPaddle === 'shield' || startShieldUpgrade > 0) {
      this.powerUps.buffs.shieldActive = true;
    }

    this.loadLevelEntities(this.currentLevel);
    this.spawnInitialBall();

    audioManager.init();
    audioManager.setVolumes(
      save.settings.soundVolume,
      save.settings.musicVolume,
      save.settings.muted
    );
    audioManager.startMusic();

    this.setStatusMessage(this.currentLevel.name, 2.5);
    if (this.currentLevel.bossId) {
      audioManager.play('boss_appear');
    }
    this.emitHud();
  }

  private loadLevelEntities(level: LevelDefinition): void {
    const loadedBricks = this.bricks.loadFromLevel(level);
    for (const b of loadedBricks) {
      this.physics.createBrick(b.id, b.x, b.y, b.z, b.width, b.height, b.depth);
    }

    if (level.pillars) {
      for (const p of level.pillars) {
        const pillar: ArenaPillar = {
          id: this.nextEntityId++,
          x: p.x,
          z: p.z,
          hp: p.hp,
          maxHp: p.hp,
          radius: 0.72,
          alive: true,
        };
        this.pillars.push(pillar);
        this.physics.createPillar(pillar.id, pillar.x, pillar.z, pillar.radius);
      }
    }

    if (level.rocks) {
      for (const r of level.rocks) {
        const rock: RockObstacle = {
          id: this.nextEntityId++,
          variant: r.variant,
          x: r.x,
          z: r.z,
          radius: 0.85,
          hp: r.hp,
          maxHp: r.hp,
          hitFlash: 0,
          alive: true,
        };
        this.rocks.push(rock);
        this.physics.createRock(rock.id, rock.x, rock.z, rock.radius);
      }
    }

    if (level.bossId) {
      const boss = this.bossManager.spawnBoss(level.bossId);
      this.physics.createBoss(boss.x, boss.z, boss.width, boss.depth);
    }
  }

  private spawnInitialBall(): void {
    const save = saveManager.getData();
    const ball = this.balls.spawnOnPaddle(
      save.selectedBall,
      this.paddle.x,
      0,
      save.upgrades.ballPower
    );
    const cfg = BALL_CONFIGS[ball.type];
    this.physics.createBall(
      ball.id,
      ball.x,
      ball.z,
      0,
      0,
      ball.radius,
      cfg.pierce
    );
  }

  launchBall(): void {
    if (!this.running || this.paused || this.finished) return;
    const launched = this.balls.launchStuckBalls(this.paddle.vx);
    if (launched.length > 0) {
      for (const b of launched) {
        this.collisions.normalizeBallVelocity(b, b.speed);
        this.physics.setBallState(b.id, b.x, b.z, b.vx, b.vz);
      }
      audioManager.play('launch');
    }
  }

  setStatusMessage(msg: string, duration = 2.2): void {
    this.statusMessage = msg;
    this.statusMessageTimer = duration;
  }

  activateAbilitySlot(slot: 1 | 2 | 3 | 4): void {
    if (!this.running || this.paused || this.finished) return;

    // Slot 1: Ultimate Nova / Orbital Barrage
    if (slot === 1) {
      if (!this.abilities.consumeUltimate()) {
        this.setStatusMessage('Energy Meter Not Full!', 1.2);
        return;
      }
      audioManager.play('ultimate');
      this.effects.addShake(0.95);
      this.effects.triggerSlowMo(0.45);
      this.effects.spawnShockwave(0, 0, '#00f5d4', 15, 0.7);
      this.setStatusMessage('ULTIMATE: APOCALYPSE NOVA!', 2.4);

      const alive = [...this.bricks.getAliveBricks()];
      const targets = alive.slice(0, Math.min(alive.length, 10));
      this.suppressEnergyGain = true;
      try {
        for (const t of targets) {
          this.effects.spawnLightning(this.paddle.x, PADDLE_Z, t.x, t.z, '#00f5d4');
          this.applyDamageToBrick(t.id, 4, true, false);
        }
      } finally {
        this.suppressEnergyGain = false;
      }
      if (this.bossManager.boss?.alive) {
        const res = this.bossManager.damageBoss(6, this.bossManager.boss.weakPointX, true);
        if (res.damaged) {
          this.effects.spawnExplosion(
            this.bossManager.boss.x,
            0.8,
            this.bossManager.boss.z,
            '#00f5d4',
            26,
            11
          );
        }
      }
      this.emitHud();
      return;
    }

    // Slot 2: Risk-Reward Overdrive (spend 1 life for huge power surge)
    if (slot === 2) {
      if (this.lives <= 1) {
        this.setStatusMessage('Need >1 Life for Risk Overdrive!', 1.4);
        return;
      }
      this.lives -= 1;
      this.abilities.energy = this.abilities.maxEnergy;
      this.powerUps.buffs.invincibilityTimer = 6.0;
      this.powerUps.buffs.explosiveBallTimer = 8.0;
      this.powerUps.buffs.shieldActive = true;
      audioManager.play('ultimate', 1.2);
      this.effects.spawnShockwave(this.paddle.x, PADDLE_Z, '#ff2a6d', 10, 0.55);
      this.setStatusMessage('RISK OVERDRIVE: -1 LIFE / FULL POWER!', 2.5);
      this.emitHud();
      return;
    }

    // Slot 3: Time Echo (Replay ghost ball along recorded trajectory)
    if (slot === 3) {
      if (this.abilities.energy < 25) {
        this.setStatusMessage('Need 25 Energy for Time Echo!', 1.2);
        return;
      }
      if (this.abilities.triggerTimeEcho()) {
        this.abilities.energy -= 25;
        audioManager.play('teleport');
        this.setStatusMessage('TIME ECHO ACTIVATED!', 1.8);
      }
      this.emitHud();
      return;
    }

    // Slot 4: Magnetic/Shield Pulse
    if (slot === 4) {
      if (this.abilities.energy < 30) {
        this.setStatusMessage('Need 30 Energy for Aegis Pulse!', 1.2);
        return;
      }
      this.abilities.energy -= 30;
      this.powerUps.buffs.shieldActive = true;
      this.powerUps.buffs.magnetTimer = Math.max(this.powerUps.buffs.magnetTimer, 6.0);
      audioManager.play('powerup');
      this.effects.spawnShockwave(this.paddle.x, PADDLE_Z, '#3a86ff', 5.5, 0.4);
      this.setStatusMessage('AEGIS SHIELD + MAGNET PULSE!', 1.8);
      this.emitHud();
    }
  }

  update(rawDt: number): void {
    if (!this.running || this.paused || this.finished) return;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    const save = saveManager.getData();
    const downgraded = this.perf.sample(dt, save.settings.quality);
    if (downgraded) {
      saveManager.updateSettings({ quality: downgraded });
      this.effects.setConfig(downgraded, save.settings.screenShake);
      this.callbacks.onQualityChange?.(downgraded);
      this.setStatusMessage(`Auto-Quality adjusted to ${downgraded}`, 2.0);
    }

    const timeScale =
      this.effects.slowMoTimer > 0
        ? 0.52
        : this.powerUps.buffs.slowMotionTimer > 0 || this.realityShift === 'slow_motion'
          ? 0.68
          : 1.0;
    const simDt = dt * timeScale;

    this.timeElapsed += dt;
    if (this.timeRemaining !== null) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.completeRun(true);
        return;
      }
    }

    if (this.statusMessageTimer > 0) {
      this.statusMessageTimer -= dt;
      if (this.statusMessageTimer <= 0) {
        this.statusMessage = null;
      }
    }

    if (this.pickupSignTimer > 0) {
      this.pickupSignTimer -= dt;
      if (this.pickupSignTimer <= 0) {
        this.pickupSign = null;
      }
    }

    // Reality Shift updates
    this.updateRealityShift(dt);

    // Paddle updates
    this.paddle.setExpandActive(this.powerUps.buffs.paddleExpandTimer > 0);
    if (this.paddle.paddleType === 'split') {
      this.paddle.setSplitActive(this.abilities.energy >= 50);
    }

    const boundaryHalfW = this.physics.getBoundaryHalfWidth();
    this.paddle.update(
      dt,
      this.input.getKeyboardDirection(),
      this.input.getPointerTarget(),
      boundaryHalfW,
      save.settings.controlSensitivity
    );
    this.physics.updatePaddleTransform(this.paddle.x, this.paddle.width);

    // Laser Paddle / Laser Attack PowerUp firing
    const hasLaser =
      this.powerUps.buffs.laserTimer > 0 || this.paddle.paddleType === 'laser';
    if (hasLaser && this.paddle.laserCooldown <= 0) {
      this.paddle.laserCooldown = this.powerUps.buffs.laserTimer > 0 ? 0.34 : 0.78;
      this.spawnPlayerLaser(this.paddle.x - this.paddle.width * 0.36, PADDLE_Z - 0.6);
      this.spawnPlayerLaser(this.paddle.x + this.paddle.width * 0.36, PADDLE_Z - 0.6);
      audioManager.play('laser');
    }

    // Update stuck balls on paddle before physics step
    for (const ball of this.balls.balls) {
      if (ball.stuckToPaddle) {
        ball.x = this.paddle.x + ball.paddleOffsetX;
        ball.z = PADDLE_Z - PADDLE_DEPTH / 2 - ball.radius - 0.08;
        this.physics.setBallState(ball.id, ball.x, ball.z, 0, 0);
      } else {
        this.applyBallForces(ball, simDt);
      }
    }

    // Step Rapier Physics (sub-stepped for ultra reliability)
    const subSteps = 2;
    const subDt = simDt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      const collisionEvents = this.physics.step(subDt);
      for (const ball of this.balls.balls) {
        if (!ball.alive || ball.stuckToPaddle) continue;
        const synced = this.physics.syncBallFromPhysics(ball.id);
        if (synced) {
          ball.x = synced.x;
          ball.z = synced.z;
          ball.vx = synced.vx;
          ball.vz = synced.vz;
        }
      }
      this.handlePhysicsEvents(collisionEvents);
      for (const ball of this.balls.balls) {
        if (!ball.alive || ball.stuckToPaddle) continue;
        const bounds = this.collisions.enforceArenaContainment(ball, boundaryHalfW);
        if (bounds.bouncedWall) {
          audioManager.play('brick_hit', 0.85);
        }
        if (bounds.missedBottom) {
          if (
            this.powerUps.buffs.shieldActive ||
            this.powerUps.buffs.invincibilityTimer > 0
          ) {
            ball.z = PADDLE_Z + 0.5;
            ball.vz = -Math.abs(ball.vz);
            if (this.powerUps.buffs.invincibilityTimer <= 0) {
              this.powerUps.buffs.shieldActive = false;
              this.setStatusMessage('ENERGY SHIELD DEFLECTED BALL!', 1.5);
            }
            audioManager.play('paddle', 1.3);
          } else {
            ball.alive = false;
          }
        }

        if (ball.alive) {
          const speedFactor =
            (this.powerUps.buffs.speedBoostTimer > 0 ? 1.24 : 1.0) *
            (this.realityShift === 'hyper_speed' ? 1.25 : 1.0);
          const targetSpd = BALL_CONFIGS[ball.type].baseSpeed * speedFactor;
          this.collisions.normalizeBallVelocity(ball, targetSpd);
          this.physics.setBallState(ball.id, ball.x, ball.z, ball.vx, ball.vz);
        }
      }
    }

    // Clean up lost balls
    const deadBallIds = this.balls.removeDeadBalls();
    for (const id of deadBallIds) {
      this.physics.removeBall(id);
    }

    if (this.balls.balls.length === 0) {
      this.handleLifeLost();
      if (this.finished) return;
    }

    // Record Time Echo trajectory from primary ball
    const primaryBall = this.balls.balls.find((b) => !b.stuckToPaddle);
    if (primaryBall) {
      this.abilities.recordBallTrajectory(simDt, primaryBall.x, primaryBall.z);
    }
    this.echoBallPos = this.abilities.stepTimeEcho(dt);
    if (this.echoBallPos) {
      const hitBrick = this.bricks
        .getAliveBricks()
        .find(
          (br) =>
            Math.abs(br.x - this.echoBallPos!.x) < br.width * 0.6 &&
            Math.abs(br.z - this.echoBallPos!.z) < br.depth * 0.7
        );
      if (hitBrick) {
        this.applyDamageToBrick(hitBrick.id, 1, true);
      }
    }

    // Update trails
    const trailLen = QUALITY_PRESETS[save.settings.quality].trailLength;
    this.balls.updateTrailsAndTimers(dt, trailLen);

    // Update brick timers & living/evolving behaviors
    const ballPositions = this.balls.balls.map((b) => ({ x: b.x, z: b.z }));
    this.bricks.updatePassiveTimers(simDt, ballPositions, (dotBrick) => {
      this.onBrickDestroyed(dotBrick, save.upgrades.energyGain, save.selectedPaddle === 'quantum');
    });

    const expEnabled =
      save.settings.experimentalMechanics && this.currentLevel.experimentalEnabled;
    this.brickBehaviors.update(
      simDt,
      expEnabled,
      this.bricks.bricks,
      this.balls.balls,
      (movedBrick) => {
        this.physics.moveBrick(movedBrick.id, movedBrick.x, movedBrick.y, movedBrick.z);
      },
      (evolvedBrick) => {
        this.effects.spawnShockwave(evolvedBrick.x, evolvedBrick.z, '#ff9e00', 2.0, 0.35);
      },
      () => {
        this.setStatusMessage('FINAL CHAOS: LAST BRICKS OVERCHARGED!', 2.4);
        this.effects.addShake(0.45);
        audioManager.play('boss_appear', 1.3);
      },
      (lane) => {
        this.setStatusMessage(
          `DESTRUCTION MEMORY: ${lane.toUpperCase()} LANE FORTIFIED!`,
          2.0
        );
      }
    );

    // Survival mode: bricks slowly descend
    if (this.mode === 'survival') {
      this.survivalAdvanceTimer -= dt;
      if (this.survivalAdvanceTimer <= 0) {
        this.survivalAdvanceTimer = 11;
        for (const b of this.bricks.getAliveBricks()) {
          b.z += 0.9;
          b.baseZ += 0.9;
          this.physics.moveBrick(b.id, b.x, b.y, b.z);
          if (b.z >= PADDLE_Z - 1.5) {
            this.lives = 0;
            this.completeRun(false);
            return;
          }
        }
        this.setStatusMessage('SURVIVAL WAVE DESCENDING!', 1.5);
      }
    }

    // Update projectiles, hazards, powerups, boss, score, effects
    this.updateProjectiles(simDt);
    this.updateHazards(simDt);
    this.powerUps.updateDrops(
      dt,
      this.paddle.x,
      this.paddle.width,
      this.powerUps.buffs.magnetTimer > 0 || this.paddle.paddleType === 'magnetic',
      (type) => this.collectPowerUp(type)
    );
    this.powerUps.tickInventory(dt);

    if (this.bossManager.boss) {
      this.physics.moveBoss(this.bossManager.boss.x, this.bossManager.boss.z);
      this.bossManager.update(simDt, this.paddle.x, {
        onFireProjectile: (x, z, vx, vz, color) => {
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            x,
            y: 0.45,
            z,
            vx,
            vz,
            damage: 1,
            color,
            radius: 0.3,
            alive: true,
          });
          audioManager.play('boss_attack');
        },
        onSpawnBrick: (type, x, z) => {
          const spawned = this.bricks.createBrick(type, x, z, true, 0.95);
          this.physics.createBrick(
            spawned.id,
            spawned.x,
            spawned.y,
            spawned.z,
            spawned.width,
            spawned.height,
            spawned.depth
          );
          this.effects.spawnShockwave(x, z, '#76ff03', 1.8, 0.35);
        },
        onCreateHazard: (kind, x, z) => {
          this.hazards.push({
            id: this.nextEntityId++,
            kind,
            x,
            z,
            radius: 3.4,
            timer: 6.5,
            strength: 9.5,
          });
        },
        onRealityPulse: () => {
          this.triggerRandomRealityShift();
        },
        onStatusMessage: (msg) => this.setStatusMessage(msg, 2.2),
        onDefeated: () => {
          this.scoreManager.bossesDefeated += 1;
          this.scoreManager.addFlatPoints(2500);
          this.physics.removeBoss();
          this.bossManager.clear();
          this.checkWaveClear();
        },
      });
    }

    this.scoreManager.update(dt);
    this.effects.update(dt);
    for (const r of this.rocks) {
      if (r.alive && r.hitFlash > 0) {
        r.hitFlash = Math.max(0, r.hitFlash - dt * 5);
      }
    }

    // Check victory condition
    this.checkWaveClear();

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private applyBallForces(ball: BallInstance, dt: number): void {
    // Ghost Ball power-up: phase through shields & indestructible hazards while the buff is live
    ball.ghostMode = ball.type === 'ghost' || this.powerUps.buffs.ghostBallTimer > 0;

    // Laser ball shoots forward photon bolts
    if (ball.type === 'laser' && ball.vz < 0 && ball.laserCooldown <= 0) {
      ball.laserCooldown = 1.2;
      this.spawnPlayerLaser(ball.x, ball.z - 0.5);
    }

    // Gravity ball & Gravity Control buff pull gently toward nearest brick or boss
    if (ball.type === 'gravity' || this.powerUps.buffs.gravityControlTimer > 0) {
      const target = this.bossManager.boss?.alive
        ? { x: this.bossManager.boss.weakPointX, z: this.bossManager.boss.z }
        : this.bricks.getAliveBricks()[0];
      if (target && ball.vz < 0) {
        const dx = target.x - ball.x;
        ball.vx += Math.sign(dx) * 4.2 * dt;
      }
    }

    // Reality shift forces
    if (this.realityShift === 'reverse_gravity') {
      ball.vz -= 4.5 * dt;
    } else if (this.realityShift === 'reduced_gravity') {
      ball.vz += 2.6 * dt;
    }

    // Gravity / Magnetic bricks influence
    for (const b of this.bricks.bricks) {
      if (!b.alive) continue;
      if (b.type === 'gravity' || b.type === 'magnetic' || b.type === 'black_hole') {
        const dx = b.x - ball.x;
        const dz = b.z - ball.z;
        const dist2 = dx * dx + dz * dz;
        if (dist2 < 24 && dist2 > 0.4) {
          const dist = Math.sqrt(dist2);
          const sign =
            b.type === 'magnetic' && Math.sin(b.phaseTimer * 2.5) < 0 ? -1 : 1;
          const force = (b.type === 'black_hole' ? 14 : 6.5) * sign;
          ball.vx += (dx / dist) * force * dt;
          ball.vz += (dz / dist) * force * dt;
        }
      }
    }

    // Active hazard zones (black holes, gravity wells, poison clouds)
    for (const h of this.hazards) {
      const dx = h.x - ball.x;
      const dz = h.z - ball.z;
      const dist2 = dx * dx + dz * dz;
      if (dist2 < h.radius * h.radius && dist2 > 0.2) {
        const dist = Math.sqrt(dist2);
        if (h.kind === 'black_hole' || h.kind === 'gravity_well') {
          ball.vx += (dx / dist) * h.strength * dt;
          ball.vz += (dz / dist) * h.strength * dt;
        } else if (h.kind === 'poison') {
          ball.vx *= 1 - 0.15 * dt;
          ball.vz *= 1 - 0.15 * dt;
        }
      }
    }

    this.physics.setBallVelocity(ball.id, ball.vx, ball.vz);
  }

  private handlePhysicsEvents(
    events: Array<{ ballId: number; otherKind: string; otherId: number }>
  ): void {
    const processedPairs = new Set<string>();
    for (const ev of events) {
      const key = `${ev.ballId}-${ev.otherKind}-${ev.otherId}`;
      if (processedPairs.has(key)) continue;
      processedPairs.add(key);

      const ball = this.balls.balls.find((b) => b.id === ev.ballId && b.alive);
      if (!ball) continue;

      if (ev.otherKind === 'paddle') {
        const isPlasmaPaddle = this.paddle.paddleType === 'plasma';
        const isMagnetActive =
          this.powerUps.buffs.magnetTimer > 0 || this.paddle.paddleType === 'magnetic';

        if (isMagnetActive && this.powerUps.buffs.magnetTimer > 0 && !ball.stuckToPaddle) {
          ball.stuckToPaddle = true;
          ball.paddleOffsetX = Math.max(
            -this.paddle.width * 0.4,
            Math.min(this.paddle.width * 0.4, ball.x - this.paddle.x)
          );
          ball.vx = 0;
          ball.vz = 0;
          this.physics.setBallState(ball.id, ball.x, ball.z, 0, 0);
        } else {
          this.collisions.computePaddleBounce(
            ball,
            this.paddle.x,
            this.paddle.width,
            this.paddle.vx,
            isPlasmaPaddle ? 1.08 : 1.0
          );
          this.physics.setBallState(ball.id, ball.x, ball.z, ball.vx, ball.vz);
        }
        this.scoreManager.onPaddleBounce();
        audioManager.play('paddle');
        this.effects.spawnPaddleCollision(ball.x, PADDLE_Z - 0.35);
      } else if (ev.otherKind === 'brick') {
        this.handleBallBrickCollision(ball, ev.otherId);
      } else if (ev.otherKind === 'pillar') {
        this.handleBallPillarCollision(ev.otherId, ball.damage);
      } else if (ev.otherKind === 'rock') {
        this.handleBallRockCollision(ball, ev.otherId);
      } else if (ev.otherKind === 'boss') {
        this.handleBallBossCollision(ball);
      } else if (
        ev.otherKind === 'wall_left' ||
        ev.otherKind === 'wall_right' ||
        ev.otherKind === 'wall_back'
      ) {
        audioManager.play('brick_hit', 0.8);
      }
    }
  }

  private handleBallBrickCollision(ball: BallInstance, brickId: number): void {
    const brick = this.bricks.getById(brickId);
    if (!brick) return;

    const hits = this.balls.incrementHitCounter(ball.id);
    let dmg = ball.damage;

    if (ball.type === 'meteor') {
      dmg += (ball.speed - BALL_MIN_SPEED) / (BALL_MAX_SPEED - BALL_MIN_SPEED) * 1.6;
    }

    // Quantum ball elemental state
    const activeElement =
      ball.type === 'quantum'
        ? ball.quantumElement
        : ball.type === 'fireball'
          ? 'fire'
          : ball.type === 'ice'
            ? 'ice'
            : ball.type === 'lightning'
              ? 'electric'
              : 'normal';

    if (activeElement === 'fire') {
      brick.burnTimer = 2.6;
    } else if (activeElement === 'ice') {
      brick.frozenTimer = 4.5;
      for (const nb of this.bricks.getNearbyBricks(brick.x, brick.z, 2.5, brick.id)) {
        nb.frozenTimer = 3.5;
      }
    } else if (activeElement === 'electric') {
      const arcs = this.bricks.getNearbyBricks(brick.x, brick.z, 3.6, brick.id).slice(0, 2);
      for (const nb of arcs) {
        this.effects.spawnLightning(brick.x, brick.z, nb.x, nb.z, '#ffe600');
        this.applyDamageToBrick(nb.id, 1, false);
      }
      audioManager.play('electric');
    }

    // Nuclear ball every 3rd hit or explosive buff
    if (
      (ball.type === 'nuclear' && hits % 3 === 0) ||
      ball.explosiveTimer > 0 ||
      this.powerUps.buffs.explosiveBallTimer > 0
    ) {
      this.triggerExplosion(brick.x, brick.z, 3.6, 2.2, '#76ff03');
    }

    // Split ball every 5th hit
    if (ball.type === 'split' && hits % 5 === 0) {
      const mini = this.balls.spawnFreeBall(
        'normal',
        ball.x,
        ball.z,
        -ball.vx + 2.5,
        ball.vz,
        0,
        0.28
      );
      if (mini) {
        this.physics.createBall(mini.id, mini.x, mini.z, mini.vx, mini.vz, mini.radius, false);
      }
    }

    // Teleport brick warps the ball to another open location
    if (brick.type === 'teleport') {
      const targets = this.bricks.getAliveBricks().filter((b) => b.id !== brick.id);
      if (targets.length > 0) {
        const dest = targets[Math.floor(Math.random() * targets.length)];
        ball.x = dest.x;
        ball.z = Math.min(8, dest.z + 1.4);
        this.physics.setBallState(ball.id, ball.x, ball.z, ball.vx, ball.vz);
        this.effects.spawnShockwave(ball.x, ball.z, '#00ffcc', 2.4, 0.35);
        audioManager.play('teleport');
      }
    }

    const impactX = Math.max(
      brick.x - brick.width * 0.5,
      Math.min(brick.x + brick.width * 0.5, ball.x)
    );
    const impactZ = Math.max(
      brick.z - brick.depth * 0.5,
      Math.min(brick.z + brick.depth * 0.5, ball.z)
    );
    this.effects.spawnCrystalCollision(
      impactX,
      impactZ,
      brick.x,
      brick.y,
      brick.z,
      brick.width,
      brick.depth,
      resolveBrickGemColor(brick)
    );

    this.applyDamageToBrick(brickId, dmg, ball.ghostMode, true, impactX, impactZ);
  }

  private applyDamageToBrick(
    brickId: number,
    dmg: number,
    bypassShield: boolean,
    grantEnergy = true,
    impactX?: number,
    impactZ?: number
  ): void {
    const res = this.bricks.damageBrick(brickId, dmg, bypassShield);
    if (!res) return;

    const save = saveManager.getData();
    const isQuantumPaddle = this.paddle.paddleType === 'quantum';

    if (res.reflectedSpecial && !res.destroyed) {
      // Mirror brick emits a rebounding laser spark toward another brick
      const other = this.bricks.getNearbyBricks(res.brick.x, res.brick.z, 4.5, res.brick.id)[0];
      if (other) {
        this.effects.spawnLightning(res.brick.x, res.brick.z, other.x, other.z, '#ffffff');
      }
    }

    if (res.destroyed) {
      this.onBrickDestroyed(
        res.brick,
        save.upgrades.energyGain,
        isQuantumPaddle,
        grantEnergy,
        impactX,
        impactZ
      );
    } else {
      audioManager.play('brick_hit');
      const gemColor = resolveBrickGemColor(res.brick);
      const ix = impactX ?? res.brick.x;
      const iz = impactZ ?? res.brick.z;
      if (res.brick.hp / res.brick.maxHp <= 0.5) {
        // Stage 2 damage: small reflective fracture chips
        this.effects.spawnGlassShatter(res.brick.x, res.brick.y, res.brick.z, ix, iz, gemColor, 4);
      } else {
        this.effects.spawnExplosion(ix, res.brick.y + 0.1, iz, gemColor, 5, 3.8, 0.07);
      }
      if (grantEnergy && !this.suppressEnergyGain) {
        this.abilities.addEnergy(3, save.upgrades.energyGain, isQuantumPaddle);
      }
    }
  }

  private onBrickDestroyed(
    brick: BrickInstance,
    energyUpgrade = 0,
    isQuantumPaddle = false,
    grantEnergy = true,
    impactX?: number,
    impactZ?: number
  ): void {
    this.physics.removeBrick(brick.id);
    this.scoreManager.bricksDestroyed += 1;
    this.brickBehaviors.recordDestructionPosition(brick.x);

    const modeMult =
      this.mode === 'one_ball' ? 2.5 : this.mode === 'chaos' ? 1.5 : 1.0;
    const bonusMult =
      (this.powerUps.buffs.scoreMultiplierTimer > 0 ? 2 : 1) *
      (this.powerUps.buffs.comboDominationTimer > 0 ? 1.5 : 1);

    const { triggeredComboDomination } = this.scoreManager.registerBrickHit(
      brick.score,
      bonusMult,
      modeMult
    );
    if (triggeredComboDomination) {
      this.powerUps.buffs.comboDominationTimer = 6.0;
      if (grantEnergy && !this.suppressEnergyGain) {
        this.abilities.addEnergy(18, energyUpgrade || 0, Boolean(isQuantumPaddle));
      }
      this.setStatusMessage(`COMBO DOMINATION x${this.scoreManager.combo}!`, 1.8);
    }

    const save = saveManager.getData();
    if (grantEnergy && !this.suppressEnergyGain) {
      this.abilities.addEnergy(
        brick.type === 'crystal' ? 16 : 7,
        save.upgrades.energyGain,
        save.selectedPaddle === 'quantum'
      );
    }

    const gemColor = resolveBrickGemColor(brick);
    audioManager.play('brick_destroy');
    this.effects.spawnGlassShatter(
      brick.x,
      brick.y,
      brick.z,
      impactX ?? brick.x,
      impactZ ?? brick.z,
      gemColor,
      13
    );
    if (brick.type === 'explosive' || brick.type === 'jackpot' || brick.maxHp >= 3) {
      this.effects.addShake(0.18);
    }

    // Special brick destruction behaviors (Reaction Chains)
    switch (brick.type) {
      case 'explosive':
        this.triggerExplosion(brick.x, brick.z, 3.8, 2.5, '#ff5722');
        break;

      case 'electric': {
        const neighbors = this.bricks.getNearbyBricks(brick.x, brick.z, 4.2, brick.id).slice(0, 3);
        for (const n of neighbors) {
          this.effects.spawnLightning(brick.x, brick.z, n.x, n.z, '#ffe600');
          this.applyDamageToBrick(n.id, 1.5, false);
        }
        audioManager.play('electric');
        break;
      }

      case 'ice':
        for (const n of this.bricks.getNearbyBricks(brick.x, brick.z, 3.5, brick.id)) {
          n.frozenTimer = 6.0;
        }
        this.effects.spawnShockwave(brick.x, brick.z, '#88f4ff', 3.5, 0.38);
        audioManager.play('ice');
        break;

      case 'split':
        if (!brick.isSubBrick) {
          for (const dir of [-0.75, 0.75]) {
            const sub = this.bricks.createBrick(
              'normal',
              brick.x + dir,
              brick.z + 0.35,
              true,
              0.62,
              true
            );
            this.physics.createBrick(sub.id, sub.x, sub.y, sub.z, sub.width, sub.height, sub.depth);
          }
        }
        break;

      case 'poison':
        this.hazards.push({
          id: this.nextEntityId++,
          kind: 'poison',
          x: brick.x,
          z: brick.z,
          radius: 2.8,
          timer: 5.5,
          strength: 1,
        });
        for (const n of this.bricks.getNearbyBricks(brick.x, brick.z, 2.8, brick.id)) {
          n.poisonTimer = 4.5;
        }
        break;

      case 'jackpot':
        this.scoreManager.addFlatPoints(600);
        if (!this.suppressEnergyGain) {
          this.abilities.addEnergy(20, save.upgrades.energyGain, save.selectedPaddle === 'quantum');
        }
        this.powerUps.maybeSpawnDrop(brick.x, brick.z, save.upgrades.luck, true, this.mode === 'one_ball');
        this.setStatusMessage('JACKPOT VAULT SHATTERED! +600', 1.6);
        break;

      case 'time':
        this.powerUps.buffs.slowMotionTimer = Math.max(this.powerUps.buffs.slowMotionTimer, 5.0);
        this.abilities.triggerTimeEcho();
        this.effects.spawnShockwave(brick.x, brick.z, '#48bfe3', 4.0, 0.45);
        break;

      case 'chaos':
        this.triggerRandomRealityShift();
        this.triggerExplosion(brick.x, brick.z, 3.0, 1.5, '#ff007f');
        break;

      case 'black_hole':
        this.hazards.push({
          id: this.nextEntityId++,
          kind: 'black_hole',
          x: brick.x,
          z: brick.z,
          radius: 4.2,
          timer: 5.0,
          strength: 15,
        });
        this.effects.spawnShockwave(brick.x, brick.z, '#9d00ff', 4.2, 0.5);
        break;

      case 'quantum':
        if (brick.quantumState === 2) {
          this.triggerExplosion(brick.x, brick.z, 3.2, 2.0, '#70e000');
        }
        break;
    }

    if (brick.type !== 'jackpot') {
      this.powerUps.maybeSpawnDrop(
        brick.x,
        brick.z,
        save.upgrades.luck,
        false,
        this.mode === 'one_ball'
      );
    }
  }

  private triggerExplosion(x: number, z: number, radius: number, dmg: number, color: string): void {
    audioManager.play('explosion');
    this.effects.spawnShockwave(x, z, color, radius, 0.42);
    this.effects.spawnExplosion(x, 0.6, z, color, 22, 10);
    this.effects.addShake(0.35);

    const nearby = this.bricks.getNearbyBricks(x, z, radius);
    for (const n of nearby) {
      this.applyDamageToBrick(n.id, dmg, false);
    }
  }

  private handleBallRockCollision(ball: BallInstance, rockId: number): void {
    const rock = this.rocks.find((r) => r.id === rockId && r.alive);
    if (!rock) return;

    rock.hp -= ball.damage;
    rock.hitFlash = 1.0;

    const dx = ball.x - rock.x;
    const dz = ball.z - rock.z;
    const d = Math.hypot(dx, dz) || 1;
    const impactX = rock.x + (dx / d) * rock.radius;
    const impactZ = rock.z + (dz / d) * rock.radius;

    if (rock.hp <= 0) {
      rock.alive = false;
      this.physics.removeRock(rock.id);
      this.scoreManager.addFlatPoints(400);
      audioManager.play('explosion', 0.65);
      this.effects.spawnRockShatter(rock.x, rock.z, impactX, impactZ, rock.variant);
      this.effects.addShake(0.16);
      this.setStatusMessage('MINERAL OBSTACLE SHATTERED! +400', 1.4);
    } else {
      audioManager.play('brick_hit', 0.55);
      this.effects.spawnRockCollision(impactX, impactZ, rock.x, rock.z, rock.variant);
    }
  }

  private handleBallPillarCollision(pillarId: number, damage: number): void {
    const pillar = this.pillars.find((p) => p.id === pillarId && p.alive);
    if (!pillar) return;
    pillar.hp -= damage;
    audioManager.play('brick_hit', 0.7);
    this.effects.spawnExplosion(pillar.x, 0.8, pillar.z, '#a0b8cc', 8, 5);
    if (pillar.hp <= 0) {
      pillar.alive = false;
      this.physics.removePillar(pillar.id);
      this.scoreManager.addFlatPoints(350);
      this.effects.spawnShockwave(pillar.x, pillar.z, '#00e5ff', 3.4, 0.45);
      audioManager.play('explosion');
      this.setStatusMessage('ARENA PILLAR DESTROYED!', 1.5);
    }
  }

  private handleBallBossCollision(ball: BallInstance): void {
    if (!this.bossManager.boss?.alive) return;
    const res = this.bossManager.damageBoss(ball.damage, ball.x, ball.ghostMode);
    if (!res.damaged) return;

    audioManager.play(res.hitWeakPoint ? 'explosion' : 'brick_hit', 0.9);
    this.effects.spawnExplosion(
      ball.x,
      0.7,
      this.bossManager.boss.z + 0.8,
      res.hitWeakPoint ? '#ffd700' : '#ff2a6d',
      res.hitWeakPoint ? 18 : 9,
      8
    );
    this.scoreManager.registerBrickHit(res.hitWeakPoint ? 350 : 160, 1, 1);

    const save = saveManager.getData();
    this.abilities.addEnergy(8, save.upgrades.energyGain, save.selectedPaddle === 'quantum');

    if (res.phaseChanged) {
      this.effects.addShake(0.65);
      this.effects.spawnShockwave(this.bossManager.boss.x, this.bossManager.boss.z, '#ff2a6d', 7, 0.55);
      this.setStatusMessage(`${this.bossManager.boss.name}: PHASE ${this.bossManager.boss.phase}!`, 2.2);
    }

    if (res.defeated) {
      audioManager.play('ultimate');
      this.effects.triggerSlowMo(0.8);
      this.effects.addShake(1.0);
      this.effects.spawnShockwave(this.bossManager.boss.x, this.bossManager.boss.z, '#ffd700', 12, 0.9);
      this.effects.spawnExplosion(this.bossManager.boss.x, 1.0, this.bossManager.boss.z, '#ffd700', 40, 12);
      this.setStatusMessage(`${this.bossManager.boss.name} SHATTERED!`, 2.5);
    }
  }

  private spawnPlayerLaser(x: number, z: number): void {
    this.projectiles.push({
      id: this.nextEntityId++,
      fromPlayer: true,
      x,
      y: 0.45,
      z,
      vx: 0,
      vz: -26,
      damage: 1,
      color: '#ff3b30',
      radius: 0.22,
      alive: true,
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p.alive) {
        this.projectiles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.z += p.vz * dt;

      if (p.z < -14.5 || p.z > 14.5 || Math.abs(p.x) > ARENA_HALF_W + 1) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromPlayer) {
        // Check bricks
        let hit = false;
        for (const b of this.bricks.bricks) {
          if (!b.alive) continue;
          if (
            Math.abs(p.x - b.x) <= b.width / 2 + p.radius &&
            Math.abs(p.z - b.z) <= b.depth / 2 + p.radius
          ) {
            if (b.type === 'mirror') {
              p.vz = Math.abs(p.vz);
              p.fromPlayer = false;
              p.color = '#ffffff';
            } else {
              this.applyDamageToBrick(b.id, p.damage, false);
              p.alive = false;
            }
            hit = true;
            break;
          }
        }
        if (!hit && this.bossManager.boss?.alive) {
          const boss = this.bossManager.boss;
          if (
            Math.abs(p.x - boss.x) <= boss.width / 2 + p.radius &&
            Math.abs(p.z - boss.z) <= boss.depth / 2 + p.radius
          ) {
            this.bossManager.damageBoss(p.damage * 0.7, p.x, false);
            p.alive = false;
          }
        }
      } else {
        // Enemy projectile hitting paddle
        if (
          Math.abs(p.z - PADDLE_Z) <= PADDLE_DEPTH / 2 + p.radius &&
          Math.abs(p.x - this.paddle.x) <= this.paddle.width / 2 + p.radius
        ) {
          if (this.paddle.paddleType === 'reflective') {
            p.fromPlayer = true;
            p.vz = -Math.abs(p.vz) * 1.4;
            p.damage = 2;
            p.color = '#00f5d4';
            audioManager.play('paddle', 1.4);
          } else if (this.powerUps.buffs.invincibilityTimer > 0 || this.powerUps.buffs.shieldActive) {
            this.powerUps.buffs.shieldActive = false;
            p.alive = false;
            audioManager.play('paddle');
          } else {
            p.alive = false;
            this.effects.addShake(0.45);
            this.handleLifeLost(false);
          }
        }
      }
    }
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      this.hazards[i].timer -= dt;
      if (this.hazards[i].timer <= 0) {
        this.hazards.splice(i, 1);
      }
    }
  }

  private updateRealityShift(dt: number): void {
    const save = saveManager.getData();
    if (!save.settings.experimentalMechanics && this.mode !== 'chaos') {
      this.realityShift = 'none';
      return;
    }

    this.realityShiftTimer -= dt;
    if (this.realityShiftTimer <= 0) {
      if (this.realityShift !== 'none') {
        this.realityShift = 'none';
        this.arenaRotationTarget = 0;
        this.physics.setArenaBoundaryHalfWidth(ARENA_HALF_W);
        this.realityShiftTimer = this.mode === 'chaos' ? 8 : 22;
      } else {
        this.triggerRandomRealityShift();
      }
    }

    if (this.realityShift === 'moving_boundaries') {
      const shrink = 9.4 + Math.sin(this.timeElapsed * 1.8) * 1.4;
      this.physics.setArenaBoundaryHalfWidth(shrink);
    }

    this.arenaRotationCurrent += (this.arenaRotationTarget - this.arenaRotationCurrent) * Math.min(1, dt * 3);
  }

  private triggerRandomRealityShift(): void {
    const shifts: RealityShiftType[] = [
      'reverse_gravity',
      'reduced_gravity',
      'hyper_speed',
      'slow_motion',
      'rotating_arena',
      'moving_boundaries',
    ];
    this.realityShift = shifts[Math.floor(Math.random() * shifts.length)];
    this.realityShiftTimer = 9.0;
    this.arenaRotationTarget = this.realityShift === 'rotating_arena' ? (Math.random() > 0.5 ? 0.09 : -0.09) : 0;
    if (this.realityShift !== 'moving_boundaries') {
      this.physics.setArenaBoundaryHalfWidth(ARENA_HALF_W);
    }
    this.setStatusMessage(`REALITY SHIFT: ${this.realityShift.replace('_', ' ').toUpperCase()}!`, 2.2);
  }

  private collectPowerUp(type: PowerUpTypeId): void {
    this.powerUps.addToInventory(type);
    this.applyPowerUp(type);
  }

  /** Spends a stored power-up charge, triggered from the HUD inventory panel. */
  deployPowerUp(type: PowerUpTypeId): boolean {
    if (!this.running || this.finished || this.paused) return false;
    if (!this.powerUps.consumeForDeploy(type)) {
      audioManager.play('brick_hit');
      this.emitHud();
      return false;
    }
    this.applyPowerUp(type);
    this.setStatusMessage(`DEPLOY: ${POWERUP_CONFIGS[type].name.toUpperCase()}`, 1.6);
    this.emitHud();
    return true;
  }

  private applyPowerUp(type: PowerUpTypeId): void {
    this.scoreManager.powerUpsCollected += 1;
    audioManager.play('powerup');
    const cfg = POWERUP_CONFIGS[type];
    // Show only a small icon sign on pickup — no distracting text banner.
    this.pickupSign = type;
    this.pickupSignTimer = 1.6;
    const b = this.powerUps.buffs;
    const save = saveManager.getData();

    switch (type) {
      case 'multi_ball': {
        const ref = this.balls.balls[0];
        if (ref) {
          for (const ang of [-0.45, 0.45]) {
            const spd = ref.speed;
            const vx = Math.sin(ang) * spd;
            const vz = -Math.cos(ang) * spd;
            const spawned = this.balls.spawnFreeBall(
              save.selectedBall,
              ref.x,
              Math.min(9.5, ref.z),
              vx,
              vz,
              save.upgrades.ballPower
            );
            if (spawned) {
              this.physics.createBall(
                spawned.id,
                spawned.x,
                spawned.z,
                spawned.vx,
                spawned.vz,
                spawned.radius,
                BALL_CONFIGS[spawned.type].pierce
              );
            }
          }
        }
        break;
      }
      case 'extra_life':
        if (this.mode !== 'one_ball') {
          this.lives = Math.min(this.maxLives + 2, this.lives + 1);
        }
        break;
      case 'paddle_expand':
        b.paddleExpandTimer = cfg.duration;
        break;
      case 'speed_boost':
        b.speedBoostTimer = cfg.duration;
        break;
      case 'slow_motion':
        b.slowMotionTimer = cfg.duration;
        break;
      case 'laser_attack':
        b.laserTimer = cfg.duration;
        break;
      case 'energy_shield':
        b.shieldActive = true;
        break;
      case 'magnet_mode':
        b.magnetTimer = cfg.duration;
        break;
      case 'explosive_ball':
        b.explosiveBallTimer = cfg.duration;
        break;
      case 'score_multiplier':
        b.scoreMultiplierTimer = cfg.duration;
        break;
      case 'time_rewind':
        this.abilities.triggerTimeEcho();
        this.abilities.addEnergy(25, save.upgrades.energyGain, save.selectedPaddle === 'quantum');
        break;
      case 'gravity_control':
        b.gravityControlTimer = cfg.duration;
        break;
      case 'ghost_ball':
        b.ghostBallTimer = cfg.duration;
        break;
      case 'invincibility':
        b.invincibilityTimer = cfg.duration;
        break;
    }
    this.emitHud();
  }

  private handleLifeLost(respawnBall = true): void {
    this.lives -= 1;
    this.scoreManager.resetCombo();
    this.effects.addShake(0.5);

    if (this.lives <= 0) {
      this.completeRun(false);
      return;
    }

    audioManager.play('defeat', 1.2);
    this.setStatusMessage(`HULL BREACH! ${this.lives} LIVES REMAINING`, 2.0);
    if (respawnBall && this.balls.balls.length === 0) {
      this.spawnInitialBall();
    }
    this.emitHud();
  }

  private checkWaveClear(): void {
    if (this.finished) return;
    const bricksLeft = this.bricks.getAliveBricks().length;
    const bossAlive = Boolean(this.bossManager.boss && (this.bossManager.boss.alive || this.bossManager.boss.defeatedSequenceTimer > 0));
    if (bricksLeft > 0 || bossAlive) return;

    // Endless, Survival, Time Attack, Boss Rush advance to next wave automatically!
    if (
      this.mode === 'endless' ||
      this.mode === 'survival' ||
      this.mode === 'time_attack' ||
      (this.mode === 'boss_rush' && this.currentLevel.id < 5)
    ) {
      const nextWave = this.currentLevel.id + 1;
      if (this.mode === 'time_attack' && this.timeRemaining !== null) {
        this.timeRemaining += 25;
      }
      this.currentLevel = levelManager.getLevel(this.mode, nextWave);
      this.scoreManager.addFlatPoints(800);
      this.loadLevelEntities(this.currentLevel);
      this.setStatusMessage(`WAVE ${nextWave} ENGAGED!`, 2.2);
      audioManager.play('powerup', 1.1);
      this.emitHud();
      return;
    }

    this.completeRun(true);
  }

  private completeRun(victory: boolean): void {
    if (this.finished) return;
    this.finished = true;
    this.running = false;
    audioManager.stopMusic();
    audioManager.play(victory ? 'victory' : 'defeat');

    const stars = victory ? this.scoreManager.computeStars(this.lives, this.maxLives) : 0;
    const coinsEarned = Math.round(
      ((this.scoreManager.score / 85) + (victory ? this.currentLevel.rewardCoins : 15)) *
        this.rewardMultiplier
    );
    const xpEarned = Math.round(
      ((this.scoreManager.bricksDestroyed * 4) + (victory ? this.currentLevel.rewardXp : 25)) *
        this.rewardMultiplier
    );

    const envOrder: EnvironmentId[] = [
      'cyber_city',
      'space_station',
      'volcanic_core',
      'frozen_dimension',
      'quantum_lab',
      'alien_world',
      'dark_matter',
      'cosmic_battlefield',
    ];
    const nextEnv =
      victory && this.mode === 'story'
        ? envOrder[Math.min(envOrder.length - 1, Math.floor(this.currentLevel.id / 2.5))]
        : undefined;

    saveManager.addXpAndCoins(xpEarned, coinsEarned);
    const newAchievements = saveManager.recordRunResult({
      mode: this.mode,
      score: this.scoreManager.score,
      levelId: this.currentLevel.id,
      stars,
      bricksDestroyed: this.scoreManager.bricksDestroyed,
      maxCombo: this.scoreManager.maxCombo,
      powerUpsCollected: this.scoreManager.powerUpsCollected,
      bossesDefeated: this.scoreManager.bossesDefeated,
      playTimeSeconds: this.timeElapsed,
      victory,
      environmentUnlocked: nextEnv,
    });

    const bestScore = saveManager.getData().highScores[this.mode] || this.scoreManager.score;
    const summary: RunSummary = {
      victory,
      mode: this.mode,
      levelId: this.currentLevel.id,
      score: this.scoreManager.score,
      bestScore,
      stars,
      coinsEarned,
      xpEarned,
      bricksDestroyed: this.scoreManager.bricksDestroyed,
      maxCombo: this.scoreManager.maxCombo,
      bossesDefeated: this.scoreManager.bossesDefeated,
      newAchievements,
    };

    this.emitHud();
    if (victory) {
      this.callbacks.onVictory(summary);
    } else {
      this.callbacks.onGameOver(summary);
    }
  }

  getEnvironmentConfig() {
    return ENVIRONMENT_CONFIGS[this.currentLevel.environment];
  }

  getHudSnapshot(): HudSnapshot {
    const save = saveManager.getData();
    const aliveBricks = this.bricks.getAliveBricks().length;
    return {
      score: this.scoreManager.score,
      bestScore: Math.max(this.scoreManager.score, save.highScores[this.mode] || 0),
      lives: Math.max(0, this.lives),
      maxLives: this.maxLives,
      combo: this.scoreManager.combo,
      multiplier: this.scoreManager.multiplier,
      energy: Math.round(this.abilities.energy),
      maxEnergy: this.abilities.maxEnergy,
      levelId: this.currentLevel.id,
      levelName: this.currentLevel.name,
      environment: this.currentLevel.environment,
      mode: this.mode,
      bricksRemaining: aliveBricks,
      bricksTotal: Math.max(1, this.bricks.totalInitialBricks),
      timeElapsed: this.timeElapsed,
      timeRemaining: this.timeRemaining,
      realityShift: this.realityShift,
      realityShiftTimer: this.realityShiftTimer,
      finalChaosActive: this.brickBehaviors.finalChaosTriggered,
      destructionMemoryLevel: this.brickBehaviors.destructionMemoryLevel,
      timeEchoReady: this.abilities.energy >= 25 && this.abilities.echoHistory.length >= 10,
      boss: this.bossManager.boss ? { ...this.bossManager.boss } : null,
      activeBuffs: { ...this.powerUps.buffs },
      fps: this.perf.fps,
      coinsEarned: Math.round(this.scoreManager.score / 85),
      starsEarned: this.scoreManager.computeStars(this.lives, this.maxLives),
      statusMessage: this.statusMessage,
      pickupSign: this.pickupSign,
      paddleX: this.paddle.x,
      paddleWidth: this.paddle.width,
      hasStuckBall: this.balls.balls.some((b) => b.stuckToPaddle),
      ultimateReady: this.abilities.isUltimateReady(),
      splitPaddleActive: this.paddle.splitActive,
      powerUpInventory: (Object.keys(this.powerUps.inventory) as PowerUpTypeId[])
        .filter((t) => (this.powerUps.inventory[t] ?? 0) > 0)
        .map((t) => ({
          type: t,
          count: this.powerUps.inventory[t] ?? 0,
          cooldown: this.powerUps.cooldowns[t] ?? 0,
          cooldownMax: PowerUpManager.DEPLOY_COOLDOWN,
        })),
    };
  }

  emitHud(): void {
    this.callbacks.onHudUpdate(this.getHudSnapshot());
  }

  dispose(): void {
    this.running = false;
    this.input.detach();
    this.physics.dispose();
  }
}
