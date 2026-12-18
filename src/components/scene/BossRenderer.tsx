import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GameEngine } from '../../game/engine/GameEngine';
import { preloadArcadeAssets } from './CrystalAssets';
import { createBallCoronaTexture } from './VisualAssets';

interface Props {
  engine: GameEngine;
  visualScaleXRef: React.MutableRefObject<number>;
}

const BOSS_TINTS: Record<string, string> = {
  iron_titan: '#ffffff',
  void_master: '#d4b3ff',
  brick_queen: '#b8ffd6',
  the_destroyer: '#ffc299',
  apocalypse_core: '#ffe699',
};

export function BossRenderer({ engine, visualScaleXRef }: Props) {
  const assets = useMemo(() => preloadArcadeAssets(), []);
  const coronaTex = useMemo(() => createBallCoronaTexture(), []);

  const groupRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const spriteRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const shieldAuraRef = useRef<THREE.Mesh>(null);
  const weakPointRef = useRef<THREE.Sprite>(null);
  const weakPointHaloRef = useRef<THREE.Sprite>(null);

  const tmpColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    return () => {
      coronaTex?.dispose();
    };
  }, [coronaTex]);

  useFrame((state) => {
    const boss = engine.bossManager.boss;
    if (!groupRef.current) return;

    if (!boss || (!boss.alive && boss.defeatedSequenceTimer <= 0)) {
      groupRef.current.visible = false;
      return;
    }

    const t = state.clock.elapsedTime;
    const invScaleX = 1 / Math.max(1, visualScaleXRef.current);
    const tint = BOSS_TINTS[boss.id] ?? '#ffffff';
    const isHit = boss.hitFlash > 0.2;

    groupRef.current.visible = true;

    const shakeOffset = !boss.alive ? (Math.random() - 0.5) * 0.45 : 0;
    const hoverZ = Math.sin(t * 2.2) * 0.08;
    groupRef.current.position.set(boss.x + shakeOffset, 0.9, boss.z + hoverZ + shakeOffset);

    // Sleek 2D warship sprite matched to boss dimensions (1024x242 native ratio ~ 4.23:1)
    const spriteW = Math.max(boss.width * 1.18, boss.depth * 3.8 * invScaleX);
    const spriteD = spriteW / (4.23 * Math.max(1, visualScaleXRef.current));

    if (spriteRef.current) {
      spriteRef.current.scale.set(spriteW, Math.max(boss.depth * 1.28, spriteD), 1);
      const mat = spriteRef.current.material as THREE.MeshBasicMaterial;
      if (isHit) {
        mat.color.set('#ffffff').multiplyScalar(1.6);
      } else if (boss.telegraphing) {
        mat.color.set('#ff6b8b').multiplyScalar(1.25);
      } else {
        mat.color.set(tint);
      }
    }

    if (shadowRef.current) {
      shadowRef.current.scale.set(spriteW * 0.95, Math.max(boss.depth * 1.25, spriteD) * 1.05, 1);
    }

    if (glowRef.current) {
      glowRef.current.scale.set(spriteW * 1.2, Math.max(boss.depth * 1.6, spriteD * 1.45), 1);
      const gMat = glowRef.current.material as THREE.MeshBasicMaterial;
      gMat.color.set(boss.telegraphing ? '#ff2a6d' : '#00d8ff');
      gMat.opacity = boss.telegraphing ? 0.34 + 0.14 * Math.sin(t * 14) : 0.16 + 0.04 * Math.sin(t * 3);
    }

    if (shieldAuraRef.current) {
      const hasShield = boss.shieldActive && boss.shieldHp > 0;
      shieldAuraRef.current.visible = hasShield;
      if (hasShield) {
        shieldAuraRef.current.scale.set(
          spriteW * 1.12,
          Math.max(boss.depth * 1.55, spriteD * 1.45),
          1
        );
        const sMat = shieldAuraRef.current.material as THREE.MeshBasicMaterial;
        sMat.opacity = 0.28 + 0.09 * Math.sin(t * 5);
      }
    }

    if (weakPointRef.current && weakPointHaloRef.current) {
      const wx = boss.weakPointX - boss.x;
      const wz = boss.weakPointZ - boss.z;
      const pulse = 0.62 + 0.1 * Math.sin(t * 7);
      weakPointRef.current.position.set(wx, 0.22, wz);
      weakPointRef.current.scale.set(pulse * invScaleX, pulse, 1);
      const wMat = weakPointRef.current.material as THREE.SpriteMaterial;
      wMat.color.set(tmpColor.set('#ffd700'));

      weakPointHaloRef.current.position.set(wx, 0.2, wz);
      weakPointHaloRef.current.scale.set(pulse * 2.1 * invScaleX, pulse * 2.1, 1);
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      {/* Soft shadow beneath boss sprite */}
      <mesh ref={shadowRef} position={[0, -0.2, 0.12]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.48} depthWrite={false} />
      </mesh>

      {/* Subtle ambient plasma halo behind boss */}
      <mesh ref={glowRef} position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={coronaTex ?? undefined}
          transparent
          opacity={0.18}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Pure AAA High-Res Boss Warship Sprite */}
      <mesh ref={spriteRef} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={assets.bossTitan}
          transparent
          alphaTest={0.04}
          toneMapped={false}
        />
      </mesh>

      {/* Clean translucent energy shield aura (no wireframes) */}
      <mesh
        ref={shieldAuraRef}
        position={[0, 0.08, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={coronaTex ?? undefined}
          color="#38bdf8"
          transparent
          opacity={0.32}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Clean crystalline weak-point target node */}
      <sprite ref={weakPointHaloRef}>
        <spriteMaterial
          map={coronaTex ?? undefined}
          color="#ffd700"
          transparent
          opacity={0.55}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
      <sprite ref={weakPointRef}>
        <spriteMaterial map={assets.ball} color="#ffd700" transparent depthWrite={false} />
      </sprite>
    </group>
  );
}
