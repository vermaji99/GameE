import * as THREE from 'three';

export function applyInstancedEmissiveTint(mat: THREE.Material): void {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       totalEmissiveRadiance *= diffuseColor.rgb;`
    );
  };
  mat.customProgramCacheKey = () => 'instanced-emissive-tint-v1';
}

/**
 * Adds subtle physically-motivated Fresnel edge highlights & crystal internal sheen
 * to instanced MeshPhysicalMaterial without turning glass into flat opaque neon.
 */
export function applyDiamondFresnelShader(mat: THREE.Material): void {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float diamondFresnel = pow(1.0 - clamp(abs(dot(geometryNormal, geometryViewDir)), 0.0, 1.0), 3.4);
       outgoingLight += mix(diffuseColor.rgb, vec3(1.0), 0.62) * diamondFresnel * 0.68;
       #include <opaque_fragment>`
    );
  };
  mat.customProgramCacheKey = () => 'diamond-fresnel-v2';
}

/**
 * High-contrast luxury studio HDR environment map for razor-sharp diamond facets,
 * glass refraction, and chrome metallic reflections.
 */
export function createProceduralEnvMap(gl: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(gl);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#020308');

  const panels: Array<{
    pos: [number, number, number];
    rot?: [number, number, number];
    scale: [number, number, number];
    color: string;
    intensity: number;
  }> = [
    // Main overhead crisp white studio softbox strip
    { pos: [0, 14, 4], scale: [26, 0.8, 6], color: '#ffffff', intensity: 11.0 },
    // Secondary angled studio softbox
    { pos: [0, 11, 14], rot: [0.45, 0, 0], scale: [22, 0.8, 3.5], color: '#eef9ff', intensity: 8.5 },
    // Left cool aquamarine rim strip
    { pos: [-15, 6, 4], scale: [0.8, 16, 12], color: '#b8f2ff', intensity: 6.5 },
    // Right amethyst-white rim strip
    { pos: [15, 6, 4], scale: [0.8, 16, 12], color: '#f0d6ff', intensity: 6.5 },
    // Lower warm studio bounce strip
    { pos: [0, -10, 8], scale: [22, 0.8, 8], color: '#ffd9b3', intensity: 4.0 },
    // Back cosmic fill
    { pos: [0, 6, -15], scale: [26, 12, 0.8], color: '#3b66cc', intensity: 3.2 },
    // Pinpoint diamond scintillation glints
    { pos: [-8, 12, 10], scale: [1.4, 1.4, 1.4], color: '#ffffff', intensity: 14.0 },
    { pos: [8, 12, 10], scale: [1.4, 1.4, 1.4], color: '#ffffff', intensity: 14.0 },
    { pos: [-10, 2, 12], scale: [1.2, 1.2, 1.2], color: '#d0f4ff', intensity: 10.0 },
    { pos: [10, 2, 12], scale: [1.2, 1.2, 1.2], color: '#ffe6ff', intensity: 10.0 },
  ];

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  for (const p of panels) {
    const m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(p.color).multiplyScalar(p.intensity),
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(boxGeo, m);
    mesh.position.set(...p.pos);
    if (p.rot) mesh.rotation.set(...p.rot);
    mesh.scale.set(...p.scale);
    envScene.add(mesh);
  }

  const rt = pmrem.fromScene(envScene, 0.025);
  boxGeo.dispose();
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.Material) {
      obj.material.dispose();
    }
  });
  pmrem.dispose();
  return rt.texture;
}

/**
 * Builds an authentic multi-step emerald/baguette diamond-cut 3D crystal geometry
 * normalized to 1x1x1 bounds with crisp flat-faceted normals so every chamfer
 * and diamond-cut corner catches light independently.
 */
export function createDiamondBrickGeometry(): THREE.BufferGeometry {
  // Helper to create an octagonal ring at given Y, half-width X, half-depth Z, corner chamfer c
  const ring = (y: number, hx: number, hz: number, cx: number, cz: number): Array<[number, number, number]> => [
    [-hx + cx, y, -hz],
    [hx - cx, y, -hz],
    [hx, y, -hz + cz],
    [hx, y, hz - cz],
    [hx - cx, y, hz],
    [-hx + cx, y, hz],
    [-hx, y, hz - cz],
    [-hx, y, -hz + cz],
  ];

  // 4-tier emerald-cut diamond cross-section:
  // 0: bottom pavilion table, 1: lower girdle, 2: upper girdle, 3: crown table
  const r0 = ring(-0.5, 0.36, 0.32, 0.08, 0.08);
  const r1 = ring(-0.18, 0.5, 0.48, 0.11, 0.11);
  const r2 = ring(0.18, 0.5, 0.48, 0.11, 0.11);
  const r3 = ring(0.5, 0.37, 0.34, 0.085, 0.085);

  const positions: number[] = [];
  const pushOutwardTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    outwardHint: [number, number, number]
  ) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const dot = nx * outwardHint[0] + ny * outwardHint[1] + nz * outwardHint[2];
    if (dot >= 0) {
      positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    } else {
      positions.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2]);
    }
  };

  const pushOutwardQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number]
  ) => {
    const cx = (a[0] + b[0] + c[0] + d[0]) * 0.25;
    const cy = (a[1] + b[1] + c[1] + d[1]) * 0.25;
    const cz = (a[2] + b[2] + c[2] + d[2]) * 0.25;
    pushOutwardTri(a, b, c, [cx, cy * 0.45, cz]);
    pushOutwardTri(a, c, d, [cx, cy * 0.45, cz]);
  };

  // Connect side rings (r0->r1, r1->r2, r2->r3) with guaranteed outward normals
  const rings = [r0, r1, r2, r3];
  for (let l = 0; l < rings.length - 1; l++) {
    const low = rings[l];
    const high = rings[l + 1];
    for (let i = 0; i < 8; i++) {
      const next = (i + 1) % 8;
      pushOutwardQuad(low[i], low[next], high[next], high[i]);
    }
  }

  // Top crown cap (r3) facing +Y
  const topCenter: [number, number, number] = [0, 0.5, 0];
  for (let i = 0; i < 8; i++) {
    const next = (i + 1) % 8;
    pushOutwardTri(topCenter, r3[next], r3[i], [0, 1, 0]);
  }

  // Bottom pavilion cap (r0) facing -Y
  const botCenter: [number, number, number] = [0, -0.5, 0];
  for (let i = 0; i < 8; i++) {
    const next = (i + 1) % 8;
    pushOutwardTri(botCenter, r0[i], r0[next], [0, -1, 0]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createCrystalMicroNormalTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, 256, 256);
    // Subtle precision facet polish gradients
    ctx.strokeStyle = '#9292ff';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * 256, Math.random() * 256);
      ctx.lineTo(Math.random() * 256, Math.random() * 256);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createBallCoronaTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 126);
    grad.addColorStop(0.0, 'rgba(0, 140, 255, 0.05)');
    grad.addColorStop(0.32, 'rgba(70, 210, 255, 0.25)');
    grad.addColorStop(0.44, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.56, 'rgba(110, 235, 255, 0.45)');
    grad.addColorStop(0.8, 'rgba(130, 80, 255, 0.12)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNebulaGlowTexture(innerHex: string, midHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
    grad.addColorStop(0, innerHex);
    grad.addColorStop(0.45, midHex);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
