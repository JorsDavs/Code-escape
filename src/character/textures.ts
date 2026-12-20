import * as THREE from 'three';
import { ArchetypeId, ARCHETYPE_SPECS, createSeededRng } from './dna';

export interface CharacterTextureSet {
  skinAlbedo: THREE.CanvasTexture;
  skinBump: THREE.CanvasTexture;
  skinRoughness: THREE.CanvasTexture;
  boneAlbedo: THREE.CanvasTexture;
  boneBump: THREE.CanvasTexture;
  eyeAlbedo: THREE.CanvasTexture;
  shroudAlbedo: THREE.CanvasTexture;
  pcbAlbedo: THREE.CanvasTexture;
  pcbBump: THREE.CanvasTexture;
  glitchScreen: THREE.CanvasTexture;
  dispose: () => void;
}

export interface EnvironmentTextureSet {
  floorAlbedo: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export interface RoomTextureSet {
  wallAlbedo: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  woodAlbedo: THREE.CanvasTexture;
  fabricAlbedo: THREE.CanvasTexture;
  crtAlbedo: THREE.CanvasTexture;
  dispose: () => void;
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
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise2D(x * freq, y * freq, seed + i * 97);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return value / norm;
}

/**
 * Tileable horizontally in u in [0,1) using cylindrical coordinate embedding so wrapped meshes have zero vertical seam.
 */
function tileableFbmX(u: number, v: number, scale: number, seed: number, octaves = 4): number {
  const angle = u * Math.PI * 2;
  const cx = Math.cos(angle) * scale * 0.5 + 10.0;
  const cy = Math.sin(angle) * scale * 0.5 + 10.0;
  return fbm2D(cx + v * scale * 0.35, cy + v * scale, seed, octaves);
}

/**
 * Fully periodic in both u and v in [0,1) so repeated floor tiles have zero vertical or horizontal seams.
 */
function tileableFbmXY(u: number, v: number, scale: number, seed: number, octaves = 4): number {
  const au = u * Math.PI * 2;
  const av = v * Math.PI * 2;
  const x1 = Math.cos(au) * scale * 0.5 + Math.cos(av) * scale * 0.35 + 14.0;
  const y1 = Math.sin(au) * scale * 0.5 + Math.sin(av) * scale * 0.35 + 14.0;
  const x2 = Math.cos(au + av) * scale * 0.32 + 28.0;
  const y2 = Math.sin(au - av) * scale * 0.32 + 28.0;
  return (fbm2D(x1, y1, seed, octaves) + fbm2D(x2, y2, seed + 131, octaves)) * 0.5;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

function drawBranchingVeins(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
  count: number,
  seed: number,
  alpha: number
) {
  const rng = createSeededRng(seed);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';

  for (let i = 0; i < count; i++) {
    // Keep veins away from extreme horizontal edges (0/size) so seam stays invisible
    let x = size * (0.1 + rng() * 0.8);
    let y = rng() * size;
    let angle = rng() * Math.PI * 2;
    const steps = 12 + Math.floor(rng() * 14);
    const width = 1.3 + rng() * 1.2;

    ctx.globalAlpha = alpha * (0.5 + rng() * 0.45);
    ctx.beginPath();
    ctx.moveTo(x, y);

    for (let s = 0; s < steps; s++) {
      angle += (rng() - 0.5) * 0.65;
      const len = 5 + rng() * 7;
      x += Math.cos(angle) * len;
      y += Math.sin(angle) * len;
      ctx.lineWidth = Math.max(0.35, width * (1 - s / steps));
      ctx.lineTo(x, y);

      if (s > 3 && rng() < 0.25) {
        const bx = x;
        const by = y;
        let bAngle = angle + (rng() > 0.5 ? 0.65 : -0.65);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx, by);
        let cx = bx;
        let cy = by;
        for (let b = 0; b < 5; b++) {
          bAngle += (rng() - 0.5) * 0.5;
          cx += Math.cos(bAngle) * 4.5;
          cy += Math.sin(bAngle) * 4.5;
          ctx.lineWidth = Math.max(0.25, width * 0.42 * (1 - b / 5));
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawScarsAndLacerations(
  albedoCtx: CanvasRenderingContext2D,
  bumpCtx: CanvasRenderingContext2D,
  roughCtx: CanvasRenderingContext2D,
  size: number,
  seed: number,
  isFlayed: boolean
) {
  const rng = createSeededRng(seed + 511);
  const scarCount = isFlayed ? 16 : 9;

  for (let i = 0; i < scarCount; i++) {
    const sx = size * (0.12 + rng() * 0.76);
    const sy = size * (0.08 + rng() * 0.84);
    const angle = rng() * Math.PI * 2;
    const length = 22 + rng() * 54;
    const ex = sx + Math.cos(angle) * length;
    const ey = sy + Math.sin(angle) * length;
    const cx = (sx + ex) * 0.5 + (rng() - 0.5) * 18;
    const cy = (sy + ey) * 0.5 + (rng() - 0.5) * 18;

    albedoCtx.save();
    albedoCtx.strokeStyle = isFlayed ? 'rgba(22, 2, 3, 0.92)' : 'rgba(58, 7, 9, 0.85)';
    albedoCtx.lineWidth = 2.5 + rng() * 3.2;
    albedoCtx.lineCap = 'round';
    albedoCtx.beginPath();
    albedoCtx.moveTo(sx, sy);
    albedoCtx.quadraticCurveTo(cx, cy, ex, ey);
    albedoCtx.stroke();

    // Dried blood drip streaks beneath lacerations
    for (let d = 0; d < 2; d++) {
      const dx = sx + (ex - sx) * (0.25 + d * 0.45);
      const dy = sy + (ey - sy) * (0.25 + d * 0.45);
      albedoCtx.strokeStyle = 'rgba(42, 4, 6, 0.72)';
      albedoCtx.lineWidth = 1.4 + rng() * 1.6;
      albedoCtx.beginPath();
      albedoCtx.moveTo(dx, dy);
      albedoCtx.lineTo(dx + (rng() - 0.5) * 4, dy + 14 + rng() * 26);
      albedoCtx.stroke();
    }

    albedoCtx.strokeStyle = isFlayed ? 'rgba(155, 82, 74, 0.52)' : 'rgba(140, 124, 115, 0.34)';
    albedoCtx.lineWidth = 1.0;
    albedoCtx.beginPath();
    albedoCtx.moveTo(sx + 1.4, sy + 1.4);
    albedoCtx.quadraticCurveTo(cx + 1.4, cy + 1.4, ex + 1.4, ey + 1.4);
    albedoCtx.stroke();
    albedoCtx.restore();

    bumpCtx.save();
    bumpCtx.strokeStyle = 'rgba(24, 24, 24, 0.82)';
    bumpCtx.lineWidth = 2.8;
    bumpCtx.lineCap = 'round';
    bumpCtx.beginPath();
    bumpCtx.moveTo(sx, sy);
    bumpCtx.quadraticCurveTo(cx, cy, ex, ey);
    bumpCtx.stroke();
    bumpCtx.restore();

    roughCtx.save();
    roughCtx.strokeStyle = 'rgba(30, 30, 30, 0.85)';
    roughCtx.lineWidth = 3.5;
    roughCtx.lineCap = 'round';
    roughCtx.beginPath();
    roughCtx.moveTo(sx, sy);
    roughCtx.quadraticCurveTo(cx, cy, ex, ey);
    roughCtx.stroke();
    roughCtx.restore();
  }
}

export function createCharacterTextures(
  archetype: ArchetypeId,
  seed: number,
  maxAnisotropy: number
): CharacterTextureSet {
  const spec = ARCHETYPE_SPECS[archetype];
  const size = 512;

  const skinAlbedoCanvas = document.createElement('canvas');
  const skinBumpCanvas = document.createElement('canvas');
  const skinRoughCanvas = document.createElement('canvas');
  skinAlbedoCanvas.width = skinBumpCanvas.width = skinRoughCanvas.width = size;
  skinAlbedoCanvas.height = skinBumpCanvas.height = skinRoughCanvas.height = size;

  const aCtx = skinAlbedoCanvas.getContext('2d')!;
  const bCtx = skinBumpCanvas.getContext('2d')!;
  const rCtx = skinRoughCanvas.getContext('2d')!;

  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const baseRgb = hexToRgb(spec.baseColorHex);
  const bruiseRgb = hexToRgb(spec.bruiseColorHex);
  const veinRgb = hexToRgb(spec.veinColorHex);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      // Cylindrical wrapping in U eliminates any UV seam line
      const macro = tileableFbmX(u, v, 5.5, seed, 4);
      const lividity = tileableFbmX(u, v, 9.0, seed + 23, 3);
      const pores = tileableFbmX(u, v, 36.0, seed + 109, 2);
      const striae =
        archetype === 'flayed'
          ? Math.abs(Math.sin(v * 70 + macro * 5.0)) * 0.55
          : tileableFbmX(u, v, 14.0, seed + 307, 3);

      let rgb = mixRgb(baseRgb, bruiseRgb, Math.pow(lividity, 1.25) * 0.72);
      if (archetype === 'flayed') {
        rgb = mixRgb(rgb, [145, 62, 54], striae * 0.45);
      } else {
        rgb = mixRgb(rgb, veinRgb, Math.max(0, macro - 0.56) * 1.1);
      }

      const poreShade = (pores - 0.5) * 22;
      aImg.data[idx] = Math.max(0, Math.min(255, rgb[0] + poreShade));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, rgb[1] + poreShade));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, rgb[2] + poreShade));
      aImg.data[idx + 3] = 255;

      const bumpVal = Math.max(
        0,
        Math.min(255, Math.round(128 + (pores - 0.5) * 90 + (striae - 0.5) * 65))
      );
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bumpVal;
      bImg.data[idx + 3] = 255;

      const roughBase = archetype === 'flayed' ? 72 : 148;
      const roughVal = Math.max(
        28,
        Math.min(230, Math.round(roughBase + (lividity - 0.5) * 80 - striae * 28))
      );
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  drawBranchingVeins(
    aCtx,
    size,
    spec.veinColorHex,
    archetype === 'flayed' ? 38 : 26,
    seed + 77,
    archetype === 'flayed' ? 0.62 : 0.42
  );
  drawScarsAndLacerations(aCtx, bCtx, rCtx, size, seed, archetype === 'flayed');

  // Bone texture
  const boneSize = 256;
  const boneAlbedoCanvas = document.createElement('canvas');
  const boneBumpCanvas = document.createElement('canvas');
  boneAlbedoCanvas.width = boneBumpCanvas.width = boneSize;
  boneAlbedoCanvas.height = boneBumpCanvas.height = boneSize;
  const baCtx = boneAlbedoCanvas.getContext('2d')!;
  const bbCtx = boneBumpCanvas.getContext('2d')!;
  const baImg = baCtx.createImageData(boneSize, boneSize);
  const bbImg = bbCtx.createImageData(boneSize, boneSize);
  const boneRgb = hexToRgb(spec.boneColorHex);

  for (let y = 0; y < boneSize; y++) {
    const v = y / boneSize;
    for (let x = 0; x < boneSize; x++) {
      const u = x / boneSize;
      const idx = (y * boneSize + x) * 4;
      const grain = tileableFbmX(u, v, 8.0, seed + 401, 3);
      const pit = tileableFbmX(u, v, 24.0, seed + 499, 2);
      const stain = Math.max(0, grain - 0.4) * 0.72;
      const rgb = mixRgb(boneRgb, [42, 30, 21], stain);
      baImg.data[idx] = rgb[0];
      baImg.data[idx + 1] = rgb[1];
      baImg.data[idx + 2] = rgb[2];
      baImg.data[idx + 3] = 255;

      const bVal = Math.max(
        0,
        Math.min(255, Math.round(128 + (pit - 0.5) * 105 + (grain - 0.5) * 55))
      );
      bbImg.data[idx] = bbImg.data[idx + 1] = bbImg.data[idx + 2] = bVal;
      bbImg.data[idx + 3] = 255;
    }
  }
  baCtx.putImageData(baImg, 0, 0);
  bbCtx.putImageData(bbImg, 0, 0);

  // Bloodshot staring horror eye with pale cataract iris & razor pinhole pupil
  const eyeSize = 256;
  const eyeCanvas = document.createElement('canvas');
  eyeCanvas.width = eyeCanvas.height = eyeSize;
  const eCtx = eyeCanvas.getContext('2d')!;
  eCtx.fillStyle = spec.eyeScleraHex;
  eCtx.fillRect(0, 0, eyeSize, eyeSize);

  drawBranchingVeins(eCtx, eyeSize, '#4a0606', 44, seed + 888, 0.85);

  const cx = eyeSize / 2;
  const cy = eyeSize / 2;
  const irisGrad = eCtx.createRadialGradient(cx, cy, 1, cx, cy, 24);
  irisGrad.addColorStop(0, '#000000');
  irisGrad.addColorStop(0.18, '#020101');
  irisGrad.addColorStop(0.24, '#b8a99e');
  irisGrad.addColorStop(0.58, '#54463e');
  irisGrad.addColorStop(0.84, '#1c0505');
  irisGrad.addColorStop(1, 'rgba(42, 6, 6, 0)');
  eCtx.fillStyle = irisGrad;
  eCtx.beginPath();
  eCtx.arc(cx, cy, 26, 0, Math.PI * 2);
  eCtx.fill();

  // Sharp predatory pinhole pupil
  eCtx.fillStyle = '#000000';
  eCtx.beginPath();
  eCtx.arc(cx, cy, 3.8, 0, Math.PI * 2);
  eCtx.fill();

  // Shroud tattered cloth texture
  const shroudCanvas = document.createElement('canvas');
  shroudCanvas.width = shroudCanvas.height = 256;
  const sCtx = shroudCanvas.getContext('2d')!;
  const sImg = sCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 256;
    for (let x = 0; x < 256; x++) {
      const idx = (y * 256 + x) * 4;
      const weave = x % 4 === 0 || y % 4 === 0 ? 12 : 0;
      const grime = fbm2D(x / 30, y / 30, seed + 613, 3);
      // Darker soiled hem at bottom
      const hemStain = (1 - v) * 14;
      const base = Math.max(10, 22 + grime * 28 - weave * 0.4 - hemStain);
      sImg.data[idx] = base + 3;
      sImg.data[idx + 1] = base + 2;
      sImg.data[idx + 2] = base;
      sImg.data[idx + 3] = 255;
    }
  }
  sCtx.putImageData(sImg, 0, 0);

  const configureMap = (canvas: HTMLCanvasElement, isColor: boolean, repeat = 1) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = Math.min(8, maxAnisotropy);
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  };

