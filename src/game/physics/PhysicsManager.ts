import RAPIER from '@dimforge/rapier3d-compat';
import {
  ARENA_DEPTH,
  ARENA_HALF_D,
  ARENA_HALF_W,
  ARENA_WIDTH,
  BALL_Y,
  PADDLE_DEPTH,
  PADDLE_HEIGHT,
  PADDLE_Y,
  PADDLE_Z,
} from '../../config/constants';

export type ColliderEntityType =
  | 'wall_left'
  | 'wall_right'
  | 'wall_back'
  | 'paddle'
  | 'brick'
  | 'pillar'
  | 'rock'
  | 'boss';

export interface ColliderMeta {
  kind: ColliderEntityType;
  entityId: number;
}

export interface CollisionEventRecord {
  ballId: number;
  otherKind: ColliderEntityType;
  otherId: number;
}

// Group bitmasks (membership << 16 | filter)
const GRP_WALL_PADDLE = (0x0001 << 16) | 0x000f;
const GRP_SOLID_TARGET = (0x0002 << 16) | 0x0005; // collides with wall/paddle(1) + normal ball(4)
const GRP_NORMAL_BALL = (0x0004 << 16) | 0x0003; // collides with wall/paddle(1) + bricks/boss(2)
const GRP_PIERCE_SOLID = (0x0008 << 16) | 0x0001; // collides only with wall/paddle(1)
const GRP_PIERCE_SENSOR = (0x0008 << 16) | 0x0002; // detects bricks/boss(2) as sensor

export class PhysicsManager {
  private rapierReady = false;
  private world: RAPIER.World | null = null;
  private eventQueue: RAPIER.EventQueue | null = null;

  private colliderMeta = new Map<number, ColliderMeta>();
  private ballBodies = new Map<number, RAPIER.RigidBody>();
  private ballPrimaryColliders = new Map<number, RAPIER.Collider>();
  private ballSensorColliders = new Map<number, RAPIER.Collider>();
  private colliderToBallId = new Map<number, number>();

  private brickBodies = new Map<number, RAPIER.RigidBody>();
  private brickColliders = new Map<number, RAPIER.Collider>();

  private pillarBodies = new Map<number, RAPIER.RigidBody>();
  private rockBodies = new Map<number, RAPIER.RigidBody>();
  private paddleBody: RAPIER.RigidBody | null = null;
  private paddleCollider: RAPIER.Collider | null = null;

  private bossBody: RAPIER.RigidBody | null = null;
  private bossCollider: RAPIER.Collider | null = null;

  private leftWallBody: RAPIER.RigidBody | null = null;
  private rightWallBody: RAPIER.RigidBody | null = null;
  private currentBoundaryHalfW = ARENA_HALF_W;

  async init(): Promise<void> {
    if (!this.rapierReady) {
      await RAPIER.init();
      this.rapierReady = true;
    }
    this.resetWorld();
  }

  isReady(): boolean {
    return this.rapierReady && this.world !== null;
  }

  resetWorld(): void {
    if (!this.rapierReady) return;
    if (this.world) {
      this.world.free();
    }
    if (this.eventQueue) {
      this.eventQueue.free();
    }
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    this.eventQueue = new RAPIER.EventQueue(true);

    this.colliderMeta.clear();
    this.ballBodies.clear();
    this.ballPrimaryColliders.clear();
    this.ballSensorColliders.clear();
    this.colliderToBallId.clear();
    this.brickBodies.clear();
    this.brickColliders.clear();
    this.pillarBodies.clear();
    this.rockBodies.clear();
    this.paddleBody = null;
    this.paddleCollider = null;
    this.bossBody = null;
    this.bossCollider = null;
    this.currentBoundaryHalfW = ARENA_HALF_W;

    this.createArenaWalls();
  }

