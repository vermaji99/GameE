import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { ARENA_HALF_W, PADDLE_Y, PADDLE_Z, QUALITY_PRESETS } from '../../config/constants';
import { GameEngine } from '../../game/engine/GameEngine';
import { getGameEngine, useGameStore } from '../../store/useGameStore';
import { ArenaEnvironment, WorldStageBackdrop } from './ArenaEnvironment';
import { BossRenderer } from './BossRenderer';
import { EntityRenderers } from './EntityRenderers';

// Classic brick-breaker framing: the playfield stands upright directly in front of the
// viewer (front view). Instead of the old tilted down-view we rotate the arena group a
// full 90° so the brick wall faces the camera head-on with no receding perspective.
const ARENA_TILT_X = Math.PI / 2;
const ARENA_OFFSET_Y = 0;
// World-space depth of the paddle after the group rotation (used for camera framing).
const PADDLE_WORLD_Z =
  PADDLE_Y * Math.sin(ARENA_TILT_X) + PADDLE_Z * Math.cos(ARENA_TILT_X);
const CAMERA_Y = -1.5;
const CAMERA_Z = 37;

function SceneController({
  engine,
  isMenu,
  paddleScaleFactorRef,
  visualScaleXRef,
}: {
  engine: GameEngine;
  isMenu: boolean;
  paddleScaleFactorRef: React.MutableRefObject<number>;
  visualScaleXRef: React.MutableRefObject<number>;
}) {
  const arenaGroupRef = useRef<THREE.Group>(null);
  const { camera, size } = useThree();

  useFrame((state, delta) => {
    if (!isMenu) {
      engine.update(delta);
    }

    const aspect = size.width / Math.max(1, size.height);
    const cam = camera as THREE.PerspectiveCamera;
    const portraitExtraDist = aspect < 1.15 ? (1.15 - aspect) * 24 : 0;

    if (isMenu) {
      const t = state.clock.elapsedTime;
      cam.position.set(
        Math.sin(t * 0.22) * 3.0,
        CAMERA_Y + portraitExtraDist * 0.14,
        CAMERA_Z + portraitExtraDist * 0.7
      );
      cam.lookAt(0, CAMERA_Y, 0);
    } else {
      const shakeX = (Math.random() - 0.5) * engine.effects.screenShake * 0.45;
      const shakeY = (Math.random() - 0.5) * engine.effects.screenShake * 0.45;
      cam.position.set(
        shakeX,
        CAMERA_Y + portraitExtraDist * 0.14 + shakeY,
        CAMERA_Z + portraitExtraDist * 0.7
      );
      cam.lookAt(0, CAMERA_Y, 0);
    }

    // Stretch the arena horizontally so the brick wall spans the full screen width
    // (no empty side gutters / borders). Bricks stretch, while balls, rocks and all
    // effects counter-scale via visualScaleXRef so they stay geometrically round.
    const distToPaddle = Math.max(8, cam.position.z - PADDLE_WORLD_Z);
    const halfFovRad = (cam.fov * Math.PI) / 360;
    const visibleHalfW = distToPaddle * Math.tan(halfFovRad) * aspect;
    const brickFieldHalfW = ARENA_HALF_W - 0.6;
    const visualScaleX =
      aspect > 1.05 ? Math.min(3.0, Math.max(1.0, (visibleHalfW * 0.94) / brickFieldHalfW)) : 1.0;
    visualScaleXRef.current = visualScaleX;

    // Keep the pointer scale close to 1:1 so small mouse moves never yank the paddle
    // to the edges and snap it back to centre.
    const scaledArenaHalfW = (ARENA_HALF_W - 1.4) * visualScaleX;
    paddleScaleFactorRef.current = Math.min(1.05, Math.max(0.9, visibleHalfW / Math.max(1, scaledArenaHalfW)));

    if (arenaGroupRef.current) {
      arenaGroupRef.current.scale.set(visualScaleX, 1, 1);
      arenaGroupRef.current.rotation.set(
        ARENA_TILT_X,
        0,
        isMenu ? 0 : engine.arenaRotationCurrent
      );
    }
  });

  const env = isMenu ? 'cyber_city' : engine.currentLevel.environment;
  const quality = useGameStore((s) => s.saveData.settings.quality);

  return (
    <>
      <WorldStageBackdrop environment={env} quality={quality} />
      <group ref={arenaGroupRef} position={[0, ARENA_OFFSET_Y, 0]} rotation={[ARENA_TILT_X, 0, 0]}>
        <ArenaEnvironment engine={engine} environment={env} quality={quality} isMenu={isMenu} />
        {!isMenu && <EntityRenderers engine={engine} visualScaleXRef={visualScaleXRef} />}
        {!isMenu && <BossRenderer engine={engine} visualScaleXRef={visualScaleXRef} />}
      </group>
    </>
  );
}

export function GameCanvas() {
  const screen = useGameStore((s) => s.screen);
  const quality = useGameStore((s) => s.saveData.settings.quality);
  const engine = getGameEngine();
  const isMenu =
    screen !== 'PLAYING' &&
    screen !== 'PAUSED' &&
    screen !== 'VICTORY' &&
    screen !== 'GAME_OVER';

  const qCfg = QUALITY_PRESETS[quality];
  const containerRef = useRef<HTMLDivElement>(null);
  const paddleScaleFactorRef = useRef<number>(1.15);
  const visualScaleXRef = useRef<number>(1.0);

  useEffect(() => {
    engine.input.attach();
    return () => {
      engine.input.detach();
    };
  }, [engine]);

  // Pointer / touch steering. Listeners live on `window` so the paddle keeps tracking
  // even while the cursor is over HUD panels (otherwise it "sticks"), and events that
  // originate from interactive UI are ignored.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const steerTo = (clientX: number, target: EventTarget | null) => {
      if (useGameStore.getState().screen !== 'PLAYING') return;
      if (target instanceof Element && target.closest('button, a, input, select, textarea')) {
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const rawNorm = ((clientX - rect.left) / rect.width) * 2 - 1;
      engine.input.setPointerNormalizedX(rawNorm * paddleScaleFactorRef.current);
    };

    const onPointerMove = (e: PointerEvent) => steerTo(e.clientX, e.target);
    const onTouchStart = (e: TouchEvent) => {
      engine.input.touchActive = true;
      if (e.touches[0]) steerTo(e.touches[0].clientX, e.target);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) steerTo(e.touches[0].clientX, e.target);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, [engine]);

  const handleClick = () => {
    if (screen === 'PLAYING') {
      engine.launchBall();
    }
  };

  return (
    <div ref={containerRef} className="game-canvas-wrapper" onClick={handleClick}>
      <Canvas
        shadows={qCfg.shadows}
        dpr={qCfg.dpr}
        camera={{ position: [0, CAMERA_Y, CAMERA_Z], fov: 52, near: 0.5, far: 200 }}
        gl={{
          antialias: quality !== 'LOW',
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.12,
        }}
      >
        <SceneController
          engine={engine}
          isMenu={isMenu}
          paddleScaleFactorRef={paddleScaleFactorRef}
          visualScaleXRef={visualScaleXRef}
        />
        {qCfg.bloom && (
          <EffectComposer multisampling={0}>
            <Bloom
              intensity={qCfg.bloomIntensity * 0.55}
              luminanceThreshold={0.9}
              luminanceSmoothing={0.18}
              mipmapBlur
            />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