  const skinAlbedo = configureMap(skinAlbedoCanvas, true, 1);
  const skinBump = configureMap(skinBumpCanvas, false, 1);
  const skinRoughness = configureMap(skinRoughCanvas, false, 1);
  const boneAlbedo = configureMap(boneAlbedoCanvas, true, 2);
  const boneBump = configureMap(boneBumpCanvas, false, 2);

  const eyeAlbedo = new THREE.CanvasTexture(eyeCanvas);
  eyeAlbedo.colorSpace = THREE.SRGBColorSpace;
  eyeAlbedo.anisotropy = Math.min(8, maxAnisotropy);
  eyeAlbedo.needsUpdate = true;

  const shroudAlbedo = configureMap(shroudCanvas, true, 2);

  // Motherboard PCB texture (dark solder mask + copper/gold traces + IC solder pads)
  const pcbSize = 256;
  const pcbCanvas = document.createElement('canvas');
  const pcbBumpCanvas = document.createElement('canvas');
  pcbCanvas.width = pcbBumpCanvas.width = pcbSize;
  pcbCanvas.height = pcbBumpCanvas.height = pcbSize;
  const pCtx = pcbCanvas.getContext('2d')!;
  const pbCtx = pcbBumpCanvas.getContext('2d')!;

  pCtx.fillStyle = archetype === 'flayed' ? '#1c0a0a' : archetype === 'mire' ? '#0b0e0d' : '#081b12';
  pCtx.fillRect(0, 0, pcbSize, pcbSize);
  pbCtx.fillStyle = '#606060';
  pbCtx.fillRect(0, 0, pcbSize, pcbSize);