  private createArenaWalls(): void {
    if (!this.world) return;
    const wallThickness = 1.2;

    // Left wall
    this.leftWallBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
        -ARENA_HALF_W - wallThickness / 2,
        BALL_Y,
        0
      )
    );
    const leftCol = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(wallThickness / 2, 1.5, ARENA_DEPTH / 2 + 2)
        .setRestitution(1)
        .setFriction(0)
        .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setCollisionGroups(GRP_WALL_PADDLE)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      this.leftWallBody
    );
    this.colliderMeta.set(leftCol.handle, { kind: 'wall_left', entityId: 0 });

    // Right wall
    this.rightWallBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
        ARENA_HALF_W + wallThickness / 2,
        BALL_Y,
        0
      )
    );
    const rightCol = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(wallThickness / 2, 1.5, ARENA_DEPTH / 2 + 2)
        .setRestitution(1)
        .setFriction(0)
        .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setCollisionGroups(GRP_WALL_PADDLE)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      this.rightWallBody
    );
    this.colliderMeta.set(rightCol.handle, { kind: 'wall_right', entityId: 0 });

    // Back wall
    const backBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(0, BALL_Y, -ARENA_HALF_D - wallThickness / 2)
    );
    const backCol = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(ARENA_WIDTH / 2 + 2, 1.5, wallThickness / 2)
        .setRestitution(1)
        .setFriction(0)
        .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setCollisionGroups(GRP_WALL_PADDLE)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      backBody
    );
    this.colliderMeta.set(backCol.handle, { kind: 'wall_back', entityId: 0 });
  }

  setArenaBoundaryHalfWidth(halfW: number): void {
    this.currentBoundaryHalfW = halfW;
    const wallThickness = 1.2;
    if (this.leftWallBody) {
      this.leftWallBody.setNextKinematicTranslation({
        x: -halfW - wallThickness / 2,
        y: BALL_Y,
        z: 0,
      });
    }
    if (this.rightWallBody) {
      this.rightWallBody.setNextKinematicTranslation({
        x: halfW + wallThickness / 2,
        y: BALL_Y,
        z: 0,
      });
    }
  }

  getBoundaryHalfWidth(): number {
    return this.currentBoundaryHalfW;
  }

  createPaddle(x: number, width: number): void {
    if (!this.world) return;
    if (this.paddleBody) {
      this.world.removeRigidBody(this.paddleBody);
    }
    this.paddleBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, PADDLE_Y, PADDLE_Z)
    );
    this.paddleCollider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(width / 2, PADDLE_HEIGHT / 2, PADDLE_DEPTH / 2)
        .setRestitution(1)
        .setFriction(0)
        .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setCollisionGroups(GRP_WALL_PADDLE)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      this.paddleBody
    );
    this.colliderMeta.set(this.paddleCollider.handle, { kind: 'paddle', entityId: 0 });
  }

  updatePaddleTransform(x: number, width: number): void {
    if (!this.world || !this.paddleBody) return;
    this.paddleBody.setNextKinematicTranslation({ x, y: PADDLE_Y, z: PADDLE_Z });
    if (this.paddleCollider) {
      const half = this.paddleCollider.halfExtents();
      if (Math.abs(half.x - width / 2) > 0.04) {
        this.colliderMeta.delete(this.paddleCollider.handle);
        this.world.removeCollider(this.paddleCollider, true);
        this.paddleCollider = this.world.createCollider(
          RAPIER.ColliderDesc.cuboid(width / 2, PADDLE_HEIGHT / 2, PADDLE_DEPTH / 2)
            .setRestitution(1)
            .setFriction(0)
            .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max)
            .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
            .setCollisionGroups(GRP_WALL_PADDLE)
            .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
          this.paddleBody
        );
        this.colliderMeta.set(this.paddleCollider.handle, { kind: 'paddle', entityId: 0 });
      }
    }
  }

  createBall(id: number, x: number, z: number, vx: number, vz: number, radius: number, pierce: boolean): void {
    if (!this.world) return;
    this.removeBall(id);

    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x, BALL_Y, z)
        .setLinvel(vx, 0, vz)
        .enabledTranslations(true, false, true)
        .setCcdEnabled(true)
        .setLinearDamping(0)
        .setAngularDamping(0)
        .lockRotations()
    );

    const primary = this.world.createCollider(
      RAPIER.ColliderDesc.ball(radius)
        .setRestitution(1)
        .setFriction(0)
        .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setCollisionGroups(pierce ? GRP_PIERCE_SOLID : GRP_NORMAL_BALL)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );

    this.ballBodies.set(id, body);
    this.ballPrimaryColliders.set(id, primary);
    this.colliderToBallId.set(primary.handle, id);

    if (pierce) {
      const sensor = this.world.createCollider(
        RAPIER.ColliderDesc.ball(radius * 1.02)
          .setSensor(true)
          .setCollisionGroups(GRP_PIERCE_SENSOR)
          .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
        body
      );
      this.ballSensorColliders.set(id, sensor);
      this.colliderToBallId.set(sensor.handle, id);
    }
  }

  syncBallFromPhysics(id: number): { x: number; z: number; vx: number; vz: number } | null {
    const body = this.ballBodies.get(id);
    if (!body) return null;
    const t = body.translation();
    const v = body.linvel();
    return { x: t.x, z: t.z, vx: v.x, vz: v.z };
  }

  setBallState(id: number, x: number, z: number, vx: number, vz: number): void {
    const body = this.ballBodies.get(id);
    if (!body) return;
    body.setTranslation({ x, y: BALL_Y, z }, true);
    body.setLinvel({ x: vx, y: 0, z: vz }, true);
  }

  setBallVelocity(id: number, vx: number, vz: number): void {
    const body = this.ballBodies.get(id);
    if (!body) return;
    body.setLinvel({ x: vx, y: 0, z: vz }, true);
  }

  removeBall(id: number): void {
    if (!this.world) return;
    const primary = this.ballPrimaryColliders.get(id);
    if (primary) {
      this.colliderToBallId.delete(primary.handle);
      this.ballPrimaryColliders.delete(id);
    }
    const sensor = this.ballSensorColliders.get(id);
    if (sensor) {
      this.colliderToBallId.delete(sensor.handle);
      this.ballSensorColliders.delete(id);
    }
    const body = this.ballBodies.get(id);
    if (body) {
      this.world.removeRigidBody(body);
      this.ballBodies.delete(id);
    }
  }

  createBrick(id: number, x: number, y: number, z: number, width: number, height: number, depth: number): void {
    if (!this.world) return;
    this.removeBrick(id);
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z)
    );
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2)
        .setRestitution(1)
        .setFriction(0)
        .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setCollisionGroups(GRP_SOLID_TARGET)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.brickBodies.set(id, body);
    this.brickColliders.set(id, collider);
    this.colliderMeta.set(collider.handle, { kind: 'brick', entityId: id });
  }

  moveBrick(id: number, x: number, y: number, z: number): void {
    const body = this.brickBodies.get(id);
    if (!body) return;
    body.setNextKinematicTranslation({ x, y, z });
  }

  removeBrick(id: number): void {
    if (!this.world) return;
    const col = this.brickColliders.get(id);
    if (col) {
      this.colliderMeta.delete(col.handle);
      this.brickColliders.delete(id);
    }
    const body = this.brickBodies.get(id);
    if (body) {
      this.world.removeRigidBody(body);
      this.brickBodies.delete(id);
    }
  }

  createPillar(id: number, x: number, z: number, radius: number): void {
    if (!this.world) return;
    this.removePillar(id);
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(x, BALL_Y, z)
    );
    const col = this.world.createCollider(
      RAPIER.ColliderDesc.cylinder(1.0, radius)
        .setRestitution(1)
        .setFriction(0)
        .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setCollisionGroups(GRP_SOLID_TARGET)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.pillarBodies.set(id, body);
    this.colliderMeta.set(col.handle, { kind: 'pillar', entityId: id });
  }

  removePillar(id: number): void {
    if (!this.world) return;
    const body = this.pillarBodies.get(id);
    if (body) {
      for (let i = 0; i < body.numColliders(); i++) {
        this.colliderMeta.delete(body.collider(i).handle);
      }
      this.world.removeRigidBody(body);
      this.pillarBodies.delete(id);
    }
  }

  createRock(id: number, x: number, z: number, radius: number): void {
    if (!this.world) return;
    this.removeRock(id);
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(x, BALL_Y, z)
    );
    const col = this.world.createCollider(
      RAPIER.ColliderDesc.cylinder(1.0, radius)
        .setRestitution(1)
        .setFriction(0)
        .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setCollisionGroups(GRP_SOLID_TARGET)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    );
    this.rockBodies.set(id, body);
    this.colliderMeta.set(col.handle, { kind: 'rock', entityId: id });
  }

  removeRock(id: number): void {
    if (!this.world) return;
    const body = this.rockBodies.get(id);
    if (body) {
      for (let i = 0; i < body.numColliders(); i++) {
        this.colliderMeta.delete(body.collider(i).handle);
      }
      this.world.removeRigidBody(body);
      this.rockBodies.delete(id);
    }
  }

  createBoss(x: number, z: number, width: number, depth: number): void {
    if (!this.world) return;
    this.removeBoss();
    this.bossBody = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, BALL_Y, z)
    );
    this.bossCollider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(width / 2, 1.2, depth / 2)
        .setRestitution(1)
        .setFriction(0)
        .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setCollisionGroups(GRP_SOLID_TARGET)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      this.bossBody
    );
    this.colliderMeta.set(this.bossCollider.handle, { kind: 'boss', entityId: 1 });
  }

  moveBoss(x: number, z: number): void {
    if (!this.bossBody) return;
    this.bossBody.setNextKinematicTranslation({ x, y: BALL_Y, z });
  }

  removeBoss(): void {
    if (!this.world) return;
    if (this.bossCollider) {
      this.colliderMeta.delete(this.bossCollider.handle);
      this.bossCollider = null;
    }
    if (this.bossBody) {
      this.world.removeRigidBody(this.bossBody);
      this.bossBody = null;
    }
  }

  step(dt: number): CollisionEventRecord[] {
    if (!this.world || !this.eventQueue) return [];
    this.world.timestep = Math.max(1 / 240, Math.min(1 / 30, dt));
    this.world.step(this.eventQueue);

    const events: CollisionEventRecord[] = [];
    this.eventQueue.drainCollisionEvents((h1, h2, started) => {
      if (!started) return;
      const b1 = this.colliderToBallId.get(h1);
      const b2 = this.colliderToBallId.get(h2);

      if (b1 !== undefined) {
        const meta = this.colliderMeta.get(h2);
        if (meta) {
          events.push({ ballId: b1, otherKind: meta.kind, otherId: meta.entityId });
        }
      } else if (b2 !== undefined) {
        const meta = this.colliderMeta.get(h1);
        if (meta) {
          events.push({ ballId: b2, otherKind: meta.kind, otherId: meta.entityId });
        }
      }
    });

    return events;
  }

  dispose(): void {
    if (this.world) {
      this.world.free();
      this.world = null;
    }
    if (this.eventQueue) {
      this.eventQueue.free();
      this.eventQueue = null;
    }
  }
}
