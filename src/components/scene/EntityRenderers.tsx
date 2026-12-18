import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BALL_CONFIGS } from '../../config/balls';
import {
  PADDLE_HEIGHT,
  PADDLE_Y,
  PADDLE_Z,
} from '../../config/constants';
import {
  CRYSTAL_GEM_IDS,
  CrystalGemId,
  resolveBrickCrystalGem,
} from '../../config/crystalPalette';
import { PADDLE_CONFIGS } from '../../config/paddles';
import { GameEngine } from '../../game/engine/GameEngine';
import { saveManager } from '../../game/systems/SaveManager';
import { useGameStore } from '../../store/useGameStore';
import {
  createContactFlashTexture,
  createCrystalCrackTexture,
  createCrystalShardGeometry,
  createEnergyRippleTexture,
  createFacetSweepTexture,
  preloadArcadeAssets,
} from './CrystalAssets';
import { PowerUpVisuals } from './PowerUpVisuals';
import { applyInstancedEmissiveTint, createBallCoronaTexture } from './VisualAssets';

interface Props {
  engine: GameEngine;
  visualScaleXRef: React.MutableRefObject<number>;
}

const MAX_BRICK_INSTANCES = 140;
const MAX_ROCK_INSTANCES = 16;
const MAX_BALL_INSTANCES = 16;
const MAX_TRAIL_INSTANCES = 420;
const MAX_PROJ_INSTANCES = 60;
const MAX_PARTICLE_RENDER = 600;
const MAX_SHARD_RENDER = 320;
const MAX_FLASH_RENDER = 32;
const MAX_RIPPLE_RENDER = 32;
const MAX_SWEEP_RENDER = 32;
const MAX_SHOCKWAVE_RENDER = 28;
const MAX_HAZARD_RENDER = 16;