  const pcbRng = createSeededRng(seed + 909);
  pCtx.strokeStyle = archetype === 'mire' ? '#6c5a37' : '#287a4a';
  pbCtx.strokeStyle = '#9a9a9a';
  pCtx.lineWidth = 2;
  pbCtx.lineWidth = 2;

  for (let i = 0; i < 42; i++) {
    let x = Math.floor(pcbRng() * 16) * 16 + 8;
    let y = Math.floor(pcbRng() * 16) * 16 + 8;
    pCtx.beginPath();
    pbCtx.beginPath();
    pCtx.moveTo(x, y);
    pbCtx.moveTo(x, y);
    const segs = 3 + Math.floor(pcbRng() * 4);
    for (let s = 0; s < segs; s++) {
      const dx = (Math.floor(pcbRng() * 3) - 1) * 24;
      const dy = (Math.floor(pcbRng() * 3) - 1) * 24;
      x = Math.max(8, Math.min(pcbSize - 8, x + dx));
      y = Math.max(8, Math.min(pcbSize - 8, y + dy));
      pCtx.lineTo(x, y);
      pbCtx.lineTo(x, y);
    }
    pCtx.stroke();
    pbCtx.stroke();

    // Gold solder via pads
    pCtx.fillStyle = '#c89e47';
    pCtx.beginPath();
    pCtx.arc(x, y, 3, 0, Math.PI * 2);
    pCtx.fill();
    pbCtx.fillStyle = '#d8d8d8';
    pbCtx.beginPath();
    pbCtx.arc(x, y, 3, 0, Math.PI * 2);
    pbCtx.fill();
  }

