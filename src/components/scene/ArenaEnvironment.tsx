import { Stars } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  ARENA_DEPTH,
  ARENA_HALF_D,
  ARENA_WIDTH,
  QUALITY_PRESETS,
} from '../../config/constants';
import { ENVIRONMENT_CONFIGS } from '../../config/environments';
import { GameEngine } from '../../game/engine/GameEngine';
import { EnvironmentId, QualityPreset } from '../../game/types';
import { preloadArcadeAssets } from './CrystalAssets';
import { createNebulaGlowTexture, createProceduralEnvMap } from './VisualAssets';

interface Props {
  engine: GameEngine;
  environment: EnvironmentId;
  quality: QualityPreset;
  isMenu: boolean;
}

export function ArenaEnvironment({ engine, environment, quality, isMenu }: Props) {
  const env = ENVIRONMENT_CONFIGS[environment];
  const qCfg = QUALITY_PRESETS[quality];

  const assets = useMemo(() => preloadArcadeAssets(), []);
  const shieldBarRef = useRef<THREE.Mesh>(null);
  const envParticlesRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const particleSeeds = useMemo(() => {
    const arr: Array<{ x: number; y: number; z: number; spd: number; phase: number; scale: number }> = [];
    for (let i = 0; i < 220; i++) {
      arr.push({
        x: (Math.random() - 0.5) * 32,
        y: (Math.random() - 0.5) * 8,
        z: (Math.random() - 0.5) * 32,
        spd: 0.3 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
        scale: 0.03 + Math.random() * 0.065,
      });
    }
    return arr;
  }, []);

  // Soft volumetric caustic backlight behind the brick field (no grid lines).
  const causticBackTex = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#040814';
      ctx.fillRect(0, 0, 512, 512);

      // Soft volumetric radial backlight behind brick formation
      const rad = ctx.createRadialGradient(256, 175, 20, 256, 185, 250);
      rad.addColorStop(0, 'rgba(70, 170, 255, 0.28)');
      rad.addColorStop(0.55, 'rgba(130, 60, 255, 0.14)');
      rad.addColorStop(1, 'rgba(4, 8, 20, 0.0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, 512, 512);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      causticBackTex?.dispose();
    };
  }, [causticBackTex]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;

    if (shieldBarRef.current) {
      const active =
        !isMenu &&
        (engine.powerUps.buffs.shieldActive || engine.powerUps.buffs.invincibilityTimer > 0);
      shieldBarRef.current.visible = active;
      if (active) {
        const mat = shieldBarRef.current.material as THREE.MeshPhysicalMaterial;
        mat.opacity = 0.55 + 0.25 * Math.sin(t * 6);
      }
    }

    if (envParticlesRef.current) {
      const count = Math.min(Math.floor(qCfg.envParticles * 0.55), particleSeeds.length);
      for (let i = 0; i < count; i++) {
        const p = particleSeeds[i];
        dummy.position.set(
          p.x + Math.sin(t * p.spd + p.phase) * 0.65,
          p.y + Math.cos(t * p.spd * 0.7 + p.phase) * 0.55,
          p.z + Math.sin(t * p.spd * 0.5 + p.phase) * 0.65
        );
        dummy.scale.setScalar(p.scale);
        dummy.rotation.set(t * p.spd, t * 0.5, 0);
        dummy.updateMatrix();
        envParticlesRef.current.setMatrixAt(i, dummy.matrix);
      }
      envParticlesRef.current.count = count;
      envParticlesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Subtle translucent obsidian backplate — the cosmic background shows straight through */}
      <mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={qCfg.shadows}>
        <planeGeometry args={[ARENA_WIDTH, ARENA_DEPTH]} />
        <meshStandardMaterial
          map={causticBackTex ?? undefined}
          emissiveMap={causticBackTex ?? undefined}
          emissive="#3888ff"
          emissiveIntensity={0.22}
          roughness={0.18}
          metalness={0.8}
          transparent
          opacity={0.32}
        />
      </mesh>

      {/* Subtle Cosmic Micro-Dust */}
      <instancedMesh ref={envParticlesRef} args={[undefined, undefined, 220]}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color={env.particleColor} transparent opacity={0.45} />
      </instancedMesh>

      {/* Clean Minimalist Top Horizon Containment Rail (2D Sprite) */}
      <mesh position={[0, 0.36, -ARENA_HALF_D - 0.18]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[ARENA_WIDTH + 0.8, 0.72]} />
        <meshBasicMaterial
          map={assets.topBarrier}
          transparent
          alphaTest={0.04}
          toneMapped={false}
        />
      </mesh>

      {/* Bottom Glassy Safety Energy Shield */}
      <mesh ref={shieldBarRef} position={[0, 0.42, ARENA_HALF_D - 0.7]} visible={false}>
        <boxGeometry args={[ARENA_WIDTH - 0.3, 0.38, 0.22]} />
        <meshPhysicalMaterial
          color="#7bf1ff"
          emissive="#00e5ff"
          emissiveIntensity={1.4}
          transparent
          opacity={0.6}
          roughness={0.04}
          clearcoat={1.0}
        />
      </mesh>
    </group>
  );
}