export function EntityRenderers({ engine, visualScaleXRef }: Props) {
  const quality = useGameStore((s) => s.saveData.settings.quality);
  const useTransmission = quality !== 'LOW';

  const paddleGroupRef = useRef<THREE.Group>(null);
  const paddleSpriteRef = useRef<THREE.Mesh>(null);
  const paddleFlashRef = useRef<THREE.Mesh>(null);
  const paddleShadowRef = useRef<THREE.Mesh>(null);
  const paddleShieldDomeRef = useRef<THREE.Mesh>(null);
  const paddleLaserLRef = useRef<THREE.Mesh>(null);
  const paddleLaserRRef = useRef<THREE.Mesh>(null);
  const paddleWingLRef = useRef<THREE.Mesh>(null);
  const paddleWingRRef = useRef<THREE.Mesh>(null);
  const aimLineRef = useRef<THREE.Mesh>(null);
  const echoBallRef = useRef<THREE.Mesh>(null);

  const crystalMeshRefs = useRef<Record<CrystalGemId, THREE.InstancedMesh | null>>({
    'ruby-red': null,
    'sapphire-blue': null,
    'emerald-green': null,
    'amethyst-purple': null,
    'aquamarine-cyan': null,
    'citrine-yellow': null,
    'amber-orange': null,
    'pink-diamond': null,
  });

  const rockMeshRefs = useRef<[THREE.InstancedMesh | null, THREE.InstancedMesh | null, THREE.InstancedMesh | null]>([
    null,
    null,
    null,
  ]);
  const rockShadowRef = useRef<THREE.InstancedMesh>(null);

  const brickShadowRef = useRef<THREE.InstancedMesh>(null);
  const crackStage1Ref = useRef<THREE.InstancedMesh>(null);
  const crackStage2Ref = useRef<THREE.InstancedMesh>(null);
  const brickShieldRef = useRef<THREE.InstancedMesh>(null);

  const ballGlassShellRef = useRef<THREE.InstancedMesh>(null);
  const ballSpriteRefs = useRef<Array<THREE.Sprite | null>>([]);
  const ballCoronaRefs = useRef<Array<THREE.Sprite | null>>([]);
  const trailMeshRef = useRef<THREE.InstancedMesh>(null);

  const projMeshRef = useRef<THREE.InstancedMesh>(null);
  const shardMeshRef = useRef<THREE.InstancedMesh>(null);
  const shardMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const particleMeshRef = useRef<THREE.InstancedMesh>(null);
  const sparkleMeshRef = useRef<THREE.InstancedMesh>(null);
  const contactFlashRefs = useRef<Array<THREE.Sprite | null>>([]);
  const rippleMeshRef = useRef<THREE.InstancedMesh>(null);
  const sweepMeshRef = useRef<THREE.InstancedMesh>(null);
  const shockwaveMeshRef = useRef<THREE.InstancedMesh>(null);
  const hazardMeshRef = useRef<THREE.InstancedMesh>(null);
  const pillarMeshRef = useRef<THREE.InstancedMesh>(null);
  const pillarShadowRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);
  const altColor = useMemo(() => new THREE.Color(), []);
  const whiteColor = useMemo(() => new THREE.Color('#ffffff'), []);

  // Preload all 8 crystal textures + ball.png + stick.png + rock1/2/3.png
  const assets = useMemo(() => preloadArcadeAssets(), []);
  const crack1Tex = useMemo(() => createCrystalCrackTexture(1), []);
  const crack2Tex = useMemo(() => createCrystalCrackTexture(2), []);
  const flashTex = useMemo(() => createContactFlashTexture(), []);
  const rippleTex = useMemo(() => createEnergyRippleTexture(), []);
  const sweepTex = useMemo(() => createFacetSweepTexture(), []);
  const coronaTex = useMemo(() => createBallCoronaTexture(), []);
  const shardGeo = useMemo(() => createCrystalShardGeometry(), []);

  useEffect(() => {
    if (shardMatRef.current) applyInstancedEmissiveTint(shardMatRef.current);
  }, []);

  useEffect(() => {
    return () => {
      crack1Tex?.dispose();
      crack2Tex?.dispose();
      flashTex?.dispose();
      rippleTex?.dispose();
      sweepTex?.dispose();
      coronaTex?.dispose();
      shardGeo.dispose();
    };
  }, [crack1Tex, crack2Tex, flashTex, rippleTex, sweepTex, coronaTex, shardGeo]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const save = saveManager.getData();
    const pCfg = PADDLE_CONFIGS[save.selectedPaddle];
    const invScaleX = 1 / Math.max(1, visualScaleXRef.current);

    // 1. Futuristic Metallic Crystal Paddle (stick.png)
    if (paddleGroupRef.current && paddleSpriteRef.current) {
      paddleGroupRef.current.position.set(engine.paddle.x, PADDLE_Y, PADDLE_Z);
      const scaleX = engine.paddle.width;
      const spriteW = scaleX * 1.06;
      const spriteD = 0.72;

      paddleSpriteRef.current.scale.set(spriteW, spriteD, 1);
      const pMat = paddleSpriteRef.current.material as THREE.MeshBasicMaterial;
      const flashBoost = 1.0 + engine.effects.paddleFlashTimer * 0.65;
      if (pCfg.id === 'standard') {
        pMat.color.setRGB(flashBoost, flashBoost, flashBoost);
      } else {
        pMat.color.set('#ffffff').lerp(altColor.set(pCfg.color), 0.35).multiplyScalar(flashBoost);
      }

      if (paddleFlashRef.current) {
        paddleFlashRef.current.visible = engine.effects.paddleFlashTimer > 0.02;
        paddleFlashRef.current.scale.set(spriteW * 1.08, spriteD * 1.35, 1);
        const fMat = paddleFlashRef.current.material as THREE.MeshBasicMaterial;
        fMat.opacity = engine.effects.paddleFlashTimer * 0.55;
      }

      if (paddleShadowRef.current) {
        paddleShadowRef.current.scale.set(spriteW * 0.96, spriteD * 1.1, 1);
      }

      if (paddleShieldDomeRef.current) {
        const domeVis =
          engine.powerUps.buffs.shieldActive || engine.powerUps.buffs.invincibilityTimer > 0;
        paddleShieldDomeRef.current.visible = domeVis;
        paddleShieldDomeRef.current.scale.set(scaleX * 0.58, 0.9, 0.9);
      }

      const laserVis =
        engine.powerUps.buffs.laserTimer > 0 || engine.paddle.paddleType === 'laser';
      if (paddleLaserLRef.current && paddleLaserRRef.current) {
        paddleLaserLRef.current.visible = laserVis;
        paddleLaserRRef.current.visible = laserVis;
        paddleLaserLRef.current.position.x = -scaleX * 0.36;
        paddleLaserRRef.current.position.x = scaleX * 0.36;
      }

      if (paddleWingLRef.current && paddleWingRRef.current) {
        const splitVis = engine.paddle.splitActive;
        paddleWingLRef.current.visible = splitVis;
        paddleWingRRef.current.visible = splitVis;
        paddleWingLRef.current.position.x = -scaleX * 0.52;
        paddleWingRRef.current.position.x = scaleX * 0.52;
      }
    }

    // Predictive Aim Guide
    if (aimLineRef.current) {
      const showGuide =
        engine.paddle.paddleType === 'magnetic' ||
        engine.paddle.paddleType === 'quantum' ||
        engine.mode === 'precision' ||
        engine.powerUps.buffs.gravityControlTimer > 0;
      const primary = engine.balls.balls.find((b) => !b.stuckToPaddle);
      if (showGuide && primary && primary.vz < 0) {
        aimLineRef.current.visible = true;
        const mag = Math.hypot(primary.vx, primary.vz) || 1;
        const nx = primary.vx / mag;
        const nz = primary.vz / mag;
        const len = 7.5;
        aimLineRef.current.position.set(
          primary.x + nx * (len * 0.5),
          0.35,
          primary.z + nz * (len * 0.5)
        );
        aimLineRef.current.rotation.y = Math.atan2(nx, nz);
      } else {
        aimLineRef.current.visible = false;
      }
    }

    // Time Echo Ball
    if (echoBallRef.current) {
      if (engine.echoBallPos) {
        echoBallRef.current.visible = true;
        echoBallRef.current.position.set(engine.echoBallPos.x, 0.55, engine.echoBallPos.z);
        echoBallRef.current.rotation.y = t * 4;
      } else {
        echoBallRef.current.visible = false;
      }
    }

    // 2. 8 High-Res Gemstone Crystal Brick Batches + Cracks
    const gemCounts: Record<CrystalGemId, number> = {
      'ruby-red': 0,
      'sapphire-blue': 0,
      'emerald-green': 0,
      'amethyst-purple': 0,
      'aquamarine-cyan': 0,
      'citrine-yellow': 0,
      'amber-orange': 0,
      'pink-diamond': 0,
    };

    let shadowCount = 0;
    let crack1Count = 0;
    let crack2Count = 0;
    let shieldCount = 0;

    for (const b of engine.bricks.bricks) {
      if (!b.alive) continue;

      const gemId = resolveBrickCrystalGem(b);
      const mesh = crystalMeshRefs.current[gemId];
      const count = gemCounts[gemId];

      const spriteW = b.width * 0.98;
      const spriteD = b.depth * 0.84;

      if (mesh && count < MAX_BRICK_INSTANCES) {
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(spriteW, spriteD, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(count, dummy.matrix);

        if (b.hitFlash > 0.05) {
          const boost = 1.0 + b.hitFlash * 0.9;
          tmpColor.setRGB(boost, boost, boost);
        } else if (b.frozenTimer > 0) {
          tmpColor.set('#9ef7ff');
        } else if (b.burnTimer > 0) {
          tmpColor.set('#ff8844');
        } else if (b.type === 'invisible') {
          const v = Math.max(0.28, b.visibleAlpha);
          tmpColor.setRGB(v, v, v);
        } else if (b.type === 'armored') {
          tmpColor.setRGB(0.84, 0.92, 1.05);
        } else {
          tmpColor.setRGB(1.05, 1.05, 1.05);
        }
        mesh.setColorAt(count, tmpColor);
        gemCounts[gemId] = count + 1;
      }

      if (shadowCount < MAX_BRICK_INSTANCES && brickShadowRef.current) {
        dummy.position.set(b.x, b.y - 0.14, b.z + 0.07);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(spriteW * 0.95, spriteD * 0.95, 1);
        dummy.updateMatrix();
        brickShadowRef.current.setMatrixAt(shadowCount, dummy.matrix);
        shadowCount++;
      }

      if (b.hp < b.maxHp) {
        const hpRatio = b.hp / b.maxHp;
        dummy.position.set(b.x, b.y + 0.02, b.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(spriteW * 0.94, spriteD * 0.94, 1);
        dummy.updateMatrix();
        if (hpRatio <= 0.5 && crack2Count < MAX_BRICK_INSTANCES && crackStage2Ref.current) {
          crackStage2Ref.current.setMatrixAt(crack2Count, dummy.matrix);
          crack2Count++;
        } else if (crack1Count < MAX_BRICK_INSTANCES && crackStage1Ref.current) {
          crackStage1Ref.current.setMatrixAt(crack1Count, dummy.matrix);
          crack1Count++;
        }
      }

      if (b.shieldHp > 0 && shieldCount < MAX_BRICK_INSTANCES && brickShieldRef.current) {
        dummy.position.set(b.x, b.y + 0.04, b.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(b.width * 1.24, b.depth * 1.38, 1);
        dummy.updateMatrix();
        brickShieldRef.current.setMatrixAt(shieldCount, dummy.matrix);
        shieldCount++;
      }
    }

    for (const gemId of CRYSTAL_GEM_IDS) {
      const mesh = crystalMeshRefs.current[gemId];
      if (!mesh) continue;
      mesh.count = gemCounts[gemId];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    if (brickShadowRef.current) {
      brickShadowRef.current.count = shadowCount;
      brickShadowRef.current.instanceMatrix.needsUpdate = true;
    }
    if (brickShieldRef.current) {
      brickShieldRef.current.count = shieldCount;
      brickShieldRef.current.instanceMatrix.needsUpdate = true;
    }

    // 3. Rock & Mineral Obstacles (rock1.png, rock2.png, rock3.png + damage cracks)
    const rockCounts = [0, 0, 0];
    let rShadowCount = 0;
    for (const r of engine.rocks) {
      if (!r.alive) continue;
      const idx = r.variant - 1;
      const rMesh = rockMeshRefs.current[idx];
      const size = r.radius * 2.25;

      if (rMesh && rockCounts[idx] < MAX_ROCK_INSTANCES) {
        dummy.position.set(r.x, 0.52, r.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        // Counter-scale X so rocks stay geometrically natural on full-width widescreen
        dummy.scale.set(size * invScaleX, size, 1);
        dummy.updateMatrix();
        rMesh.setMatrixAt(rockCounts[idx], dummy.matrix);

        if (r.hitFlash > 0.05) {
          const boost = 1.0 + r.hitFlash * 0.85;
          tmpColor.setRGB(boost, boost, boost);
        } else {
          tmpColor.setRGB(1.0, 1.0, 1.0);
        }
        rMesh.setColorAt(rockCounts[idx], tmpColor);
        rockCounts[idx]++;
      }

      if (rShadowCount < MAX_ROCK_INSTANCES && rockShadowRef.current) {
        dummy.position.set(r.x, 0.36, r.z + 0.1);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(size * 0.92 * invScaleX, size * 0.92, 1);
        dummy.updateMatrix();
        rockShadowRef.current.setMatrixAt(rShadowCount, dummy.matrix);
        rShadowCount++;
      }

      // Show cracks on damaged rocks
      if (r.hp < r.maxHp) {
        const hpRatio = r.hp / r.maxHp;
        dummy.position.set(r.x, 0.56, r.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(size * 0.88 * invScaleX, size * 0.88, 1);
        dummy.updateMatrix();
        if (hpRatio <= 0.5 && crack2Count < MAX_BRICK_INSTANCES && crackStage2Ref.current) {
          crackStage2Ref.current.setMatrixAt(crack2Count, dummy.matrix);
          crack2Count++;
        } else if (crack1Count < MAX_BRICK_INSTANCES && crackStage1Ref.current) {
          crackStage1Ref.current.setMatrixAt(crack1Count, dummy.matrix);
          crack1Count++;
        }
      }
    }

    for (let i = 0; i < 3; i++) {
      const m = rockMeshRefs.current[i];
      if (!m) continue;
      m.count = rockCounts[i];
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    if (rockShadowRef.current) {
      rockShadowRef.current.count = rShadowCount;
      rockShadowRef.current.instanceMatrix.needsUpdate = true;
    }

    if (crackStage1Ref.current) {
      crackStage1Ref.current.count = crack1Count;
      crackStage1Ref.current.instanceMatrix.needsUpdate = true;
    }
    if (crackStage2Ref.current) {
      crackStage2Ref.current.count = crack2Count;
      crackStage2Ref.current.instanceMatrix.needsUpdate = true;
    }

    // 4. Sapphire Crystal Sphere Ball (ball.png + 3D Reflective Glass Shell)
    let ballCount = 0;
    let trailCount = 0;
    for (let idx = 0; idx < MAX_BALL_INSTANCES; idx++) {
      const sp = ballSpriteRefs.current[idx];
      if (sp) sp.visible = false;
      const cSp = ballCoronaRefs.current[idx];
      if (cSp) cSp.visible = false;
    }

    for (const b of engine.balls.balls) {
      if (!b.alive || ballCount >= MAX_BALL_INSTANCES) continue;
      const bCfg = BALL_CONFIGS[b.type];

      const ballHex =
        b.type === 'quantum'
          ? b.quantumElement === 'fire'
            ? '#ff5400'
            : b.quantumElement === 'ice'
              ? '#90e0ef'
              : b.quantumElement === 'electric'
                ? '#ffe600'
                : '#c77dff'
          : bCfg.color;

      // Keep sphere geometrically round regardless of widescreen X framing
      const rx = b.radius * 1.18 * invScaleX;
      const ryz = b.radius * 1.18;

      dummy.position.set(b.x, b.y, b.z);
      dummy.scale.set(rx, ryz, ryz);
      dummy.rotation.set(t * 2.5, t * 2.0, 0);
      dummy.updateMatrix();
      if (ballGlassShellRef.current) {
        ballGlassShellRef.current.setMatrixAt(ballCount, dummy.matrix);
        tmpColor.set('#ffffff').lerp(altColor.set(ballHex), b.type === 'normal' ? 0.12 : 0.45);
        ballGlassShellRef.current.setColorAt(ballCount, tmpColor);
      }

      // Inner crystal ball.png studio-sapphire texture sprite (always crisp & round)
      const ballSp = ballSpriteRefs.current[ballCount];
      if (ballSp) {
        ballSp.visible = true;
        ballSp.position.set(b.x, b.y, b.z);
        ballSp.scale.set(b.radius * 2.25 * invScaleX, b.radius * 2.25, 1);
        const spMat = ballSp.material as THREE.SpriteMaterial;
        if (b.type === 'normal') {
          spMat.color.set('#ffffff');
        } else {
          spMat.color.set('#ffffff').lerp(altColor.set(ballHex), 0.55);
        }
      }

      const coronaSp = ballCoronaRefs.current[ballCount];
      if (coronaSp) {
        coronaSp.visible = true;
        coronaSp.position.set(b.x, b.y, b.z);
        const speedNorm = Math.min(1.4, b.speed / 16);
        const haloPulse = (1 + 0.06 * Math.sin(t * 14 + b.id)) * (0.85 + 0.25 * speedNorm);
        coronaSp.scale.set(b.radius * 3.8 * haloPulse * invScaleX, b.radius * 3.8 * haloPulse, 1);
        const spMat = coronaSp.material as THREE.SpriteMaterial;
        spMat.color.set('#ffffff').lerp(altColor.set(ballHex), 0.38);
      }
      ballCount++;

      // Speed-responsive subtle light trail
      for (let ti = 0; ti < b.trail.length; ti++) {
        if (trailCount >= MAX_TRAIL_INSTANCES || !trailMeshRef.current) break;
        const pt = b.trail[ti];
        const frac = (ti + 1) / b.trail.length;
        dummy.position.set(pt.x, pt.y, pt.z);
        dummy.scale.set(
          b.radius * (0.18 + 0.56 * frac) * invScaleX,
          b.radius * (0.18 + 0.56 * frac),
          b.radius * (0.35 + 1.0 * frac)
        );
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        trailMeshRef.current.setMatrixAt(trailCount, dummy.matrix);
        tmpColor
          .set('#1e5bff')
          .lerp(altColor.set(bCfg.trailColor), frac)
          .lerp(whiteColor, Math.pow(frac, 2.4) * 0.48)
          .multiplyScalar(0.15 + 0.72 * frac);
        trailMeshRef.current.setColorAt(trailCount, tmpColor);
        trailCount++;
      }
    }
    if (ballGlassShellRef.current) {
      ballGlassShellRef.current.count = ballCount;
      ballGlassShellRef.current.instanceMatrix.needsUpdate = true;
      if (ballGlassShellRef.current.instanceColor)
        ballGlassShellRef.current.instanceColor.needsUpdate = true;
    }
    if (trailMeshRef.current) {
      trailMeshRef.current.count = trailCount;
      trailMeshRef.current.instanceMatrix.needsUpdate = true;
      if (trailMeshRef.current.instanceColor) trailMeshRef.current.instanceColor.needsUpdate = true;
    }

    // 5. Pooled Collision Contact Flashes
    for (let i = 0; i < MAX_FLASH_RENDER; i++) {
      const sp = contactFlashRefs.current[i];
      if (!sp) continue;
      const f = engine.effects.contactFlashes[i];
      if (!f || !f.active) {
        sp.visible = false;
        continue;
      }
      const frac = Math.max(0, f.life / f.maxLife);
      sp.visible = true;
      sp.position.set(f.x, f.y, f.z);
      const sz = f.size * (0.6 + 0.8 * (1 - frac));
      sp.scale.set(sz * invScaleX, sz, 1);
      const mat = sp.material as THREE.SpriteMaterial;
      mat.opacity = frac;
      mat.color.set('#ffffff').lerp(altColor.set(f.color), 0.3);
    }

    // 6. Pooled Crystal & Paddle Energy Ripples
    if (rippleMeshRef.current) {
      let rCount = 0;
      for (const r of engine.effects.crystalRipples) {
        if (!r.active || rCount >= MAX_RIPPLE_RENDER) continue;
        const frac = Math.max(0, r.life / r.maxLife);
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(r.radius * invScaleX, r.radius, 1);
        dummy.updateMatrix();
        rippleMeshRef.current.setMatrixAt(rCount, dummy.matrix);
        tmpColor.set('#ffffff').lerp(altColor.set(r.color), 0.45).multiplyScalar(frac);
        rippleMeshRef.current.setColorAt(rCount, tmpColor);
        rCount++;
      }
      rippleMeshRef.current.count = rCount;
      rippleMeshRef.current.instanceMatrix.needsUpdate = true;
      if (rippleMeshRef.current.instanceColor)
        rippleMeshRef.current.instanceColor.needsUpdate = true;
    }

    // 7. Pooled Facet Reflection Sweeps
    if (sweepMeshRef.current) {
      let swCount = 0;
      for (const sw of engine.effects.reflectionSweeps) {
        if (!sw.active || swCount >= MAX_SWEEP_RENDER) continue;
        const prog = 1 - sw.life / sw.maxLife;
        const fade = Math.sin(Math.PI * prog);
        dummy.position.set(sw.x + (prog - 0.5) * sw.width * 0.45, sw.y, sw.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(sw.width * 0.65, sw.depth * 0.92, 1);
        dummy.updateMatrix();
        sweepMeshRef.current.setMatrixAt(swCount, dummy.matrix);
        tmpColor.set('#ffffff').lerp(altColor.set(sw.color), 0.25).multiplyScalar(fade * 0.85);
        sweepMeshRef.current.setColorAt(swCount, tmpColor);
        swCount++;
      }
      sweepMeshRef.current.count = swCount;
      sweepMeshRef.current.instanceMatrix.needsUpdate = true;
      if (sweepMeshRef.current.instanceColor) sweepMeshRef.current.instanceColor.needsUpdate = true;
    }

    // 8. Object-Pooled Triangular/Polygon Shattered Crystal & Stone Fragments
    if (shardMeshRef.current) {
      let shCount = 0;
      let spCount = 0;
      for (let i = 0; i < engine.effects.shards.length; i++) {
        const s = engine.effects.shards[i];
        if (!s.active || shCount >= MAX_SHARD_RENDER) continue;
        const lifeFrac = Math.max(0.02, s.life / s.maxLife);
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(s.rx, s.ry, s.rz);
        dummy.scale.set(
          s.scaleX * (0.4 + 0.6 * lifeFrac) * invScaleX,
          s.scaleY * (0.4 + 0.6 * lifeFrac),
          s.scaleZ * (0.4 + 0.6 * lifeFrac)
        );
        dummy.updateMatrix();
        shardMeshRef.current.setMatrixAt(shCount, dummy.matrix);
        tmpColor.set(s.color).multiplyScalar(0.55 + 0.45 * lifeFrac);
        shardMeshRef.current.setColorAt(shCount, tmpColor);
        shCount++;

        if (lifeFrac > 0.55 && i % 2 === 0 && sparkleMeshRef.current && spCount < 400) {
          const glint = (lifeFrac - 0.55) / 0.45;
          dummy.position.set(s.x, s.y + 0.05, s.z);
          dummy.rotation.set(0, t * 12 + i, 0);
          dummy.scale.set(0.08 * glint * invScaleX, 0.08 * glint, 0.08 * glint);
          dummy.updateMatrix();
          sparkleMeshRef.current.setMatrixAt(spCount, dummy.matrix);
          spCount++;
        }
      }
      shardMeshRef.current.count = shCount;
      shardMeshRef.current.instanceMatrix.needsUpdate = true;
      if (shardMeshRef.current.instanceColor) shardMeshRef.current.instanceColor.needsUpdate = true;

      if (sparkleMeshRef.current) {
        sparkleMeshRef.current.count = spCount;
        sparkleMeshRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // 9. Dust Particles
    if (particleMeshRef.current) {
      const list = engine.effects.particles;
      const count = Math.min(list.length, MAX_PARTICLE_RENDER);
      for (let i = 0; i < count; i++) {
        const pt = list[i];
        const frac = Math.max(0.05, pt.life / pt.maxLife);
        dummy.position.set(pt.x, pt.y, pt.z);
        dummy.rotation.set(t * 6 + i, t * 4, 0);
        dummy.scale.set(pt.size * frac * invScaleX, pt.size * frac, pt.size * frac);
        dummy.updateMatrix();
        particleMeshRef.current.setMatrixAt(i, dummy.matrix);
        tmpColor.set(pt.color).multiplyScalar(frac);
        particleMeshRef.current.setColorAt(i, tmpColor);
      }
      particleMeshRef.current.count = count;
      particleMeshRef.current.instanceMatrix.needsUpdate = true;
      if (particleMeshRef.current.instanceColor)
        particleMeshRef.current.instanceColor.needsUpdate = true;
    }

    // 10. Projectiles, Shockwaves, Hazards, Pillars
    if (projMeshRef.current) {
      let prCount = 0;
      for (const pr of engine.projectiles) {
        if (!pr.alive || prCount >= MAX_PROJ_INSTANCES) continue;
        dummy.position.set(pr.x, pr.y, pr.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(pr.radius * 0.8 * invScaleX, pr.radius * 0.8, pr.radius * 2.5);
        dummy.updateMatrix();
        projMeshRef.current.setMatrixAt(prCount, dummy.matrix);
        tmpColor.set(pr.color);
        projMeshRef.current.setColorAt(prCount, tmpColor);
        prCount++;
      }
      projMeshRef.current.count = prCount;
      projMeshRef.current.instanceMatrix.needsUpdate = true;
      if (projMeshRef.current.instanceColor) projMeshRef.current.instanceColor.needsUpdate = true;
    }

    if (shockwaveMeshRef.current) {
      const list = engine.effects.shockwaves;
      const count = Math.min(list.length, MAX_SHOCKWAVE_RENDER);
      for (let i = 0; i < count; i++) {
        const sw = list[i];
        dummy.position.set(sw.x, sw.y, sw.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(sw.radius * invScaleX, sw.radius, 1);
        dummy.updateMatrix();
        shockwaveMeshRef.current.setMatrixAt(i, dummy.matrix);
        tmpColor.set(sw.color).multiplyScalar(Math.max(0.1, sw.life / sw.maxLife));
        shockwaveMeshRef.current.setColorAt(i, tmpColor);
      }
      shockwaveMeshRef.current.count = count;
      shockwaveMeshRef.current.instanceMatrix.needsUpdate = true;
      if (shockwaveMeshRef.current.instanceColor)
        shockwaveMeshRef.current.instanceColor.needsUpdate = true;
    }

    if (hazardMeshRef.current) {
      const list = engine.hazards;
      const count = Math.min(list.length, MAX_HAZARD_RENDER);
      for (let i = 0; i < count; i++) {
        const hz = list[i];
        dummy.position.set(hz.x, 0.14, hz.z);
        dummy.rotation.set(-Math.PI / 2, 0, t * (hz.kind === 'black_hole' ? 4 : 1));
        dummy.scale.set(
          hz.radius * (0.85 + 0.12 * Math.sin(t * 6)) * invScaleX,
          hz.radius * (0.85 + 0.12 * Math.sin(t * 6)),
          1
        );
        dummy.updateMatrix();
        hazardMeshRef.current.setMatrixAt(i, dummy.matrix);
        tmpColor.set(hz.kind === 'poison' ? '#76ff03' : '#9d00ff');
        hazardMeshRef.current.setColorAt(i, tmpColor);
      }
      hazardMeshRef.current.count = count;
      hazardMeshRef.current.instanceMatrix.needsUpdate = true;
      if (hazardMeshRef.current.instanceColor) hazardMeshRef.current.instanceColor.needsUpdate = true;
    }

    if (pillarMeshRef.current && pillarShadowRef.current) {
      let pilCount = 0;
      for (const p of engine.pillars) {
        if (!p.alive) continue;
        const hpRatio = p.hp / Math.max(1, p.maxHp);
        const sz = p.radius * 2.25;

        // Soft contact shadow
        dummy.position.set(p.x, 0.03, p.z + 0.08);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(sz * 0.96 * invScaleX, sz * 0.96, 1);
        dummy.updateMatrix();
        pillarShadowRef.current.setMatrixAt(pilCount, dummy.matrix);

        // Clean circular brushed-titanium + sapphire-core pylon sprite
        dummy.position.set(p.x, 0.52, p.z);
        dummy.rotation.set(-Math.PI / 2, 0, t * 0.35);
        dummy.scale.set(sz * invScaleX, sz, 1);
        dummy.updateMatrix();
        pillarMeshRef.current.setMatrixAt(pilCount, dummy.matrix);

        tmpColor.set(hpRatio < 0.35 ? '#ff7b89' : hpRatio < 0.65 ? '#ffd280' : '#ffffff');
        pillarMeshRef.current.setColorAt(pilCount, tmpColor);
        pilCount++;
      }
      pillarMeshRef.current.count = pilCount;
      pillarShadowRef.current.count = pilCount;
      pillarMeshRef.current.instanceMatrix.needsUpdate = true;
      pillarShadowRef.current.instanceMatrix.needsUpdate = true;
      if (pillarMeshRef.current.instanceColor) pillarMeshRef.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Futuristic Metallic Crystal Paddle (stick.png) */}
      <group ref={paddleGroupRef} position={[0, PADDLE_Y, PADDLE_Z]}>
        <mesh ref={paddleShadowRef} position={[0, -0.18, 0.08]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial color="#000000" transparent opacity={0.5} depthWrite={false} />
        </mesh>

        <mesh ref={paddleSpriteRef} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={assets.stick} transparent alphaTest={0.04} toneMapped={false} />
        </mesh>

        {/* Cyan collision pulse overlay on ball bounce */}
        <mesh
          ref={paddleFlashRef}
          position={[0, 0.04, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            color="#88f4ff"
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Subtle cyan ground reflection light under paddle */}
        <pointLight position={[0, -0.25, 0.5]} intensity={8} distance={7} color="#00b4ff" />

        {/* Ability Visual Transformations */}
        <mesh ref={paddleShieldDomeRef} visible={false}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshPhysicalMaterial
            color="#3a86ff"
            emissive="#00e5ff"
            emissiveIntensity={0.55}
            transparent
            opacity={0.28}
            roughness={0.04}
            clearcoat={1.0}
          />
        </mesh>
        <mesh ref={paddleLaserLRef} visible={false} position={[-1, 0.25, -0.35]}>
          <cylinderGeometry args={[0.09, 0.13, PADDLE_HEIGHT * 1.1, 10]} />
          <meshStandardMaterial color="#ff3b30" emissive="#ff3b30" emissiveIntensity={1.6} />
        </mesh>
        <mesh ref={paddleLaserRRef} visible={false} position={[1, 0.25, -0.35]}>
          <cylinderGeometry args={[0.09, 0.13, PADDLE_HEIGHT * 1.1, 10]} />
          <meshStandardMaterial color="#ff3b30" emissive="#ff3b30" emissiveIntensity={1.6} />
        </mesh>
        <mesh ref={paddleWingLRef} visible={false} position={[-1.4, 0.08, 0]}>
          <boxGeometry args={[0.9, 0.45, 0.7]} />
          <meshPhysicalMaterial color="#00e5ff" emissive="#0088ff" emissiveIntensity={1.0} clearcoat={1.0} />
        </mesh>
        <mesh ref={paddleWingRRef} visible={false} position={[1.4, 0.08, 0]}>
          <boxGeometry args={[0.9, 0.45, 0.7]} />
          <meshPhysicalMaterial color="#00e5ff" emissive="#0088ff" emissiveIntensity={1.0} clearcoat={1.0} />
        </mesh>
      </group>

      {/* Predictive Aim Line */}
      <mesh ref={aimLineRef} visible={false}>
        <boxGeometry args={[0.08, 0.04, 7.5]} />
        <meshBasicMaterial color="#00f5d4" transparent opacity={0.55} />
      </mesh>

      {/* Time Echo Ghost Ball */}
      <mesh ref={echoBallRef} visible={false}>
        <icosahedronGeometry args={[0.38, 1]} />
        <meshBasicMaterial color="#48bfe3" wireframe />
      </mesh>

      {/* Soft Contact Shadows beneath crystal bricks & rocks */}
      <instancedMesh ref={brickShadowRef} args={[undefined, undefined, MAX_BRICK_INSTANCES]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.45} depthWrite={false} />
      </instancedMesh>

      <instancedMesh ref={rockShadowRef} args={[undefined, undefined, MAX_ROCK_INSTANCES]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.52} depthWrite={false} />
      </instancedMesh>

      {/* 8 Preloaded High-Res Gemstone Crystal Sprite Batches */}
      {CRYSTAL_GEM_IDS.map((gemId) => (
        <instancedMesh
          key={gemId}
          ref={(el) => {
            crystalMeshRefs.current[gemId] = el;
          }}
          args={[undefined, undefined, MAX_BRICK_INSTANCES]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={assets.crystals[gemId]}
            transparent
            alphaTest={0.04}
            toneMapped={false}
          />
        </instancedMesh>
      ))}

      {/* 3 High-Res Rock & Mineral Obstacle Batches (rock1.png, rock2.png, rock3.png) */}
      {[0, 1, 2].map((idx) => (
        <instancedMesh
          key={`rock-${idx}`}
          ref={(el) => {
            rockMeshRefs.current[idx] = el;
          }}
          args={[undefined, undefined, MAX_ROCK_INSTANCES]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={assets.rocks[idx]}
            transparent
            alphaTest={0.04}
            toneMapped={false}
          />
        </instancedMesh>
      ))}

      {/* Multi-Hit Crystal & Rock Damage Crack Overlays */}
      <instancedMesh ref={crackStage1Ref} args={[undefined, undefined, MAX_BRICK_INSTANCES]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={crack1Tex ?? undefined}
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>

      <instancedMesh ref={crackStage2Ref} args={[undefined, undefined, MAX_BRICK_INSTANCES]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={crack2Tex ?? undefined}
          transparent
          opacity={0.95}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>

      <instancedMesh ref={brickShieldRef} args={[undefined, undefined, MAX_BRICK_INSTANCES]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={coronaTex ?? undefined}
          color="#38bdf8"
          transparent
          opacity={0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Sapphire Crystal Ball (ball.png core + 3D Refractive Glass Sphere + Corona) */}
      {Array.from({ length: MAX_BALL_INSTANCES }).map((_, idx) => (
        <sprite
          key={`ball-core-${idx}`}
          ref={(el) => {
            ballSpriteRefs.current[idx] = el;
          }}
          visible={false}
        >
          <spriteMaterial map={assets.ball} transparent depthWrite={false} />
        </sprite>
      ))}

      <instancedMesh ref={ballGlassShellRef} args={[undefined, undefined, MAX_BALL_INSTANCES]} castShadow>
        <sphereGeometry args={[1, 28, 28]} />
        <meshPhysicalMaterial
          transmission={useTransmission ? 0.88 : 0}
          transparent={!useTransmission}
          opacity={useTransmission ? 1.0 : 0.25}
          ior={1.54}
          thickness={0.75}
          dispersion={useTransmission ? 0.45 : 0}
          roughness={0.02}
          metalness={0.0}
          specularIntensity={1.0}
          clearcoat={1.0}
          clearcoatRoughness={0.02}
          envMapIntensity={3.0}
          depthWrite={false}
        />
      </instancedMesh>

      {Array.from({ length: MAX_BALL_INSTANCES }).map((_, idx) => (
        <sprite
          key={`ball-corona-${idx}`}
          ref={(el) => {
            ballCoronaRefs.current[idx] = el;
          }}
          visible={false}
        >
          <spriteMaterial
            map={coronaTex ?? undefined}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
      ))}

      <instancedMesh ref={trailMeshRef} args={[undefined, undefined, MAX_TRAIL_INSTANCES]}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshBasicMaterial transparent opacity={0.48} blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>

      {/* Pooled Collision Contact Flashes */}
      {Array.from({ length: MAX_FLASH_RENDER }).map((_, idx) => (
        <sprite
          key={`flash-${idx}`}
          ref={(el) => {
            contactFlashRefs.current[idx] = el;
          }}
          visible={false}
        >
          <spriteMaterial
            map={flashTex ?? undefined}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
      ))}

      {/* Pooled Energy Ripples */}
      <instancedMesh ref={rippleMeshRef} args={[undefined, undefined, MAX_RIPPLE_RENDER]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={rippleTex ?? undefined}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Pooled Facet Reflection Sweeps */}
      <instancedMesh ref={sweepMeshRef} args={[undefined, undefined, MAX_SWEEP_RENDER]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={sweepTex ?? undefined}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Object-Pooled Triangular/Polygon Shattered Crystal & Stone Fragments */}
      <instancedMesh ref={shardMeshRef} args={[shardGeo, undefined, MAX_SHARD_RENDER]}>
        <meshPhysicalMaterial
          ref={shardMatRef}
          roughness={0.05}
          metalness={0.0}
          clearcoat={1.0}
          ior={1.52}
          emissive="#ffffff"
          emissiveIntensity={0.32}
          transparent
          opacity={0.86}
          envMapIntensity={2.8}
          flatShading
        />
      </instancedMesh>

      {/* Short-Lived Specular Diamond Sparkle Glints */}
      <instancedMesh ref={sparkleMeshRef} args={[undefined, undefined, 400]}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>

      {/* Subtle Dust Particles */}
      <instancedMesh ref={particleMeshRef} args={[undefined, undefined, MAX_PARTICLE_RENDER]}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial transparent opacity={0.82} blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>

      {/* Distinct Power-Ups with 3D Silhouettes + Holographic Labels */}
      <PowerUpVisuals engine={engine} />

      {/* Projectiles */}
      <instancedMesh ref={projMeshRef} args={[undefined, undefined, MAX_PROJ_INSTANCES]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial />
      </instancedMesh>

      {/* Shockwaves */}
      <instancedMesh ref={shockwaveMeshRef} args={[undefined, undefined, MAX_SHOCKWAVE_RENDER]}>
        <ringGeometry args={[0.82, 1.0, 28]} />
        <meshBasicMaterial side={THREE.DoubleSide} transparent opacity={0.82} blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>

      {/* Hazard Zones */}
      <instancedMesh ref={hazardMeshRef} args={[undefined, undefined, MAX_HAZARD_RENDER]}>
        <ringGeometry args={[0.35, 1.0, 24]} />
        <meshBasicMaterial side={THREE.DoubleSide} transparent opacity={0.5} />
      </instancedMesh>

      {/* Destructible Pylon Sprites (pure brushed-titanium + sapphire core) */}
      <instancedMesh ref={pillarShadowRef} args={[undefined, undefined, 16]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.48} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={pillarMeshRef} args={[undefined, undefined, 16]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={assets.pylonNode}
          transparent
          alphaTest={0.04}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}
