import * as THREE from 'three';
import type { MonsterAiState } from '../game/monsterAi';

export interface HollowKeeperRig {
  group: THREE.Group;
  triangleCount: number;
  update: (elapsed: number, state: MonsterAiState) => void;
  dispose: () => void;
}

// ============================================================================
// DETERMINISTIC NOISE & MATH HELPERS
// ============================================================================

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hash2D(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x: number, y: number, seed: number, octaves = 4): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    v += amp * valueNoise2D(x * freq, y * freq, seed + i * 97);
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return v / norm;
}

/** Periodic horizontally in u [0,1) so wrapped limbs/torso have zero UV seam. */
function tileableFbmX(u: number, v: number, scale: number, seed: number, octaves = 4): number {
  const ang = u * Math.PI * 2;
  const cx = Math.cos(ang) * scale * 0.48 + 12;
  const cy = Math.sin(ang) * scale * 0.48 + 12;
  return fbm2D(cx + v * scale * 0.25, cy + v * scale, seed, octaves);
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function organicNoise3(x: number, y: number, z: number, seed = 0): number {
  return (
    Math.sin(x * 11.7 + y * 6.9 + seed) * 0.45 +
    Math.cos(y * 14.3 - z * 9.8 + seed * 1.7) * 0.35 +
    Math.sin(z * 19.1 + x * 8.4 - seed * 0.9) * 0.2
  );
}

// ============================================================================
// PROCEDURAL PBR TEXTURES (DARK MOTTLED OLIVE-ASH CORPSE SKIN + NORMAL MAP)
// ============================================================================

interface SkinPbrSuite {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Gritty dark necrotic corpse skin matching the reference screenshots:
 * - Cold olive-ash base (#646055) with deep bruised charcoal patches & filth
 * - Fine vertical tendon striations, leathery pores, branching dark veins
 * - Seamless horizontal UV wrapping (zero seam line on limbs/torso/skull)
 * - Tangent-space normal map computed directly from the heightfield
 */
function createCorpseSkinPbrSuite(
  seed: number,
  maxAnisotropy: number
): SkinPbrSuite {
  const size = 512;
  const heights = new Float32Array(size * size);

  const aCanvas = document.createElement('canvas');
  const nCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = nCanvas.width = rCanvas.width = size;
  aCanvas.height = nCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const nCtx = nCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  // Dark weathered olive-ash cadaver tone matching reference renders
  const baseR = 82;
  const baseG = 80;
  const baseB = 72;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const pIdx = y * size + x;
      const idx = pIdx * 4;

      const macro = tileableFbmX(u, v, 4.4, seed, 4);
      const mottle = tileableFbmX(u, v, 9.2, seed + 37, 3);
      // Very subtle smooth fascia grain (avoids rough tree-bark appearance)
      const fiber = tileableFbmX(u, v * 0.45, 9.0, seed + 83, 2);
      const pores = tileableFbmX(u, v, 28.0, seed + 149, 2);
      const crack = Math.abs(tileableFbmX(u, v, 11.5, seed + 211, 2) - 0.5);
      const crease = 1 - smoothstep(0.0, 0.055, crack);

      const heightVal =
        (fiber - 0.5) * 0.16 +
        (pores - 0.5) * 0.14 +
        (mottle - 0.5) * 0.24 -
        crease * 0.1;
      heights[pIdx] = heightVal;

      // Soft lividity mottling: bruised charcoal shadows & pale clammy ash highlights
      const bruisy = smoothstep(0.36, 0.88, macro);
      const grime = smoothstep(0.56, 0.94, tileableFbmX(u, v, 6.0, seed + 313, 3));
      const paleRidge = smoothstep(0.52, 0.9, mottle) * 0.24;
      const fiberDark = (0.5 - fiber) * 10;
      const poreDark = (0.5 - pores) * 7;

      let r = baseR - bruisy * 38 + paleRidge * 28 - fiberDark - poreDark - crease * 11;
      let g = baseG - bruisy * 36 + paleRidge * 26 - fiberDark - poreDark - crease * 10;
      let b = baseB - bruisy * 35 + paleRidge * 23 - fiberDark - poreDark - crease * 9;

      r *= 1 - grime * 0.34;
      g *= 1 - grime * 0.35;
      b *= 1 - grime * 0.36;

      // Subtle cold bruised plum discoloration
      const plum = smoothstep(0.7, 0.92, tileableFbmX(u, v, 3.8, seed + 457, 3));
      r = r * (1 - plum * 0.14) + plum * 30;
      g = g * (1 - plum * 0.32) + plum * 14;
      b = b * (1 - plum * 0.3) + plum * 16;

      aImg.data[idx] = Math.max(12, Math.min(205, r));
      aImg.data[idx + 1] = Math.max(12, Math.min(202, g));
      aImg.data[idx + 2] = Math.max(12, Math.min(194, b));
      aImg.data[idx + 3] = 255;

      // Slightly clammy smooth skin sheen on raised curves, matte in soft shadows
      const roughVal = Math.max(
        98,
        Math.min(238, 174 + grime * 28 - (mottle - 0.5) * 38 - paleRidge * 30 + crease * 14)
      );
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Faint subcutaneous dark veins (delicate, organic, never harsh scribbles)
  const rand = makeRng(seed + 701);
  for (let i = 0; i < 48; i++) {
    let vx = size * (0.06 + rand() * 0.88);
    let vy = rand() * size;
    let ang = rand() * Math.PI * 2;
    const steps = 10 + Math.floor(rand() * 18);
    aCtx.strokeStyle = rand() > 0.35 ? 'rgba(20, 18, 17, 0.24)' : 'rgba(52, 16, 15, 0.2)';
    aCtx.lineWidth = 0.6 + rand() * 1.2;
    aCtx.lineCap = 'round';
    aCtx.beginPath();
    aCtx.moveTo(vx, vy);
    for (let s = 0; s < steps; s++) {
      ang += (rand() - 0.5) * 0.78;
      vx += Math.cos(ang) * (7 + rand() * 12);
      vy += Math.sin(ang) * (7 + rand() * 12);
      aCtx.lineTo(vx, vy);
      const ix = ((Math.round(vx) % size) + size) % size;
      const iy = ((Math.round(vy) % size) + size) % size;
      heights[iy * size + ix] += 0.06;
    }
    aCtx.stroke();
  }

  // Soft mottled smudges for aged necrotic depth without scratchy bark lines
  for (let i = 0; i < 24; i++) {
    const sx = size * rand();
    const sy = size * rand();
    const rad = 18 + rand() * 44;
    const g = aCtx.createRadialGradient(sx, sy, 0, sx, sy, rad);
    if (rand() > 0.45) {
      g.addColorStop(0, 'rgba(18, 17, 16, 0.22)');
    } else {
      g.addColorStop(0, 'rgba(148, 144, 134, 0.12)');
    }
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    aCtx.fillStyle = g;
    aCtx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
  }

  // Gentle tangent-space normal map so skin reads taut & leathery instead of tree bark
  const nImg = nCtx.createImageData(size, size);
  const strength = 1.1;
  for (let y = 0; y < size; y++) {
    const yUp = (y - 1 + size) % size;
    const yDn = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xLt = (x - 1 + size) % size;
      const xRt = (x + 1) % size;
      const hL = heights[y * size + xLt];
      const hR = heights[y * size + xRt];
      const hU = heights[yUp * size + x];
      const hD = heights[yDn * size + x];
      const nx = (hL - hR) * strength;
      const ny = (hU - hD) * strength;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const finalize = (c: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = Math.min(8, maxAnisotropy);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: finalize(aCanvas, true),
    normalMap: finalize(nCanvas, false),
    roughnessMap: finalize(rCanvas, false),
  };
}

function createPinprickEyeHaloTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 240, 225, 1.0)');
  g.addColorStop(0.08, 'rgba(255, 58, 30, 0.94)');
  g.addColorStop(0.24, 'rgba(185, 14, 10, 0.45)');
  g.addColorStop(0.55, 'rgba(90, 4, 4, 0.12)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
  g.addColorStop(0.55, 'rgba(0, 0, 0, 0.55)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// CUSTOM ORGANIC LOFTED MESH BUILDERS
// ============================================================================

interface LoftRing {
  cx: number;
  cy: number;
  cz: number;
  rx: number;
  rz: number;
  v: number;
  mod?: (ang: number, px: number, py: number, pz: number, v: number) => {
    dx?: number;
    dy?: number;
    dz?: number;
    rScale?: number;
    color?: [number, number, number];
  };
}

function buildOrganicLoft(
  rings: LoftRing[],
  radialSegs: number,
  uvRepeatY = 1,
  defaultColor: [number, number, number] = [0.68, 0.66, 0.6],
  capTop = true,
  capBottom = true
): THREE.BufferGeometry {
  const numRings = rings.length;
  const cols = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < numRings; r++) {
    const ring = rings[r];
    for (let c = 0; c <= radialSegs; c++) {
      const u = c / radialSegs;
      const ang = u * Math.PI * 2;
      const sinA = Math.sin(ang + Math.PI);
      const cosA = Math.cos(ang + Math.PI);
      let px = sinA * ring.rx;
      let py = 0;
      let pz = cosA * ring.rz;
      let col: [number, number, number] = defaultColor;

      if (ring.mod) {
        const m = ring.mod(ang + Math.PI, px, ring.cy, pz, ring.v);
        if (m.rScale !== undefined) {
          px *= m.rScale;
          pz *= m.rScale;
        }
        if (m.dx) px += m.dx;
        if (m.dy) py += m.dy;
        if (m.dz) pz += m.dz;
        if (m.color) col = m.color;
      }

      positions.push(ring.cx + px, ring.cy + py, ring.cz + pz);
      uvs.push(u, ring.v * uvRepeatY);
      colors.push(col[0], col[1], col[2]);
    }
  }

  for (let r = 0; r < numRings - 1; r++) {
    for (let c = 0; c < radialSegs; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  if (capBottom && rings.length > 0) {
    const bRing = rings[0];
    const centerIdx = positions.length / 3;
    positions.push(bRing.cx, bRing.cy, bRing.cz);
    uvs.push(0.5, 0);
    const c = defaultColor;
    colors.push(c[0] * 0.55, c[1] * 0.55, c[2] * 0.55);
    for (let i = 0; i < radialSegs; i++) {
      indices.push(centerIdx, i, i + 1);
    }
  }

  if (capTop && rings.length > 0) {
    const tRing = rings[numRings - 1];
    const baseRow = (numRings - 1) * cols;
    const centerIdx = positions.length / 3;
    positions.push(tRing.cx, tRing.cy, tRing.cz);
    uvs.push(0.5, uvRepeatY);
    const c = defaultColor;
    colors.push(c[0] * 0.78, c[1] * 0.78, c[2] * 0.78);
    for (let i = 0; i < radialSegs; i++) {
      indices.push(centerIdx, baseRow + i + 1, baseRow + i);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a smooth tapered joint dome color attribute matching adjacent limbs seamlessly.
 */
function tintSphereVertexColors(
  geo: THREE.BufferGeometry,
  colorFn: (x: number, y: number, z: number) => [number, number, number]
): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const [r, g, b] = colorFn(pos.getX(i), pos.getY(i), pos.getZ(i));
    cols[i * 3] = clamp01(r);
    cols[i * 3 + 1] = clamp01(g);
    cols[i * 3 + 2] = clamp01(b);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

function createHairLockGeo(
  points: THREE.Vector3[],
  baseRadius: number,
  tubularSegs = 10,
  radialSegs = 4,
  flattenZ = 0.65
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegs, baseRadius, radialSegs, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const center = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const t = uv.getX(i);
    const taper = Math.max(0.05, Math.pow(1 - t, 1.38));
    curve.getPoint(t, center);
    pos.setXYZ(
      i,
      center.x + (pos.getX(i) - center.x) * taper,
      center.y + (pos.getY(i) - center.y) * taper,
      center.z + (pos.getZ(i) - center.z) * taper * flattenZ
    );
  }
  geo.computeVertexNormals();
  return geo;
}

function createRazorTalonGeo(length: number, baseRadius: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -length * 0.34, length * 0.05),
    new THREE.Vector3(0, -length * 0.72, length * 0.12),
    new THREE.Vector3(0, -length, length * 0.04),
  ]);
  const geo = new THREE.TubeGeometry(curve, 12, baseRadius, 7, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const center = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    const t = uv.getX(i);
    const taper = Math.max(0.04, Math.pow(1 - t, 1.25));
    curve.getPoint(t, center);
    pos.setXYZ(
      i,
      center.x + (pos.getX(i) - center.x) * taper * 0.9,
      center.y + (pos.getY(i) - center.y) * taper,
      center.z + (pos.getZ(i) - center.z) * taper * 1.15
    );
    const rootBlood = Math.max(0, 1 - t * 2.0);
    colors[i * 3] = 0.04 + rootBlood * 0.16;
    colors[i * 3 + 1] = 0.02 + rootBlood * 0.02;
    colors[i * 3 + 2] = 0.02 + rootBlood * 0.02;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function createKnottedPhalanxGeo(
  length: number,
  rTop: number,
  rBot: number,
  darkOxblood = true
): THREE.BufferGeometry {
  const rings: LoftRing[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const baseR = rTop + (rBot - rTop) * t;
    const knuckle =
      Math.exp(-Math.pow(t / 0.18, 2)) * 0.25 +
      Math.exp(-Math.pow((1 - t) / 0.18, 2)) * 0.28;
    const r = baseR * (1 + knuckle);
    const tipShade = 1 - t * 0.26;
    const blood = smoothstep(0.08, 0.95, t);
    const col: [number, number, number] = darkOxblood
      ? [
          (0.36 - blood * 0.1) * tipShade,
          (0.24 - blood * 0.19) * tipShade,
          (0.22 - blood * 0.19) * tipShade,
        ]
      : [0.22 * tipShade, 0.19 * tipShade, 0.17 * tipShade];
    rings.push({
      cx: 0,
      cy: -t * length,
      cz: Math.sin(t * Math.PI) * 0.004,
      rx: r * 0.94,
      rz: r * 1.06,
      v: t,
      mod: () => ({ color: col }),
    });
  }
  return buildOrganicLoft(rings, 9, 0.5, darkOxblood ? [0.28, 0.12, 0.1] : [0.2, 0.18, 0.16], true, true);
}

/**
 * Unified emaciated pelvis/glute/hip mass anchored directly to pelvis group so thighs
 * never clip out from beneath a bent waist box in side profile!
 */
function buildPelvisBaseGeometry(): THREE.BufferGeometry {
  const rings: LoftRing[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = groin floor (y = -0.15), 1 = lower waist overlap (y = +0.30)
    const y = -0.15 + t * 0.45;

    // Smooth cup wrapping hip sockets cleanly; zero pinch at top waist overlap!
    const botCap = t < 0.2 ? Math.sin((t / 0.2) * Math.PI * 0.5) * 0.72 + 0.28 : 1.0;
    const hipSwell = Math.exp(-Math.pow((t - 0.34) / 0.28, 2)) * 0.048;
    const waistNarrow = smoothstep(0.45, 1.0, t) * 0.044;

    const rx = Math.max(0.06, (0.186 + hipSwell - waistNarrow) * botCap);
    const rz = Math.max(0.055, (0.132 + hipSwell * 0.62 - waistNarrow * 0.34) * botCap);

    rings.push({
      cx: 0,
      cy: y,
      cz: -Math.exp(-Math.pow((t - 0.35) / 0.24, 2)) * 0.014,
      rx,
      rz,
      v: t,
      mod: (ang, px, py, pz) => {
        const frontMask = smoothstep(-0.15, 0.7, Math.cos(ang));
        const backMask = smoothstep(0.15, -0.7, Math.cos(ang));
        let dz = 0;
        if (backMask > 0.05 && t < 0.65) {
          const cleft = Math.exp(-Math.pow(px / 0.028, 2)) * Math.sin((t / 0.65) * Math.PI);
          dz += cleft * 0.014 * backMask;
          const glute = Math.exp(-Math.pow((Math.abs(px) - 0.088) / 0.062, 2)) * Math.sin((t / 0.65) * Math.PI);
          dz -= glute * 0.022 * backMask;
        }
        const groinAo = (1 - smoothstep(0.0, 0.32, t)) * 0.26;
        const frontShade = frontMask * 0.03;
        const org = organicNoise3(px * 12, py * 10, pz * 12, 7.2) * 0.014;
        const shade = clamp01(0.56 + frontShade - groinAo);
        return {
          rScale: 1 + org,
          dz,
          color: [shade * 0.99, shade * 0.95, shade * 0.89],
        };
      },
    });
  }
  return buildOrganicLoft(rings, 30, 0.7, [0.5, 0.47, 0.42], true, true);
}

/**
 * Seamless upper torso rising smoothly from the actual waist (y = -0.10..0.90)
 * with wide hunched shoulders folded right into the loft (zero floating yoke collar seam!).
 */
function buildSculptedTorsoGeometry(): THREE.BufferGeometry {
  const startY = -0.1;
  const height = 1.0;
  const rows = 46;
  const radialSegs = 44;
  const rings: LoftRing[] = [];

  for (let i = 0; i <= rows; i++) {
    const t = i / rows; // 0 = waist overlap inside pelvisBase, 1 = neck base / upper traps
    const y = startY + t * height;

    // Very gentle taper into waist overlap so normals never bend into a dark horizontal ring!
    const botRound = t < 0.08 ? 0.92 + (t / 0.08) * 0.08 : 1.0;
    const chestFlare = smoothstep(0.1, 0.72, t) * 0.172;
    const shoulderShelf = Math.exp(-Math.pow((t - 0.79) / 0.13, 2)) * 0.056;
    const trapSlope = t > 0.8 ? Math.pow((t - 0.8) / 0.2, 1.45) * 0.235 : 0;
    const rx = Math.max(0.065, (0.142 + chestFlare + shoulderShelf - trapSlope) * botRound);

    // Deeper hunched thoracic ribcage & kyphotic upper back
    const chestDepth = smoothstep(0.1, 0.7, t) * 0.088;
    const topDepthTaper = t > 0.82 ? Math.pow((t - 0.82) / 0.18, 1.4) * 0.105 : 0;
    const rz = Math.max(0.055, (0.108 + chestDepth - topDepthTaper) * botRound);

    // Pronounced kyphotic S-curve: upper back humps back (-Z) while shoulders/neck pitch forward (+Z)
    const cz = -Math.sin(smoothstep(0.15, 0.92, t) * Math.PI) * 0.05 + smoothstep(0.62, 1.0, t) * 0.08;

    rings.push({
      cx: 0,
      cy: y,
      cz,
      rx,
      rz,
      v: t,
      mod: (ang, px, py, pz) => {
        const frontness = Math.cos(ang); // +1 front, -1 back
        const sideMask = Math.abs(Math.sin(ang));
        const frontMask = smoothstep(-0.12, 0.65, frontness);
        const backMask = smoothstep(0.12, -0.68, frontness);

        let rScale = 1.0;
        let dx = 0;
        let dz = 0;

        const org = organicNoise3(px * 11, py * 9, pz * 11, 3.1);
        rScale += org * 0.015;

        // Sharp curved ribcage ridges & deep dark intercostal valleys under stretched skin
        let ribShadow = 0;
        if (t > 0.2 && t < 0.72) {
          const ribEnv = Math.sin(((t - 0.2) / 0.52) * Math.PI);
          const archShift = sideMask * 0.12;
          const ribWave = Math.sin((t - 0.2 + archShift * 0.28) * Math.PI * 16.5);
          const ribBand = ribEnv * (0.36 + frontMask * 0.68 + sideMask * 0.48);
          const ridge = ribWave > 0 ? ribWave * 0.052 : ribWave * 0.142;
          rScale += ridge * ribBand;
          ribShadow = Math.max(0, -ribWave) * ribBand;
        }

        // Deep sunken sternum hollow down front chest
        const centerFront = Math.exp(-Math.pow(px / 0.06, 2)) * frontMask;
        let chestPit = 0;
        if (t > 0.24 && t < 0.84) {
          const pitEnv = Math.sin(((t - 0.24) / 0.6) * Math.PI);
          dz -= centerFront * pitEnv * 0.032;
          chestPit = centerFront * pitEnv * 0.58;
        }

        // Hollow starved belly crease right above pelvis
        const gutHollow =
          Math.exp(-Math.pow((t - 0.18) / 0.16, 2)) *
          Math.exp(-Math.pow(px / 0.115, 2)) *
          frontMask;
        dz -= gutHollow * 0.028;

        // Dorsal spine ridge + paraspinal valleys + shoulder blades
        let backShade = 0;
        if (backMask > 0.05) {
          const spineDist = Math.abs(px);
          const spineNotch = Math.exp(-Math.pow(spineDist / 0.026, 2)) * backMask;
          const vertBump = Math.pow(Math.max(0, Math.sin(t * Math.PI * 22)), 2) * 0.02;
          dz -= spineNotch * (0.008 + vertBump * smoothstep(0.08, 0.9, t));

          const paraValley =
            Math.exp(-Math.pow((spineDist - 0.058) / 0.038, 2)) * backMask * smoothstep(0.12, 0.9, t);
          dz += paraValley * 0.022;
          backShade += paraValley * 0.34;

          if (t > 0.5 && t < 0.86) {
            const scapEnv = Math.sin(((t - 0.5) / 0.36) * Math.PI);
            const scapX = Math.exp(-Math.pow((spineDist - 0.155) / 0.075, 2));
            dz -= scapX * scapEnv * backMask * 0.042;
          }
        }

        // Prominent gaunt collarbones framing the shadowed throat
        if (t > 0.74 && t < 0.92) {
          const clavEnv = Math.exp(-Math.pow((t - 0.83) / 0.038, 2));
          const clavRidge = clavEnv * smoothstep(0.06, 0.85, sideMask + frontMask * 0.45) * frontMask;
          dz += clavRidge * 0.03;
          dx += Math.sign(px || 1) * clavRidge * 0.015;
        }

        // Rich sculptural AO matching the reference contrast!
        const shoulderLight = smoothstep(0.56, 0.94, t) * 0.25;
        const waistAo = (1 - smoothstep(0.0, 0.12, t)) * 0.12;
        const neckVeilDark =
          smoothstep(0.62, 0.98, t) * Math.exp(-Math.pow(px / 0.14, 2)) * frontMask * 0.82;
        const underArmDark =
          Math.exp(-Math.pow((t - 0.66) / 0.15, 2)) * smoothstep(0.7, 1.0, sideMask) * 0.34;
        const abdomenDark = gutHollow * 0.32;

        const baseShade =
          0.72 +
          shoulderLight -
          waistAo -
          ribShadow * 0.76 -
          chestPit * 0.48 -
          abdomenDark -
          backShade -
          underArmDark -
          neckVeilDark;

        // Subtle coagulated bruising on upper chest below veil
        const upperGrime =
          smoothstep(0.45, 0.84, t) *
          frontMask *
          Math.max(0, 0.5 - Math.abs(px) * 1.45) *
          0.38;

        const r = clamp01(baseShade * (1.01 + upperGrime * 0.38));
        const g = clamp01(baseShade * (0.98 - upperGrime * 0.66));
        const b = clamp01(baseShade * (0.91 - upperGrime * 0.68));

        return { rScale, dx, dz, color: [r, g, b] };
      },
    });
  }

  return buildOrganicLoft(rings, radialSegs, 1.35, [0.58, 0.55, 0.5], true, true);
}

/**
 * Iconic elongated hairless pale olive-ash skull + deep brow sockets +
 * carved PITCH-BLACK lower-face abyss melting back cleanly into the neck!
 */
function buildNightmareSkullGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.152, 42, 34);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Tall narrow gaunt cranium matching reference image!
    x *= 0.84;
    if (y >= 0) {
      y *= 1.38;
      x *= 1 - Math.min(0.15, Math.pow(y / 0.21, 2) * 0.15);
      z *= 0.96 - Math.min(0.14, Math.pow(y / 0.21, 2) * 0.14);
    } else {
      // Narrow tucked lower jaw melting straight back into shadowy neck (no jutting chin!)
      y *= 1.24;
      const pull = clamp01(-y / 0.19);
      x *= 1 - pull * 0.38;
      z *= 1 - pull * 0.28;
    }

    const frontMask = smoothstep(-0.02, 0.06, z);
    let r = 0.82;
    let g = 0.79;
    let b = 0.71;

    const n = organicNoise3(x * 20, y * 18, z * 20, 17.4);
    x += n * 0.005;
    y += n * 0.004;
    z += n * 0.005;

    const crownHighlight = smoothstep(0.05, 0.19, y) * 0.16;
    r += crownHighlight;
    g += crownHighlight;
    b += crownHighlight * 0.92;

    const templeDark =
      smoothstep(0.04, 0.11, Math.abs(x)) * smoothstep(-0.04, 0.12, y) * 0.26;
    r -= templeDark;
    g -= templeDark;
    b -= templeDark * 0.95;

    const eyeY = 0.018;
    const eyeX = 0.046;
    if (frontMask > 0.01) {
      for (const side of [-1, 1]) {
        const dx = x - side * eyeX;
        const dy = y - eyeY;
        const socket = Math.exp(-(dx * dx * 1.15 + dy * dy * 2.0) / 0.00125) * frontMask;
        z -= socket * 0.056;
        r *= 1 - socket * 0.96;
        g *= 1 - socket * 0.97;
        b *= 1 - socket * 0.97;

        const browY = eyeY + 0.04 + Math.abs(x) * 0.18;
        const bdy = y - browY;
        const brow = Math.exp(-(dx * dx * 0.6 + bdy * bdy * 4.2) / 0.0011) * frontMask;
        z += brow * 0.024;
        r *= 1 - brow * 0.2;
        g *= 1 - brow * 0.22;
        b *= 1 - brow * 0.22;
      }

      const cheekX = Math.abs(x) - 0.072;
      const zygoma =
        Math.exp(-(cheekX * cheekX * 1.6 + Math.pow(y + 0.006, 2) * 5.0) / 0.00095) * frontMask;
      x += Math.sign(x || 1) * zygoma * 0.012;
      z += zygoma * 0.012;

      // Soft-feathered pitch-black face chasm fading straight downward into neck shadow
      const chasmEdge = -0.004 - Math.pow(Math.abs(x) / 0.095, 2.2) * 0.042;
      const chasmMask =
        smoothstep(chasmEdge + 0.042, chasmEdge - 0.048, y) *
        smoothstep(0.118, 0.05, Math.abs(x)) *
        smoothstep(-0.04, 0.045, z);
      const abyssCarve = chasmMask * Math.exp(-Math.pow(x / 0.06, 2));
      z -= abyssCarve * 0.068;

      const eyeRim =
        Math.exp(-Math.pow((y - 0.008) / 0.018, 2)) *
        smoothstep(0.095, 0.02, Math.abs(x)) *
        frontMask;
      r *= 1 - chasmMask * 0.97;
      g *= 1 - chasmMask * 0.97 - eyeRim * 0.32;
      b *= 1 - chasmMask * 0.97 - eyeRim * 0.34;
    }

    // Back/bottom of skull smoothly fades into dark nape shadow
    const napeFade = smoothstep(-0.01, -0.15, y);
    r *= 1 - napeFade * 0.85;
    g *= 1 - napeFade * 0.85;
    b *= 1 - napeFade * 0.85;

    const frown =
      Math.exp(-Math.pow(x / 0.018, 2)) *
      Math.exp(-Math.pow((y - 0.065) / 0.028, 2)) *
      frontMask;
    r *= 1 - frown * 0.38;
    g *= 1 - frown * 0.38;
    b *= 1 - frown * 0.38;

    pos.setXYZ(i, x, y, z);
    colors[i * 3] = Math.max(0.01, Math.min(1, r));
    colors[i * 3 + 1] = Math.max(0.01, Math.min(1, g));
    colors[i * 3 + 2] = Math.max(0.01, Math.min(1, b));
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smoothly rounded tapered upper arm — hemispherical dome ends tuck invisibly into shoulder & elbow spheres!
 */
function buildUpperArmLoft(length: number, side: -1 | 1): THREE.BufferGeometry {
  const rings: LoftRing[] = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = -t * length;
    // Gentle non-pinching overlap ends so vertex normals stay vertical (zero action-figure crease!)
    const topCap = t < 0.06 ? 0.92 + (t / 0.06) * 0.08 : 1.0;
    const botCap = t > 0.92 ? 0.9 + ((1 - t) / 0.08) * 0.1 : 1.0;
    const delt = Math.exp(-Math.pow((t - 0.12) / 0.22, 2)) * 0.036;
    const biceps = Math.exp(-Math.pow((t - 0.44) / 0.24, 2)) * 0.015;
    const rx = (0.049 + delt + biceps + (1 - t) * 0.02) * topCap * botCap;
    const rz = (0.053 + delt * 0.95 + biceps * 1.15) * topCap * botCap;

    rings.push({
      cx: side * Math.sin(t * Math.PI) * 0.006,
      cy: y,
      cz: -Math.sin(t * Math.PI) * 0.01,
      rx,
      rz,
      v: t,
      mod: (ang, px, py, pz) => {
        const tendon = Math.sin(ang * 3 + t * 4.2) * 0.032;
        const n = organicNoise3(px * 16, py * 9, pz * 16, 22 + side * 7) * 0.018;
        const shade = 0.78 - smoothstep(0.52, 1.0, t) * 0.24;
        const pitShadow = t < 0.22 && Math.sin(ang) * side < 0 ? 0.22 : 0;
        const creaseBlood = smoothstep(0.82, 1.0, t) * 0.14;
        return {
          rScale: 1 + tendon + n,
          color: [
            clamp01((shade - pitShadow) * (1 + creaseBlood * 0.3)),
            clamp01((shade - pitShadow) * (0.96 - creaseBlood * 0.65)),
            clamp01((shade - pitShadow) * (0.9 - creaseBlood * 0.68)),
          ],
        };
      },
    });
  }
  return buildOrganicLoft(rings, 22, 1.3, [0.64, 0.6, 0.54], true, true);
}

/**
 * Long sinuous forearm transitioning seamlessly from elbow ball -> beefier upper forearm -> COAGULATED OXBLOOD wrist!
 */
function buildForearmLoft(length: number, side: -1 | 1): THREE.BufferGeometry {
  const rings: LoftRing[] = [];
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = -t * length;
    const topCap = t < 0.07 ? 0.9 + (t / 0.07) * 0.1 : 1.0;
    const botCap = t > 0.94 ? 0.88 + ((1 - t) / 0.06) * 0.12 : 1.0;
    const brachio = Math.exp(-Math.pow((t - 0.18) / 0.22, 2)) * 0.032;
    const rx = Math.max(0.025, (0.056 + brachio - t * 0.024) * topCap * botCap);
    const rz = Math.max(0.026, (0.06 + brachio * 0.92 - t * 0.024) * topCap * botCap);

    rings.push({
      cx: side * Math.sin(t * Math.PI) * 0.005,
      cy: y,
      cz: Math.sin(t * Math.PI) * 0.012,
      rx,
      rz,
      v: t,
      mod: (ang, px, py, pz) => {
        const ridge = Math.sin(ang * 2 + side * 0.4 + t * 1.4) * 0.045;
        const n = organicNoise3(px * 18, py * 9, pz * 18, 41 + side * 11) * 0.02;

        // Deep coagulated oxblood/black-crimson staining across lower half of forearm & wrist
        const bloodAmt = smoothstep(0.36, 0.92, t + Math.sin(ang * 3 + 0.9) * 0.08);
        const shade = 0.56 - t * 0.16;
        const r = clamp01(shade * (1 - bloodAmt * 0.46) + bloodAmt * 0.16);
        const g = clamp01(shade * (0.96 - bloodAmt * 0.9));
        const b = clamp01(shade * (0.9 - bloodAmt * 0.91));

        return {
          rScale: 1 + ridge + n,
          color: [r, g, b],
        };
      },
    });
  }
  return buildOrganicLoft(rings, 22, 1.4, [0.46, 0.42, 0.36], true, true);
}

/**
 * Gaunt sculpted thigh with smooth continuous hip/knee overlap (zero pinched joint creases!).
 */
function buildThighLoft(length: number, side: -1 | 1): THREE.BufferGeometry {
  const rings: LoftRing[] = [];
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = -t * length;
    const topCap = t < 0.08 ? 0.92 + (t / 0.08) * 0.08 : 1.0;
    const botCap = t > 0.92 ? 0.9 + ((1 - t) / 0.08) * 0.1 : 1.0;
    const quad = Math.exp(-Math.pow((t - 0.34) / 0.3, 2)) * 0.024;
    const knee = Math.exp(-Math.pow((1 - t) / 0.15, 2)) * 0.01;
    const rx = (0.064 + quad + knee + (1 - t) * 0.036) * topCap * botCap;
    const rz = (0.07 + quad * 1.12 + knee * 1.04 + (1 - t) * 0.032) * topCap * botCap;

    rings.push({
      cx: 0,
      cy: y,
      cz: Math.sin(t * Math.PI) * 0.01,
      rx,
      rz,
      v: t,
      mod: (ang, px, py, pz) => {
        const tendon = Math.sin(ang * 4 + t * 2.0) * 0.026;
        const n = organicNoise3(px * 14, py * 8, pz * 14, 61 + side * 5) * 0.016;
        const frontLight = Math.cos(ang) > 0 ? 0.04 : -0.05;
        const groinAo = (1 - smoothstep(0.0, 0.22, t)) * 0.16;
        const kneeDirt = smoothstep(0.78, 1.0, t) * 0.14;
        const shade = clamp01(0.58 + frontLight - groinAo - kneeDirt);
        return {
          rScale: 1 + tendon + n,
          color: [shade * 0.98, shade * 0.94, shade * 0.88],
        };
      },
    });
  }
  return buildOrganicLoft(rings, 22, 1.3, [0.5, 0.47, 0.42], true, true);
}

/**
 * Gaunt calf/shin fading smoothly from knee overlap down into shadowy ankles!
 */
function buildShinLoft(length: number, side: -1 | 1): THREE.BufferGeometry {
  const rings: LoftRing[] = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = -t * length;
    const topCap = t < 0.07 ? 0.9 + (t / 0.07) * 0.1 : 1.0;
    const calf = Math.exp(-Math.pow((t - 0.24) / 0.22, 2)) * 0.026;
    const rx = Math.max(0.028, (0.062 + calf - t * 0.024) * topCap);
    const rz = Math.max(0.032, (0.068 + calf * 1.12 - t * 0.024) * topCap);

    rings.push({
      cx: 0,
      cy: y,
      cz: -Math.sin(t * Math.PI) * 0.012,
      rx,
      rz,
      v: t,
      mod: (ang, px, py, pz) => {
        const shinBone = Math.pow(Math.max(0, Math.cos(ang)), 4) * 0.065;
        const n = organicNoise3(px * 16, py * 9, pz * 16, 81 + side * 9) * 0.018;
        const darkFade = smoothstep(0.28, 0.96, t);
        const shade = clamp01(0.46 * (1 - darkFade * 0.84));
        const bloodTint = smoothstep(0.16, 0.65, t) * (1 - darkFade * 0.55) * 0.14;
        return {
          rScale: 1 + shinBone + n,
          color: [
            clamp01(shade + bloodTint * 0.35),
            clamp01(shade * (0.94 - bloodTint * 0.62)),
            clamp01(shade * (0.88 - bloodTint * 0.65)),
          ],
        };
      },
    });
  }
  return buildOrganicLoft(rings, 22, 1.3, [0.34, 0.31, 0.28], true, true);
}

function buildFootGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cz = -0.055 + t * 0.23;
    const widthEnv = 0.04 + Math.sin(t * Math.PI * 0.85) * 0.022 + smoothstep(0.55, 0.9, t) * 0.016;
    const heightEnv = Math.max(0.018, 0.045 * (1 - t * 0.56) + Math.exp(-Math.pow((t - 0.18) / 0.2, 2)) * 0.016);
    const shade = 0.11 - t * 0.03;
    rings.push({
      cx: 0,
      cy: heightEnv * 0.72,
      cz,
      rx: widthEnv,
      rz: heightEnv * 0.74,
      v: t,
      mod: () => ({ color: [shade + 0.015, shade, shade] }),
    });
  }
  const geo = buildOrganicLoft(rings, 14, 0.5, [0.1, 0.09, 0.08], true, true);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < 0.002) pos.setY(i, 0.002);
  }
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// MAIN MONSTER BUILDER
// ============================================================================