  // Silkscreen bug warning & IC footprint rectangles
  pCtx.strokeStyle = 'rgba(210, 215, 205, 0.45)';
  pCtx.lineWidth = 1.2;
  pCtx.strokeRect(20, 22, 64, 40);
  pCtx.strokeRect(148, 134, 78, 52);
  pCtx.fillStyle = 'rgba(235, 235, 225, 0.72)';
  pCtx.font = 'bold 13px monospace';
  pCtx.fillText('BUG_0x00', 24, 46);
  pCtx.fillText('SYS_ERR', 156, 164);

  // Cracked diagnostic error OLED screen texture
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = screenCanvas.height = 256;
  const gCtx = screenCanvas.getContext('2d')!;
  gCtx.fillStyle = '#05080a';
  gCtx.fillRect(0, 0, 256, 256);

  // Scanlines & glitched dead pixel bands
  for (let y = 0; y < 256; y += 4) {
    gCtx.fillStyle = y % 16 === 0 ? 'rgba(220, 38, 38, 0.32)' : 'rgba(20, 184, 166, 0.14)';
    gCtx.fillRect(0, y, 256, 2);
  }
  gCtx.fillStyle = '#ef4444';
  gCtx.font = 'bold 28px monospace';
  gCtx.fillText('FATAL', 24, 92);
  gCtx.fillStyle = '#2dd4bf';
  gCtx.font = 'bold 34px monospace';
  gCtx.fillText('BUG://', 24, 138);
  gCtx.fillStyle = '#fca5a5';
  gCtx.font = 'bold 18px monospace';
  gCtx.fillText('0xDEAD_CORE', 24, 174);

