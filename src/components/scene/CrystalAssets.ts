import * as THREE from 'three';
import {
  CRYSTAL_GEM_COLORS,
  CRYSTAL_GEM_IDS,
  CrystalGemId,
  resolveBrickCrystalGem,
  resolveBrickGemColor,
} from '../../config/crystalPalette';

export {
  CRYSTAL_GEM_COLORS,
  CRYSTAL_GEM_IDS,
  resolveBrickCrystalGem,
  resolveBrickGemColor,
};
export type { CrystalGemId };

export interface ArcadeTexturePack {
  crystals: Record<CrystalGemId, THREE.Texture>;
  ball: THREE.Texture;
  stick: THREE.Texture;
  bossTitan: THREE.Texture;
  pylonNode: THREE.Texture;
  topBarrier: THREE.Texture;
  rocks: [THREE.Texture, THREE.Texture, THREE.Texture];
}

let cachedCrystalTextures: Record<CrystalGemId, THREE.Texture> | null = null;
let cachedPack: ArcadeTexturePack | null = null;

function loadCrispTexture(loader: THREE.TextureLoader, url: string): THREE.Texture {
  const tex = loader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

export function preloadCrystalTextures(): Record<CrystalGemId, THREE.Texture> {
  if (cachedCrystalTextures) return cachedCrystalTextures;
  const loader = new THREE.TextureLoader();
  const map = {} as Record<CrystalGemId, THREE.Texture>;
  for (const id of CRYSTAL_GEM_IDS) {
    map[id] = loadCrispTexture(loader, `/assets/crystals/${id}.png`);
  }
  cachedCrystalTextures = map;
  return map;
}

export function preloadArcadeAssets(): ArcadeTexturePack {
  if (cachedPack) return cachedPack;
  const loader = new THREE.TextureLoader();
  cachedPack = {
    crystals: preloadCrystalTextures(),
    ball: loadCrispTexture(loader, '/assets/crystals/ball.png'),
    stick: loadCrispTexture(loader, '/assets/crystals/stick.png'),
    bossTitan: loadCrispTexture(loader, '/assets/crystals/boss-titan.png'),
    pylonNode: loadCrispTexture(loader, '/assets/crystals/pylon-node.png'),
    topBarrier: loadCrispTexture(loader, '/assets/crystals/top-barrier.png'),
    rocks: [
      loadCrispTexture(loader, '/assets/crystals/rock1.png'),
      loadCrispTexture(loader, '/assets/crystals/rock2.png'),
      loadCrispTexture(loader, '/assets/crystals/rock3.png'),
    ],
  };
  return cachedPack;
}

/**
 * Generates subtle internal stress fracture overlays for multi-hit damaged crystal bricks.
 * Stage 1: fine hairline internal stress line & tiny crack near corner.
 * Stage 2: branching crystalline fracture lines catching internal light.
 */
export function createCrystalCrackTexture(stage: 1 | 2): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 256);

    const drawCrackPath = (pts: number[], alpha: number, width: number) => {
      ctx.strokeStyle = `rgba(230, 248, 255, ${alpha})`;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(180, 235, 255, 0.85)';
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) {
        ctx.lineTo(pts[i], pts[i + 1]);
      }
      ctx.stroke();
    };

    // Subtle internal stress line (Stage 1 & 2)
    drawCrackPath([175, 195, 212, 148, 248, 126, 286, 86], stage === 1 ? 0.65 : 0.9, stage === 1 ? 2.2 : 3.0);
    drawCrackPath([212, 148, 185, 112, 165, 88], stage === 1 ? 0.45 : 0.78, stage === 1 ? 1.4 : 2.2);

    if (stage === 2) {
      drawCrackPath([248, 126, 305, 142, 358, 178, 392, 198], 0.88, 2.6);
      drawCrackPath([305, 142, 336, 98, 368, 56], 0.76, 2.0);
      drawCrackPath([248, 126, 224, 66, 204, 34], 0.72, 1.8);
      drawCrackPath([140, 175, 175, 195, 205, 224], 0.7, 1.8);
      // Tiny bright fracture node at impact center
      const grad = ctx.createRadialGradient(248, 126, 1, 248, 126, 26);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
      grad.addColorStop(1, 'rgba(200, 240, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(218, 96, 60, 60);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a sharp white-blue specular star flash for exact ball-to-crystal collision points.
 */
export function createContactFlashTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(128, 128, 2, 128, 128, 120);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.22, 'rgba(210, 245, 255, 0.9)');
    grad.addColorStop(0.5, 'rgba(110, 205, 255, 0.35)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Crisp 4-point optical specular flare rays
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const [rx, ry] of [
      [115, 6],
      [6, 115],
    ]) {
      ctx.beginPath();
      ctx.ellipse(128, 128, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a circular light-ripple texture for energy travelling through transparent glass.
 */
export function createEnergyRippleTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(128, 128, 42, 128, 128, 122);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    grad.addColorStop(0.55, 'rgba(180, 240, 255, 0.18)');
    grad.addColorStop(0.78, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.92, 'rgba(150, 230, 255, 0.45)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Diagonal moving specular sheen sweep texture for brick reflection response on impact.
 */
export function createFacetSweepTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 128);
    const grad = ctx.createLinearGradient(0, 0, 256, 128);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    grad.addColorStop(0.38, 'rgba(220, 245, 255, 0.12)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.62, 'rgba(220, 245, 255, 0.12)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an irregular triangular-wedge 3D crystal shard geometry for realistic broken glass.
 */
export function createCrystalShardGeometry(): THREE.BufferGeometry {
  const verts = new Float32Array([
    // Front wedge triangle
    -0.55, -0.35, 0.14,
     0.62, -0.18, 0.12,
     0.05,  0.65, 0.08,
    // Back wedge triangle
    -0.55, -0.35, -0.14,
     0.05,  0.65, -0.08,
     0.62, -0.18, -0.12,
    // Side bevel 1
    -0.55, -0.35,  0.14,
     0.05,  0.65,  0.08,
     0.05,  0.65, -0.08,
    -0.55, -0.35,  0.14,
     0.05,  0.65, -0.08,
    -0.55, -0.35, -0.14,
    // Side bevel 2
     0.62, -0.18,  0.12,
     0.05,  0.65, -0.08,
     0.05,  0.65,  0.08,
     0.62, -0.18,  0.12,
     0.62, -0.18, -0.12,
     0.05,  0.65, -0.08,
    // Bottom edge bevel
    -0.55, -0.35,  0.14,
    -0.55, -0.35, -0.14,
     0.62, -0.18, -0.12,
    -0.55, -0.35,  0.14,
     0.62, -0.18, -0.12,
     0.62, -0.18,  0.12,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}