export function buildHollowKeeper(): HollowKeeperRig {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const skinPbr = createCorpseSkinPbrSuite(4711, 8);
  const eyeHaloTex = trackTex(createPinprickEyeHaloTexture());
  const shadowTex = trackTex(createContactShadowTexture());
  textures.push(skinPbr.map, skinPbr.normalMap, skinPbr.roughnessMap);

  const corpseSkinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: skinPbr.map,
      normalMap: skinPbr.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: skinPbr.roughnessMap,
      roughness: 0.82,
      metalness: 0.02,
      clearcoat: 0.22,
      clearcoatRoughness: 0.48,
      envMapIntensity: 0.24,
    })
  );

  const clawMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.18,
      metalness: 0.14,
      clearcoat: 0.92,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.55,
    })
  );

  const hairVeilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x050506,
      roughness: 0.48,
      metalness: 0.06,
      envMapIntensity: 0.2,
    })
  );

  const hairVeilSheenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x070709,
      roughness: 0.56,
      metalness: 0.05,
      envMapIntensity: 0.16,
    })
  );

  const voidMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x010101,
    })
  );

  const eyePinMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffebd6,
      fog: false,
    })
  );

  const eyeGlowSpriteMat = trackMat(
    new THREE.SpriteMaterial({
      map: eyeHaloTex,
      color: 0xff2818,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const group = new THREE.Group();
  group.name = 'HollowKeeper_3F_Monster';

  // Soft ground contact shadow
  const shadowDisc = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(1.05, 32)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.92,
      })
    )
  );
  shadowDisc.rotation.x = -Math.PI * 0.5;
  shadowDisc.position.y = 0.015;
  group.add(shadowDisc);

  // ==========================================================================
  // 1. UNIFIED PELVIS BASE, ACTUAL WAIST HINGE & HUNCHED RIBBED TORSO
  // ==========================================================================
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 1.38, 0);
  group.add(pelvis);

  // Sculpted rounded pelvis/glute/hip mass anchored to pelvis so zero box shelf appears when hunching!
  pelvis.add(new THREE.Mesh(trackGeo(buildPelvisBaseGeometry()), corpseSkinMat));

  // Waist hinge sits at the actual narrow waist (y = +0.20)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.2, 0.0);
  torsoPivot.rotation.x = 0.25;
  pelvis.add(torsoPivot);

  torsoPivot.add(new THREE.Mesh(trackGeo(buildSculptedTorsoGeometry()), corpseSkinMat));

  // ==========================================================================
  // 2. KNOCK-KNEED GAUNT LEGS & SHADOWY FEET (flush at y = 0.0, seamless joints!)
  // ==========================================================================
  const footGeo = trackGeo(buildFootGeo());
  const toeGeo = trackGeo(createKnottedPhalanxGeo(0.068, 0.013, 0.008, false));

  const legs: { hip: THREE.Group; knee: THREE.Group; ankle: THREE.Group }[] = [];
  for (const side of [-1, 1] as const) {
    const hip = new THREE.Group();
    // Hip ball tucked cleanly inside fuller pelvisBaseMesh (zero protruding eggs!)
    hip.position.set(side * 0.108, 0.025, -0.008);
    hip.rotation.z = side * 0.09;
    hip.rotation.x = -0.1;
    pelvis.add(hip);

    const hipBallGeo = trackGeo(
      tintSphereVertexColors(new THREE.SphereGeometry(0.08, 18, 14), (_x, y, z) => {
        const s = 0.48 + (z > 0 ? 0.04 : -0.04) + y * 0.22;
        return [s, s * 0.94, s * 0.88];
      })
    );
    const hipBall = new THREE.Mesh(hipBallGeo, corpseSkinMat);
    hipBall.scale.set(1.02, 1.15, 0.98);
    hipBall.position.set(0, -0.015, 0);
    hip.add(hipBall);

    const thighLen = 0.74;
    hip.add(new THREE.Mesh(trackGeo(buildThighLoft(thighLen, side)), corpseSkinMat));

    const knee = new THREE.Group();
    knee.position.set(0, -thighLen + 0.055, 0.008);
    knee.rotation.z = -side * 0.12;
    knee.rotation.x = 0.17;
    hip.add(knee);

    // Smooth blended knee sphere matching exact limb tone & radius
    const kneeGeo = trackGeo(
      tintSphereVertexColors(new THREE.SphereGeometry(0.068, 18, 14), (_x, y, z) => {
        const s = 0.46 + (z > 0 ? 0.05 : -0.04) + y * 0.15;
        return [s, s * 0.94, s * 0.88];
      })
    );
    const kneeBridge = new THREE.Mesh(kneeGeo, corpseSkinMat);
    kneeBridge.scale.set(0.96, 1.5, 0.98);
    kneeBridge.position.set(0, -0.012, 0.005);
    knee.add(kneeBridge);

    const shinLen = 0.65;
    const shinMesh = new THREE.Mesh(trackGeo(buildShinLoft(shinLen, side)), corpseSkinMat);
    shinMesh.position.y = 0.032;
    knee.add(shinMesh);

    const ankle = new THREE.Group();
    ankle.position.set(0, -shinLen + 0.01, 0);
    ankle.rotation.x = -0.07;
    ankle.rotation.z = side * 0.03;
    knee.add(ankle);

    const foot = new THREE.Mesh(footGeo, corpseSkinMat);
    foot.rotation.y = side * 0.14;
    ankle.add(foot);

    for (let t = 0; t < 5; t++) {
      const tx = (t - 2) * 0.017;
      const toe = new THREE.Mesh(toeGeo, corpseSkinMat);
      toe.position.set(tx, 0.022, 0.158 + (t === 0 ? -0.008 : t === 1 ? 0.008 : 0));
      toe.rotation.x = -Math.PI * 0.44;
      toe.rotation.z = (t - 2) * 0.08;
      toe.scale.setScalar(t === 1 ? 1.08 : t === 4 ? 0.72 : 0.92);
      foot.add(toe);
    }

    legs.push({ hip, knee, ankle });
  }

  // ==========================================================================
  // 3. LONG FLOOR-GRAZING ARMS, OXBLOOD FOREARMS & GIANT RAZOR TALONS
  // ==========================================================================
  const palmGeo = trackGeo(
    buildOrganicLoft(
      [
        { cx: 0, cy: 0.03, cz: 0, rx: 0.038, rz: 0.028, v: 0, mod: () => ({ color: [0.16, 0.03, 0.03] }) },
        { cx: 0, cy: -0.085, cz: 0.005, rx: 0.066, rz: 0.028, v: 0.5, mod: () => ({ color: [0.22, 0.05, 0.05] }) },
        { cx: 0, cy: -0.178, cz: 0.01, rx: 0.075, rz: 0.025, v: 1, mod: () => ({ color: [0.17, 0.04, 0.04] }) },
      ],
      16,
      0.6,
      [0.2, 0.05, 0.04],
      true,
      true
    )
  );

  const phalanx1Geo = trackGeo(createKnottedPhalanxGeo(0.125, 0.014, 0.0102, true));
  const phalanx2Geo = trackGeo(createKnottedPhalanxGeo(0.106, 0.0102, 0.0075, true));
  const talonGeo = trackGeo(createRazorTalonGeo(0.185, 0.0085));

  const arms: {
    shoulder: THREE.Group;
    elbow: THREE.Group;
    wrist: THREE.Group;
    fingers: THREE.Group[];
  }[] = [];

  for (const side of [-1, 1] as const) {
    const shoulder = new THREE.Group();
    // Nestled smoothly inside the widened upper torso shoulder slope (y offset adjusted for waist pivot)
    shoulder.position.set(side * 0.272, 0.695, 0.048);
    shoulder.rotation.z = side * 0.065;
    shoulder.rotation.x = -0.22;
    torsoPivot.add(shoulder);

    // Smooth deltoid cap blending seamlessly into shoulder trapezius
    const deltGeo = trackGeo(
      tintSphereVertexColors(new THREE.SphereGeometry(0.108, 20, 16), (x, y) => {
        const s = 0.66 + smoothstep(-0.08, 0.09, y) * 0.14 - (x * side < 0 ? 0.12 : 0);
        return [s, s * 0.96, s * 0.9];
      })
    );
    const delt = new THREE.Mesh(deltGeo, corpseSkinMat);
    delt.scale.set(0.96, 1.32, 0.98);
    delt.position.set(side * -0.018, -0.025, -0.004);
    shoulder.add(delt);

    const upperLen = 0.8;
    const upperMesh = new THREE.Mesh(trackGeo(buildUpperArmLoft(upperLen, side)), corpseSkinMat);
    upperMesh.position.y = 0.032;
    shoulder.add(upperMesh);

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.006, -upperLen + 0.068, -0.006);
    elbow.rotation.x = -0.16;
    shoulder.add(elbow);

    // Smooth rounded elbow ball covering both domed arm ends completely
    const elbowGeo = trackGeo(
      tintSphereVertexColors(new THREE.SphereGeometry(0.064, 16, 12), (_x, y, z) => {
        const s = 0.48 + (z < 0 ? 0.08 : -0.06) + y * 0.34;
        return [s, s * 0.94, s * 0.88];
      })
    );
    const elbowBridge = new THREE.Mesh(elbowGeo, corpseSkinMat);
    elbowBridge.scale.set(0.95, 1.48, 0.98);
    elbowBridge.position.set(0, -0.015, 0);
    elbow.add(elbowBridge);

    const forearmLen = 0.81;
    const forearmMesh = new THREE.Mesh(trackGeo(buildForearmLoft(forearmLen, side)), corpseSkinMat);
    forearmMesh.position.y = 0.035;
    elbow.add(forearmMesh);

    const wrist = new THREE.Group();
    wrist.position.set(0, -forearmLen + 0.032, 0.01);
    wrist.rotation.y = side * 0.28;
    wrist.rotation.x = -0.06;
    elbow.add(wrist);

    wrist.add(new THREE.Mesh(palmGeo, corpseSkinMat));

    const fingerSpecs = [
      { x: -side * 0.06, y: -0.088, z: 0.016, scale: 0.78, spreadZ: -side * 0.42, curlX: 0.36 },
      { x: -side * 0.044, y: -0.156, z: 0.01, scale: 1.08, spreadZ: -side * 0.14, curlX: 0.18 },
      { x: -side * 0.012, y: -0.166, z: 0.008, scale: 1.25, spreadZ: -side * 0.02, curlX: 0.14 },
      { x: side * 0.022, y: -0.16, z: 0.006, scale: 1.14, spreadZ: side * 0.08, curlX: 0.18 },
      { x: side * 0.052, y: -0.148, z: 0.002, scale: 0.92, spreadZ: side * 0.22, curlX: 0.22 },
    ];

    const fingers: THREE.Group[] = [];
    for (const fs of fingerSpecs) {
      const fPivot = new THREE.Group();
      fPivot.position.set(fs.x, fs.y, fs.z);
      fPivot.rotation.z = fs.spreadZ;
      fPivot.rotation.x = fs.curlX;
      wrist.add(fPivot);

      const seg1 = new THREE.Mesh(phalanx1Geo, corpseSkinMat);
      seg1.scale.set(1, fs.scale, 1);
      fPivot.add(seg1);

      const seg2Pivot = new THREE.Group();
      seg2Pivot.position.set(0, -0.114 * fs.scale, 0);
      seg2Pivot.rotation.x = 0.28;
      fPivot.add(seg2Pivot);

      const seg2 = new THREE.Mesh(phalanx2Geo, corpseSkinMat);
      seg2.scale.set(1, fs.scale, 1);
      seg2Pivot.add(seg2);

      const talon = new THREE.Mesh(talonGeo, clawMat);
      talon.position.set(0, -0.094 * fs.scale, 0.003);
      talon.scale.setScalar(fs.scale);
      talon.rotation.x = 0.22;
      seg2Pivot.add(talon);

      fingers.push(fPivot);
    }

    arms.push({ shoulder, elbow, wrist, fingers });
  }

  // ==========================================================================
  // 4. ICONIC ELONGATED SKULL, TINY RED PINPRICKS & WISPY JAGGED BLACK VEIL
  // ==========================================================================
  const headPivot = new THREE.Group();
  // Head sits low and forward directly nestled into hunched upper torso (waist-relative y)
  headPivot.position.set(0, 0.78, 0.125);
  torsoPivot.add(headPivot);

  const neckGeo = trackGeo(
    buildOrganicLoft(
      [
        { cx: 0, cy: -0.09, cz: -0.025, rx: 0.118, rz: 0.102, v: 0, mod: () => ({ color: [0.14, 0.12, 0.11] }) },
        { cx: 0, cy: 0.08, cz: 0.015, rx: 0.088, rz: 0.086, v: 0.5, mod: () => ({ color: [0.06, 0.06, 0.06] }) },
        { cx: 0, cy: 0.24, cz: 0.045, rx: 0.082, rz: 0.08, v: 1, mod: () => ({ color: [0.03, 0.03, 0.03] }) },
      ],
      20,
      0.5,
      [0.1, 0.09, 0.08],
      true,
      true
    )
  );
  headPivot.add(new THREE.Mesh(neckGeo, corpseSkinMat));

  // Tall pale hairless skull
  const skull = new THREE.Mesh(trackGeo(buildNightmareSkullGeometry()), corpseSkinMat);
  skull.position.set(0, 0.24, 0.085);
  headPivot.add(skull);

  // Recessed dark abyss tucked strictly inside skull lower-face cavity
  const faceAbyss = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.082, 16, 12)), voidMat);
  faceAbyss.scale.set(0.84, 1.24, 0.54);
  faceAbyss.position.set(0, 0.11, 0.105);
  headPivot.add(faceAbyss);

  // Dark inner throat shadow core tucked strictly behind wispy front curtain
  const throatLiner = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.058, 0.072, 0.3, 14)),
    voidMat
  );
  throatLiner.scale.set(0.95, 1.0, 0.45);
  throatLiner.position.set(0, 0.055, 0.078);
  headPivot.add(throatLiner);

  // Tiny piercing red-orange pinprick eyes deep inside shadowed sockets
  const eyePinGeo = trackGeo(new THREE.SphereGeometry(0.0072, 10, 8));
  for (const side of [-1, 1] as const) {
    const eyePin = new THREE.Mesh(eyePinGeo, eyePinMat);
    eyePin.position.set(side * 0.045, 0.258, 0.192);
    headPivot.add(eyePin);

    const halo = new THREE.Sprite(eyeGlowSpriteMat);
    halo.position.set(side * 0.045, 0.258, 0.201);
    halo.scale.set(0.072, 0.072, 1);
    headPivot.add(halo);
  }

  // Organic wispy black rot/hair veil: jagged uneven pointed locks fanning across neck/collarbones
  const veilGroup = new THREE.Group();
  veilGroup.name = 'FaceShadowVeil';
  headPivot.add(veilGroup);

  const strandRng = makeRng(9127);
  // Core dense dark shadow strands hugging tight down the lower face/throat
  for (let i = 0; i < 68; i++) {
    const u = (i / 67) * 2 - 1;
    const rootX = u * 0.094 + (strandRng() - 0.5) * 0.012;
    const edgeDrop = Math.pow(Math.abs(u), 1.9) * 0.032;
    // Feather top hairline softly so there is no razor straight edge across cheeks!
    const rootY = 0.232 - edgeDrop + (strandRng() - 0.5) * 0.048;
    const rootZ = 0.166 - Math.pow(Math.abs(u), 2.0) * 0.068 + (strandRng() - 0.5) * 0.01;
    // Uneven jagged lengths: longer wispy center points fading to shorter ragged side tufts!
    const centerBias = Math.pow(1 - Math.abs(u), 0.72);
    const len = 0.16 + centerBias * 0.26 + (strandRng() * 0.22 - 0.06);
    const driftX = (strandRng() - 0.5) * 0.052 + u * 0.012;
    const curveBack = -0.042 - strandRng() * 0.028;

    const pts = [
      new THREE.Vector3(rootX, rootY, rootZ),
      new THREE.Vector3(rootX + driftX * 0.28, rootY - len * 0.34, rootZ + curveBack * 0.48),
      new THREE.Vector3(rootX + driftX * 0.65, rootY - len * 0.72, rootZ + curveBack * 0.92),
      new THREE.Vector3(rootX + driftX, rootY - len, rootZ + curveBack * 0.65),
    ];
    const mat = i % 3 === 0 ? hairVeilSheenMat : hairVeilMat;
    veilGroup.add(
      new THREE.Mesh(
        trackGeo(createHairLockGeo(pts, 0.0062 + strandRng() * 0.0058, 9, 4, 0.6)),
        mat
      )
    );
  }

  // Long sparse wispy tendrils fanning naturally outward onto chest & collarbones
  for (let i = 0; i < 36; i++) {
    const u = (i / 35) * 2 - 1;
    const rootX = u * 0.105 + (strandRng() - 0.5) * 0.016;
    const rootY = 0.225 - Math.abs(u) * 0.025 + (strandRng() - 0.5) * 0.036;
    const rootZ = 0.16 - Math.pow(Math.abs(u), 1.8) * 0.06;
    const len = 0.34 + (1 - Math.abs(u) * 0.45) * 0.18 + strandRng() * 0.16;
    const flareX = u * (0.045 + strandRng() * 0.035) + (strandRng() - 0.5) * 0.035;

    const pts = [
      new THREE.Vector3(rootX, rootY, rootZ),
      new THREE.Vector3(rootX + flareX * 0.25, rootY - len * 0.35, rootZ - 0.026),
      new THREE.Vector3(rootX + flareX * 0.68, rootY - len * 0.7, rootZ - 0.034),
      new THREE.Vector3(rootX + flareX, rootY - len, rootZ - 0.012),
    ];
    const mat = i % 2 === 0 ? hairVeilSheenMat : hairVeilMat;
    veilGroup.add(
      new THREE.Mesh(
        trackGeo(createHairLockGeo(pts, 0.0036 + strandRng() * 0.0032, 9, 4, 0.55)),
        mat
      )
    );
  }

  // Side cheeks & nape trailing strands hugging neck/traps organically
  for (let i = 0; i < 42; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const t = Math.floor(i / 2) / 20;
    const ang = side * (1.22 + t * 1.9) + (strandRng() - 0.5) * 0.14;
    const rx = Math.sin(ang) * 0.108;
    const rz = Math.cos(ang) * 0.104 + 0.082;
    const rootY = 0.255 - (1 - t) * 0.025 + (strandRng() - 0.5) * 0.045;
    const len = 0.2 + strandRng() * 0.22 + (1 - t) * 0.05;
    const driftX = (strandRng() - 0.5) * 0.045;

    const pts = [
      new THREE.Vector3(rx, rootY, rz),
      new THREE.Vector3(rx * 1.02 + driftX * 0.35, rootY - len * 0.35, rz - 0.018),
      new THREE.Vector3(rx * 1.04 + driftX * 0.75, rootY - len * 0.72, rz - 0.042),
      new THREE.Vector3(rx * 0.96 + driftX, rootY - len, rz - 0.052),
    ];
    veilGroup.add(
      new THREE.Mesh(
        trackGeo(createHairLockGeo(pts, 0.0072 + strandRng() * 0.0062, 8, 4, 0.65)),
        i % 3 === 0 ? hairVeilSheenMat : hairVeilMat
      )
    );
  }

  // Ultra-fine wispy strands creeping down cheekbones/temples feathering black void into pale skull
  for (let i = 0; i < 28; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const sx = side * (0.036 + strandRng() * 0.068);
    const sy = 0.255 + strandRng() * 0.08;
    const sz = 0.175 - Math.abs(sx) * 0.44;
    const len = 0.1 + strandRng() * 0.18;
    const pts = [
      new THREE.Vector3(sx, sy, sz),
      new THREE.Vector3(sx * 0.96, sy - len * 0.48, sz - 0.002),
      new THREE.Vector3(sx * 0.9, sy - len, sz - 0.018),
    ];
    veilGroup.add(
      new THREE.Mesh(
        trackGeo(createHairLockGeo(pts, 0.003 + strandRng() * 0.0024, 6, 4, 0.55)),
        hairVeilSheenMat
      )
    );
  }

  // Ground calibration so lowest foot/claw sits flush on y = 0.0
  group.updateMatrixWorld(true);
  const bbox = new THREE.Box3().setFromObject(group);
  pelvis.position.y += -bbox.min.y;
  const calibratedBasePelvisY = pelvis.position.y;

  let triangleCount = 0;
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const g = obj.geometry;
      triangleCount += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    }
  });

  return {
    group,
    triangleCount: Math.round(triangleCount),
    update: (elapsed: number, state: MonsterAiState) => {
      group.visible = state.visible;
      if (!state.visible) return;

      group.position.set(state.x, state.y, state.z);
      group.rotation.y = state.yaw;

      const moving = state.speed > 0.2;
      const isChase = state.mode === 'chase';
      const gaitFreq = isChase ? 6.8 : moving ? 2.4 : 0.95;
      const gaitPhase = elapsed * gaitFreq;
      const stride = isChase ? 0.34 : moving ? 0.16 : 0.015;
      const breath = Math.sin(elapsed * (isChase ? 4.8 : 1.7));

      pelvis.position.y =
        calibratedBasePelvisY +
        Math.abs(Math.sin(gaitPhase)) * (isChase ? 0.045 : 0.016) +
        breath * 0.008;

      torsoPivot.rotation.x = (isChase ? 0.38 : 0.25) + breath * (isChase ? 0.04 : 0.02);
      torsoPivot.rotation.z = moving
        ? Math.sin(gaitPhase) * (isChase ? 0.055 : 0.032) + 0.018
        : Math.sin(elapsed * 0.65) * 0.018;

      const twitch = isChase
        ? Math.sin(elapsed * 18.5) * 0.035 + Math.sin(elapsed * 7.1) * 0.028
        : Math.pow(Math.max(0, Math.sin(elapsed * 1.9)), 11) * 0.12;
      headPivot.rotation.z = state.headTilt + twitch;
      headPivot.rotation.x = isChase ? -0.28 : -0.09;

      veilGroup.scale.y = isChase ? 1.06 + Math.abs(Math.sin(elapsed * 13)) * 0.05 : 1.0 + breath * 0.012;
      veilGroup.rotation.x = (isChase ? -0.06 : 0.02) + Math.sin(elapsed * (isChase ? 11 : 1.8)) * 0.015;

      legs[0].hip.rotation.x = -0.1 + Math.sin(gaitPhase) * stride;
      legs[0].knee.rotation.x = 0.17 + Math.max(0, -Math.sin(gaitPhase - 0.45)) * stride * 0.85;
      legs[1].hip.rotation.x = -0.1 - Math.sin(gaitPhase) * stride * 0.92;
      legs[1].knee.rotation.x = 0.17 + Math.max(0, Math.sin(gaitPhase - 0.45)) * stride * 0.82;

      const armBaseX = isChase ? -0.52 : -0.22;
      arms[0].shoulder.rotation.x = armBaseX - Math.sin(gaitPhase) * (isChase ? 0.24 : 0.09);
      arms[1].shoulder.rotation.x =
        armBaseX + Math.sin(gaitPhase) * (isChase ? 0.24 : 0.1) + (isChase ? 0 : 0.04);
      arms[0].shoulder.rotation.z = -0.065 - Math.sin(elapsed * 1.1) * 0.01;
      arms[1].shoulder.rotation.z = 0.065 + Math.sin(elapsed * 1.1) * 0.01;
      arms[0].elbow.rotation.x = isChase ? -0.34 : -0.16;
      arms[1].elbow.rotation.x = isChase ? -0.28 : -0.12;

      for (const arm of arms) {
        for (let fi = 0; fi < arm.fingers.length; fi++) {
          const baseCurl = fi === 0 ? 0.36 : 0.16;
          const twitchFinger = isChase
            ? Math.sin(elapsed * 11 + fi * 1.3) * 0.09
            : Math.sin(elapsed * 1.8 + fi * 0.9) * 0.035;
          arm.fingers[fi].rotation.x = baseCurl + twitchFinger;
        }
      }

      eyeGlowSpriteMat.opacity = isChase
        ? 0.94 + Math.abs(Math.sin(elapsed * 13)) * 0.06
        : 0.82 + Math.sin(elapsed * 2.2) * 0.09;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