export function WorldStageBackdrop({
  environment,
  quality,
}: {
  environment: EnvironmentId;
  quality: QualityPreset;
}) {
  const env = ENVIRONMENT_CONFIGS[environment];
  const qCfg = QUALITY_PRESETS[quality];
  const { gl, scene } = useThree();

  // Procedural HDR studio PMREM environment map for crisp diamond facet highlights
  useEffect(() => {
    const envTex = createProceduralEnvMap(gl);
    scene.environment = envTex;
    return () => {
      if (scene.environment === envTex) {
        scene.environment = null;
      }
      envTex.dispose();
    };
  }, [gl, scene]);

  const nebulaBlue = useMemo(
    () => createNebulaGlowTexture('rgba(0, 145, 255, 0.3)', 'rgba(25, 20, 90, 0.12)'),
    []
  );
  const nebulaPurple = useMemo(
    () => createNebulaGlowTexture('rgba(155, 50, 255, 0.28)', 'rgba(65, 10, 90, 0.12)'),
    []
  );

  // Premium cosmic galaxy backdrop (planet horizon, nebulae, asteroids, deep space depth).
  const galaxyTex = useMemo(() => {
    const tex = new THREE.TextureLoader().load('/assets/environment/galaxy-backdrop.jpg');
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  }, []);

  // Tint the backdrop toward each sector's primary hue so themes stay distinct.
  const backdropTint = useMemo(
    () => new THREE.Color(env.primaryColor).lerp(new THREE.Color('#ffffff'), 0.72),
    [env.primaryColor]
  );

  useEffect(() => {
    return () => {
      nebulaBlue?.dispose();
      nebulaPurple?.dispose();
      galaxyTex.dispose();
    };
  }, [nebulaBlue, nebulaPurple, galaxyTex]);

  return (
    <group>
      <color attach="background" args={[env.skyTop]} />
      <fog attach="fog" args={[env.fogColor, 52, 130]} />

      {/* Cosmic Galaxy Backdrop Plane — deep space depth behind the arena */}
      <mesh position={[0, 13, -40]} renderOrder={-10}>
        <planeGeometry args={[150, 79]} />
        <meshBasicMaterial
          map={galaxyTex}
          color={backdropTint}
          transparent
          opacity={0.9}
          fog={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Studio + Colored Arena Bounce Lighting for Diamond Cut Facets */}
      <ambientLight intensity={0.48} color={env.ambientColor} />
      <hemisphereLight args={['#e6f6ff', '#16082e', 0.95]} />
      <directionalLight
        position={[6, 22, 22]}
        intensity={1.85}
        color="#ffffff"
        castShadow={qCfg.shadows}
      />
      <directionalLight position={[-12, 18, 16]} intensity={0.95} color="#cceeff" />
      <pointLight position={[-14, 15, 3]} intensity={24} distance={48} color={env.primaryColor} />
      <pointLight position={[14, 15, 3]} intensity={22} distance={48} color={env.secondaryColor} />
      <pointLight position={[0, 18, -5]} intensity={20} distance={40} color="#66b3ff" />

      {/* Deep Starry Cosmic Backdrop */}
      <Stars
        radius={58}
        depth={40}
        count={quality === 'LOW' ? 600 : 1800}
        factor={3.2}
        saturation={0.6}
        fade
        speed={0.45}
      />

      {/* Atmospheric Nebula Clouds Behind Brick Wall */}
      <sprite position={[-12, 14, -14]} scale={[26, 18, 1]}>
        <spriteMaterial
          map={nebulaBlue ?? undefined}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
      <sprite position={[12, 11, -12]} scale={[28, 18, 1]}>
        <spriteMaterial
          map={nebulaPurple ?? undefined}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
    </group>
  );
}
