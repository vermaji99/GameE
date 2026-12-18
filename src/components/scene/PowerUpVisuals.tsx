import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { POWERUP_CONFIGS, POWERUP_LIST } from '../../config/powerups';
import { GameEngine } from '../../game/engine/GameEngine';
import { PowerUpTypeId } from '../../game/types';

interface Props {
  engine: GameEngine;
}

const POOL_SIZE = 16;

function createPowerUpBadgeTexture(label: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 96);

    // Glassy pill backdrop
    ctx.fillStyle = 'rgba(6, 12, 28, 0.86)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(14, 16, 228, 64, 32);
    ctx.fill();
    ctx.stroke();

    // Inner subtle highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.roundRect(20, 20, 216, 26, 20);
    ctx.fill();

    // Crisp label
    ctx.font = '800 30px Inter, Segoe UI, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, 128, 50);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getGlyphShape(type: PowerUpTypeId): 'spheres' | 'cross' | 'bar' | 'bolt' | 'shield' | 'ring' | 'star' | 'hourglass' | 'diamond' {
  switch (type) {
    case 'multi_ball':
      return 'spheres';
    case 'extra_life':
      return 'cross';
    case 'paddle_expand':
      return 'bar';
    case 'speed_boost':
    case 'laser_attack':
      return 'bolt';
    case 'energy_shield':
    case 'invincibility':
      return 'shield';
    case 'magnet_mode':
    case 'gravity_control':
      return 'ring';
    case 'ghost_ball':
      return 'diamond';
    case 'explosive_ball':
      return 'star';
    case 'slow_motion':
    case 'time_rewind':
      return 'hourglass';
    case 'score_multiplier':
      return 'diamond';
  }
}

export function PowerUpVisuals({ engine }: Props) {
  const slotRefs = useRef<Array<THREE.Group | null>>([]);
  const coreRefs = useRef<Array<THREE.Mesh | null>>([]);
  const shellRefs = useRef<Array<THREE.Mesh | null>>([]);
  const ringRefs = useRef<Array<THREE.Mesh | null>>([]);
  const spriteRefs = useRef<Array<THREE.Sprite | null>>([]);

  const badgeTextures = useMemo(() => {
    const map = {} as Record<PowerUpTypeId, THREE.CanvasTexture>;
    if (typeof document !== 'undefined') {
      for (const cfg of POWERUP_LIST) {
        map[cfg.id] = createPowerUpBadgeTexture(cfg.shortLabel, cfg.color);
      }
    }
    return map;
  }, []);

  useEffect(() => {
    return () => {
      Object.values(badgeTextures).forEach((tex) => tex?.dispose());
    };
  }, [badgeTextures]);

  const geometries = useMemo(() => {
    return {
      spheres: new THREE.IcosahedronGeometry(0.24, 1),
      cross: new THREE.OctahedronGeometry(0.27, 0),
      bar: new THREE.BoxGeometry(0.56, 0.16, 0.2),
      bolt: new THREE.ConeGeometry(0.22, 0.52, 4),
      shield: new THREE.CylinderGeometry(0.28, 0.22, 0.34, 6),
      ring: new THREE.TorusGeometry(0.24, 0.08, 10, 22),
      star: new THREE.DodecahedronGeometry(0.26, 0),
      hourglass: new THREE.ConeGeometry(0.24, 0.48, 8),
      diamond: new THREE.OctahedronGeometry(0.28, 0),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [geometries]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const drops = engine.powerUps.drops;

    for (let i = 0; i < POOL_SIZE; i++) {
      const slot = slotRefs.current[i];
      if (!slot) continue;

      const drop = drops[i];
      if (!drop || !drop.alive) {
        slot.visible = false;
        continue;
      }

      slot.visible = true;
      slot.position.set(drop.x, drop.y + 0.12 + Math.sin(t * 5 + drop.id) * 0.11, drop.z);

      const cfg = POWERUP_CONFIGS[drop.type];
      const glyph = getGlyphShape(drop.type);

      const core = coreRefs.current[i];
      if (core) {
        if (core.geometry !== geometries[glyph]) {
          core.geometry = geometries[glyph];
        }
        core.rotation.set(t * 2.1, t * 2.8, 0);
        const cMat = core.material as THREE.MeshStandardMaterial;
        cMat.color.set(cfg.color);
        cMat.emissive.set(cfg.color);
      }

      const shell = shellRefs.current[i];
      if (shell) {
        const sMat = shell.material as THREE.MeshPhysicalMaterial;
        sMat.color.set('#ffffff');
        sMat.emissive.set(cfg.color);
      }

      const ring = ringRefs.current[i];
      if (ring) {
        ring.rotation.set(Math.PI / 2 + Math.sin(t * 3 + i) * 0.3, t * 2.5, 0);
        const rMat = ring.material as THREE.MeshBasicMaterial;
        rMat.color.set(cfg.color);
      }

      const sprite = spriteRefs.current[i];
      if (sprite) {
        const spMat = sprite.material as THREE.SpriteMaterial;
        const tex = badgeTextures[drop.type];
        if (tex && spMat.map !== tex) {
          spMat.map = tex;
          spMat.needsUpdate = true;
        }
      }
    }
  });

  return (
    <group>
      {Array.from({ length: POOL_SIZE }).map((_, idx) => (
        <group
          key={idx}
          ref={(el) => {
            slotRefs.current[idx] = el;
          }}
          visible={false}
        >
          {/* Distinct Inner 3D Core Icon */}
          <mesh
            ref={(el) => {
              coreRefs.current[idx] = el;
            }}
            geometry={geometries.diamond}
          >
            <meshStandardMaterial
              color="#00e5ff"
              emissive="#00e5ff"
              emissiveIntensity={1.45}
              metalness={0.5}
              roughness={0.15}
            />
          </mesh>

          {/* Outer Glassy Capsule Sphere */}
          <mesh
            ref={(el) => {
              shellRefs.current[idx] = el;
            }}
          >
            <sphereGeometry args={[0.46, 18, 18]} />
            <meshPhysicalMaterial
              color="#ffffff"
              emissive="#00e5ff"
              emissiveIntensity={0.25}
              transparent
              opacity={0.34}
              roughness={0.05}
              metalness={0.1}
              clearcoat={1.0}
              clearcoatRoughness={0.05}
              ior={1.5}
            />
          </mesh>

          {/* Orbiting Neon Ring */}
          <mesh
            ref={(el) => {
              ringRefs.current[idx] = el;
            }}
          >
            <torusGeometry args={[0.54, 0.035, 8, 28]} />
            <meshBasicMaterial color="#00e5ff" transparent opacity={0.85} />
          </mesh>

          {/* Floating Holographic Label Badge */}
          <sprite
            ref={(el) => {
              spriteRefs.current[idx] = el;
            }}
            position={[0, 0.55, -0.82]}
            scale={[1.85, 0.68, 1]}
          >
            <spriteMaterial transparent depthWrite={false} />
          </sprite>
        </group>
      ))}
    </group>
  );
}