  // Screen shatter cracks
  gCtx.strokeStyle = '#000000';
  gCtx.lineWidth = 3;
  gCtx.beginPath();
  gCtx.moveTo(190, 20);
  gCtx.lineTo(130, 118);
  gCtx.lineTo(165, 220);
  gCtx.moveTo(130, 118);
  gCtx.lineTo(35, 165);
  gCtx.stroke();

  const pcbAlbedo = configureMap(pcbCanvas, true, 1);
  const pcbBump = configureMap(pcbBumpCanvas, false, 1);
  const glitchScreen = configureMap(screenCanvas, true, 1);

  return {
    skinAlbedo,
    skinBump,
    skinRoughness,
    boneAlbedo,
    boneBump,
    eyeAlbedo,
    shroudAlbedo,
    pcbAlbedo,
    pcbBump,
    glitchScreen,
    dispose: () => {
      skinAlbedo.dispose();
      skinBump.dispose();
      skinRoughness.dispose();
      boneAlbedo.dispose();
      boneBump.dispose();
      eyeAlbedo.dispose();
      shroudAlbedo.dispose();
      pcbAlbedo.dispose();
      pcbBump.dispose();
      glitchScreen.dispose();
    },
  };
}

export function createEnvironmentTextures(maxAnisotropy: number): EnvironmentTextureSet {
  const size = 512;
  const floorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  floorCanvas.width = roughCanvas.width = size;
  floorCanvas.height = roughCanvas.height = size;

  const fCtx = floorCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const fImg = fCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      const grit = tileableFbmXY(u, v, 8.0, 17, 4);
      const puddle = tileableFbmXY(u, v, 2.2, 89, 3);
      const grain = tileableFbmXY(u, v, 26.0, 211, 2);

      // Subtle dark concrete slab expansion joints
      const seamX = x % 256 < 2 ? 0.72 : 1.0;
      const seamY = y % 256 < 2 ? 0.72 : 1.0;
      const seam = Math.min(seamX, seamY);

      // Smooth seamless dampness + subtle dark crimson bloodstains on concrete
      const wetFactor = smoothstep(0.46, 0.72, puddle);
      const bloodFactor = smoothstep(0.62, 0.76, tileableFbmXY(u, v, 3.0, 331, 3));
      const baseLum = (13 + grit * 14 + grain * 5) * seam * (1 - wetFactor * 0.42);
      fImg.data[idx] = Math.round(baseLum + bloodFactor * 22);
      fImg.data[idx + 1] = Math.round(baseLum * (1 - bloodFactor * 0.58));
      fImg.data[idx + 2] = Math.round(baseLum * (1 - bloodFactor * 0.58));
      fImg.data[idx + 3] = 255;

      const roughVal = Math.round(
        215 - wetFactor * 150 - bloodFactor * 55 + (grain - 0.5) * 24
      );
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = Math.max(24, Math.min(245, roughVal));
      rImg.data[idx + 3] = 255;
    }
  }
  fCtx.putImageData(fImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const floorAlbedo = new THREE.CanvasTexture(floorCanvas);
  floorAlbedo.wrapS = floorAlbedo.wrapT = THREE.RepeatWrapping;
  floorAlbedo.repeat.set(4, 4);
  floorAlbedo.colorSpace = THREE.SRGBColorSpace;
  floorAlbedo.anisotropy = Math.min(8, maxAnisotropy);

  const floorRoughness = new THREE.CanvasTexture(roughCanvas);
  floorRoughness.wrapS = floorRoughness.wrapT = THREE.RepeatWrapping;
  floorRoughness.repeat.set(4, 4);
  floorRoughness.anisotropy = Math.min(8, maxAnisotropy);

  // Soft radial contact shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.48)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 256, 256);

  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  return {
    floorAlbedo,
    floorRoughness,
    contactShadow,
    dispose: () => {
      floorAlbedo.dispose();
      floorRoughness.dispose();
      contactShadow.dispose();
    },
  };
}

export function createRoomTextures(maxAnisotropy: number): RoomTextureSet {
  const size = 512;

  // 1. Peeling damp moldy plaster/concrete wall texture with water streaks & grime
  const wallCanvas = document.createElement('canvas');
  const wallBumpCanvas = document.createElement('canvas');
  wallCanvas.width = wallBumpCanvas.width = size;
  wallCanvas.height = wallBumpCanvas.height = size;
  const wCtx = wallCanvas.getContext('2d')!;
  const wbCtx = wallBumpCanvas.getContext('2d')!;
  const wImg = wCtx.createImageData(size, size);
  const wbImg = wbCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      const plaster = tileableFbmXY(u, v, 5.0, 41, 4);
      const damp = tileableFbmXY(u, v, 2.5, 97, 3);
      const streak = tileableFbmX(u, v * 0.25, 16.0, 183, 3);
      const bottomGrime = Math.pow(1 - v, 2.4) * 0.65;
      const topGrime = Math.pow(v, 3.0) * 0.4;
      const stain = Math.max(0, damp - 0.42) * 0.85 + Math.max(0, streak - 0.55) * 0.55;

      const base = 52 + plaster * 26 - stain * 28 - bottomGrime * 24 - topGrime * 16;
      wImg.data[idx] = Math.max(12, Math.min(115, base + (plaster - 0.5) * 8));
      wImg.data[idx + 1] = Math.max(12, Math.min(115, base - 2));
      wImg.data[idx + 2] = Math.max(10, Math.min(110, base - 6));
      wImg.data[idx + 3] = 255;

      const bump = Math.max(20, Math.min(240, 128 + (plaster - 0.5) * 90 + (streak - 0.5) * 40));
      wbImg.data[idx] = wbImg.data[idx + 1] = wbImg.data[idx + 2] = bump;
      wbImg.data[idx + 3] = 255;
    }
  }
  wCtx.putImageData(wImg, 0, 0);
  wbCtx.putImageData(wbImg, 0, 0);

  // Subtle claw scratches & dried blood smear on wall
  wCtx.strokeStyle = 'rgba(42, 6, 7, 0.55)';
  wCtx.lineCap = 'round';
  for (let s = 0; s < 4; s++) {
    wCtx.lineWidth = 2.2;
    wCtx.beginPath();
    wCtx.moveTo(145 + s * 11, 185);
    wCtx.lineTo(140 + s * 12, 275 + (s % 2) * 18);
    wCtx.stroke();
  }

  // 2. Aged dark rotting wood grain for desk & cabinet
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = woodCanvas.height = 256;
  const wdCtx = woodCanvas.getContext('2d')!;
  const wdImg = wdCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 256;
    for (let x = 0; x < 256; x++) {
      const u = x / 256;
      const idx = (y * 256 + x) * 4;
      const grain = Math.sin(u * 48 + tileableFbmXY(u, v, 4.0, 223, 3) * 7.0) * 0.5 + 0.5;
      const dirt = tileableFbmXY(u, v, 3.0, 317, 3);
      const lum = 22 + grain * 18 - dirt * 10;
      wdImg.data[idx] = Math.max(10, lum + 10);
      wdImg.data[idx + 1] = Math.max(8, lum + 2);
      wdImg.data[idx + 2] = Math.max(6, lum - 3);
      wdImg.data[idx + 3] = 255;
    }
  }
  wdCtx.putImageData(wdImg, 0, 0);

  // 3. Stained mattress / bedding fabric
  const fabCanvas = document.createElement('canvas');
  fabCanvas.width = fabCanvas.height = 256;
  const fbCtx = fabCanvas.getContext('2d')!;
  const fbImg = fbCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 256;
    for (let x = 0; x < 256; x++) {
      const u = x / 256;
      const idx = (y * 256 + x) * 4;
      const grime = tileableFbmXY(u, v, 3.5, 409, 4);
      const blood = smoothstep(0.62, 0.78, tileableFbmXY(u, v, 2.2, 511, 3));
      const base = 74 - grime * 28;
      fbImg.data[idx] = Math.min(125, base + blood * 34);
      fbImg.data[idx + 1] = Math.max(12, base * (1 - blood * 0.52) - 4);
      fbImg.data[idx + 2] = Math.max(12, base * (1 - blood * 0.58) - 8);
      fbImg.data[idx + 3] = 255;
    }
  }
  fbCtx.putImageData(fbImg, 0, 0);

  // 4. Desk CRT Monitor Glitch Screen
  const crtCanvas = document.createElement('canvas');
  crtCanvas.width = crtCanvas.height = 256;
  const cCtx = crtCanvas.getContext('2d')!;
  cCtx.fillStyle = '#04090a';
  cCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    cCtx.fillStyle = y % 20 === 0 ? 'rgba(220, 38, 38, 0.25)' : 'rgba(20, 184, 166, 0.14)';
    cCtx.fillRect(0, y, 256, 2);
  }
  cCtx.fillStyle = '#ef4444';
  cCtx.font = 'bold 24px monospace';
  cCtx.fillText('KERNEL PANIC', 28, 72);
  cCtx.fillStyle = '#2dd4bf';
  cCtx.font = 'bold 28px monospace';
  cCtx.fillText('BUG_FOUND', 28, 122);
  cCtx.fillStyle = '#fca5a5';
  cCtx.font = 'bold 17px monospace';
  cCtx.fillText('> DO NOT TURN AROUND', 24, 168);
  cCtx.fillText('> 0x0000DEAD', 24, 198);

  const prep = (canvas: HTMLCanvasElement, srgb: boolean, rx = 1, ry = 1) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = Math.min(8, maxAnisotropy);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const wallAlbedo = prep(wallCanvas, true, 2, 1);
  const wallBump = prep(wallBumpCanvas, false, 2, 1);
  const woodAlbedo = prep(woodCanvas, true, 1, 1);
  const fabricAlbedo = prep(fabCanvas, true, 1, 1);
  const crtAlbedo = prep(crtCanvas, true, 1, 1);

  return {
    wallAlbedo,
    wallBump,
    woodAlbedo,
    fabricAlbedo,
    crtAlbedo,
    dispose: () => {
      wallAlbedo.dispose();
      wallBump.dispose();
      woodAlbedo.dispose();
      fabricAlbedo.dispose();
      crtAlbedo.dispose();
    },
  };
}
