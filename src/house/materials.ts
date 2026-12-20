import * as THREE from 'three';
import { createSeededRng } from '../character/dna';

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
    freq *= 2.02;
  }
  return value / norm;
}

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

export interface HouseMaterialLibrary {
  wallMat: THREE.MeshStandardMaterial;
  exteriorWallMat: THREE.MeshStandardMaterial;
  ceilingMat: THREE.MeshStandardMaterial;
  woodFloorMat: THREE.MeshStandardMaterial;
  tileFloorMat: THREE.MeshStandardMaterial;
  porchConcreteMat: THREE.MeshStandardMaterial;
  groundEarthMat: THREE.MeshStandardMaterial;
  oakWoodMat: THREE.MeshStandardMaterial;
  darkCabinetWoodMat: THREE.MeshStandardMaterial;
  rustedIronMat: THREE.MeshStandardMaterial;
  darkSteelMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  mattressMat: THREE.MeshStandardMaterial;
  sofaFabricMat: THREE.MeshStandardMaterial;
  rugMat: THREE.MeshStandardMaterial;
  blanketMat: THREE.MeshStandardMaterial;
  crtBeigeMat: THREE.MeshStandardMaterial;
  crtScreenMat: THREE.MeshStandardMaterial;
  exitSignMat: THREE.MeshStandardMaterial;
  keypadLedLockedMat: THREE.MeshStandardMaterial;
  keypadLedUnlockedMat: THREE.MeshStandardMaterial;
  bulbMat: THREE.MeshStandardMaterial;
  windowPaneMat: THREE.MeshStandardMaterial;
  mirrorMat: THREE.MeshStandardMaterial;
  pitchVoidMat: THREE.MeshBasicMaterial;
  cableMat: THREE.MeshStandardMaterial;
  clueNoteMat: THREE.MeshStandardMaterial;
  barkMat: THREE.MeshStandardMaterial;
  utilityPoleMat: THREE.MeshStandardMaterial;
  ceramicInsulatorMat: THREE.MeshStandardMaterial;
  foliageMat: THREE.MeshStandardMaterial;
  leafSprayMat: THREE.MeshStandardMaterial;
  fallenLeafMat: THREE.MeshStandardMaterial;
  dirtPathMat: THREE.MeshStandardMaterial;
  streetLampBulbMat: THREE.MeshStandardMaterial;
  updateStudyDigit: (digit: string) => void;
  dispose: () => void;
}

export function createHouseMaterials(
  maxAnisotropy: number,
  studyDigit: string
): HouseMaterialLibrary {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = (canvas: HTMLCanvasElement, srgb: boolean, rx = 1, ry = 1) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = Math.min(8, maxAnisotropy);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    textures.push(tex);
    return tex;
  };

  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // 1. Aged Hardwood Plank Floor (512x512 tileable)
  const wfSize = 512;
  const wfCanvas = document.createElement('canvas');
  const wfRoughCanvas = document.createElement('canvas');
  wfCanvas.width = wfRoughCanvas.width = wfSize;
  wfCanvas.height = wfRoughCanvas.height = wfSize;
  const wfCtx = wfCanvas.getContext('2d')!;
  const wfrCtx = wfRoughCanvas.getContext('2d')!;
  const wfImg = wfCtx.createImageData(wfSize, wfSize);
  const wfrImg = wfrCtx.createImageData(wfSize, wfSize);

  const plankRows = 8;
  const plankH = wfSize / plankRows;
  for (let y = 0; y < wfSize; y++) {
    const v = y / wfSize;
    const row = Math.floor(y / plankH);
    const rowEdge = y % plankH < 2 || y % plankH > plankH - 2;
    const rowOffset = (row % 2) * 0.5;
    for (let x = 0; x < wfSize; x++) {
      const u = x / wfSize;
      const idx = (y * wfSize + x) * 4;
      const uShifted = (u + rowOffset) % 1;
      const col = Math.floor(uShifted * 2);
      const colEdge = Math.floor(uShifted * 256) % 128 < 2;
      const plankSeed = row * 17 + col * 31;

      const grain =
        Math.sin(v * 96 + tileableFbmXY(u, v, 5.0, 29 + plankSeed, 3) * 8.0) * 0.5 + 0.5;
      const grime = tileableFbmXY(u, v, 3.2, 71, 4);
      const stain = smoothstep(0.62, 0.8, tileableFbmXY(u, v, 2.4, 313, 3));
      const plankTone = 0.82 + hash2D(row, col, 99) * 0.34;
      const seamFactor = rowEdge || colEdge ? 0.32 : 1.0;

      const lum = (30 + grain * 18 - grime * 11) * plankTone * seamFactor;
      wfImg.data[idx] = Math.max(8, Math.min(95, lum + 15 + stain * 18));
      wfImg.data[idx + 1] = Math.max(6, Math.min(82, (lum + 5) * (1 - stain * 0.45)));
      wfImg.data[idx + 2] = Math.max(5, Math.min(70, (lum - 2) * (1 - stain * 0.52)));
      wfImg.data[idx + 3] = 255;

      const rough = rowEdge || colEdge ? 235 : 175 - grain * 36 - stain * 55 + grime * 35;
      wfrImg.data[idx] = wfrImg.data[idx + 1] = wfrImg.data[idx + 2] = Math.max(40, Math.min(245, rough));
      wfrImg.data[idx + 3] = 255;
    }
  }
  wfCtx.putImageData(wfImg, 0, 0);
  wfrCtx.putImageData(wfrImg, 0, 0);

  const woodFloorAlbedo = trackTex(wfCanvas, true, 5, 4);
  const woodFloorRough = trackTex(wfRoughCanvas, false, 5, 4);

  // 2. Grimy Kitchen Checkered Tile Floor (256x256)
  const ktSize = 256;
  const ktCanvas = document.createElement('canvas');
  ktCanvas.width = ktCanvas.height = ktSize;
  const ktCtx = ktCanvas.getContext('2d')!;
  const ktImg = ktCtx.createImageData(ktSize, ktSize);
  for (let y = 0; y < ktSize; y++) {
    const v = y / ktSize;
    for (let x = 0; x < ktSize; x++) {
      const u = x / ktSize;
      const idx = (y * ktSize + x) * 4;
      const tx = Math.floor(u * 4);
      const ty = Math.floor(v * 4);
      const grout = x % 64 < 3 || y % 64 < 3;
      const lightTile = (tx + ty) % 2 === 0;
      const dirt = tileableFbmXY(u, v, 4.5, 419, 3);
      const base = grout ? 16 : lightTile ? 68 - dirt * 28 : 26 - dirt * 10;
      ktImg.data[idx] = Math.max(10, base + 4);
      ktImg.data[idx + 1] = Math.max(10, base + 3);
      ktImg.data[idx + 2] = Math.max(9, base - 1);
      ktImg.data[idx + 3] = 255;
    }
  }
  ktCtx.putImageData(ktImg, 0, 0);
  const tileFloorAlbedo = trackTex(ktCanvas, true, 3, 3);

  // 3. Peeling Damp Plaster / Moldy Wallpaper (512x512)
  const wSize = 512;
  const wCanvas = document.createElement('canvas');
  const wbCanvas = document.createElement('canvas');
  wCanvas.width = wbCanvas.width = wSize;
  wCanvas.height = wbCanvas.height = wSize;
  const wCtx = wCanvas.getContext('2d')!;
  const wbCtx = wbCanvas.getContext('2d')!;
  const wImg = wCtx.createImageData(wSize, wSize);
  const wbImg = wbCtx.createImageData(wSize, wSize);
  for (let y = 0; y < wSize; y++) {
    const v = y / wSize;
    for (let x = 0; x < wSize; x++) {
      const u = x / wSize;
      const idx = (y * wSize + x) * 4;
      const plaster = tileableFbmXY(u, v, 5.5, 43, 4);
      const damp = tileableFbmXY(u, v, 2.2, 97, 3);
      const stripe = Math.sin(u * Math.PI * 32) * 0.5 + 0.5;
      const bottomDirt = Math.pow(1 - v, 2.2) * 0.6;
      const stain = Math.max(0, damp - 0.44) * 0.85;
      const base = 54 + plaster * 22 + stripe * 7 - stain * 26 - bottomDirt * 24;
      wImg.data[idx] = Math.max(14, Math.min(110, base + 4));
      wImg.data[idx + 1] = Math.max(14, Math.min(106, base));
      wImg.data[idx + 2] = Math.max(12, Math.min(98, base - 5));
      wImg.data[idx + 3] = 255;

      const bump = Math.max(20, Math.min(240, 128 + (plaster - 0.5) * 90));
      wbImg.data[idx] = wbImg.data[idx + 1] = wbImg.data[idx + 2] = bump;
      wbImg.data[idx + 3] = 255;
    }
  }
  wCtx.putImageData(wImg, 0, 0);
  wbCtx.putImageData(wbImg, 0, 0);
  const wallAlbedo = trackTex(wCanvas, true, 3, 1);
  const wallBump = trackTex(wbCanvas, false, 3, 1);

  // 4. Aged Wardrobe / Furniture Oak Wood Grain (256x256)
  const owCanvas = document.createElement('canvas');
  owCanvas.width = owCanvas.height = 256;
  const owCtx = owCanvas.getContext('2d')!;
  const owImg = owCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 256;
    for (let x = 0; x < 256; x++) {
      const u = x / 256;
      const idx = (y * 256 + x) * 4;
      const grain = Math.sin(u * 44 + tileableFbmXY(u, v, 4.0, 223, 3) * 6.5) * 0.5 + 0.5;
      const dirt = tileableFbmXY(u, v, 3.0, 317, 3);
      const lum = 28 + grain * 20 - dirt * 10;
      owImg.data[idx] = Math.max(10, lum + 16);
      owImg.data[idx + 1] = Math.max(8, lum + 5);
      owImg.data[idx + 2] = Math.max(6, lum - 3);
      owImg.data[idx + 3] = 255;
    }
  }
  owCtx.putImageData(owImg, 0, 0);
  const oakAlbedo = trackTex(owCanvas, true, 1, 1);

  // 5. Stained Fabric / Mattress (256x256)
  const fbCanvas = document.createElement('canvas');
  fbCanvas.width = fbCanvas.height = 256;
  const fbCtx = fbCanvas.getContext('2d')!;
  const fbImg = fbCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 256;
    for (let x = 0; x < 256; x++) {
      const u = x / 256;
      const idx = (y * 256 + x) * 4;
      const grime = tileableFbmXY(u, v, 3.5, 409, 4);
      const blood = smoothstep(0.64, 0.78, tileableFbmXY(u, v, 2.4, 511, 3));
      const base = 76 - grime * 28;
      fbImg.data[idx] = Math.min(130, base + blood * 34);
      fbImg.data[idx + 1] = Math.max(14, base * (1 - blood * 0.54) - 4);
      fbImg.data[idx + 2] = Math.max(14, base * (1 - blood * 0.6) - 8);
      fbImg.data[idx + 3] = 255;
    }
  }
  fbCtx.putImageData(fbImg, 0, 0);
  const fabricAlbedo = trackTex(fbCanvas, true, 1, 1);

  // 6. Tattered Crimson Hallway Runner Rug (256x256)
  const rugCanvas = document.createElement('canvas');
  rugCanvas.width = rugCanvas.height = 256;
  const rCtx = rugCanvas.getContext('2d')!;
  rCtx.fillStyle = '#381112';
  rCtx.fillRect(0, 0, 256, 256);
  rCtx.strokeStyle = '#6b4e2b';
  rCtx.lineWidth = 10;
  rCtx.strokeRect(18, 12, 220, 232);
  rCtx.strokeStyle = '#22090a';
  rCtx.lineWidth = 4;
  rCtx.strokeRect(32, 24, 192, 208);
  const rugRng = createSeededRng(102);
  for (let i = 0; i < 45; i++) {
    rCtx.fillStyle = `rgba(10, 8, 7, ${0.18 + rugRng() * 0.25})`;
    rCtx.beginPath();
    rCtx.arc(rugRng() * 256, rugRng() * 256, 6 + rugRng() * 18, 0, Math.PI * 2);
    rCtx.fill();
  }
  const rugAlbedo = trackTex(rugCanvas, true, 1, 4);

  // 7. Study CRT Terminal Screen showing CodeEscape Digit Clue
  const crtCanvas = document.createElement('canvas');
  crtCanvas.width = crtCanvas.height = 256;
  const cCtx = crtCanvas.getContext('2d')!;
  const drawCrtScreen = (digit: string) => {
    cCtx.fillStyle = '#030809';
    cCtx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      cCtx.fillStyle = y % 20 === 0 ? 'rgba(220, 38, 38, 0.24)' : 'rgba(20, 184, 166, 0.14)';
      cCtx.fillRect(0, y, 256, 2);
    }
    cCtx.fillStyle = '#ef4444';
    cCtx.font = 'bold 21px monospace';
    cCtx.fillText('CODE_ESCAPE OS', 20, 56);
    cCtx.fillStyle = '#2dd4bf';
    cCtx.font = 'bold 24px monospace';
    cCtx.fillText(`DIGIT[2] = ${digit}`, 20, 114);
    cCtx.fillStyle = '#fca5a5';
    cCtx.font = 'bold 16px monospace';
    cCtx.fillText('> EXIT LOCKED', 20, 162);
    cCtx.fillText('> SEARCH WARDROBES', 20, 192);
  };
  drawCrtScreen(studyDigit);
  const crtAlbedo = trackTex(crtCanvas, true, 1, 1);

  // 8. Emergency EXIT Sign Texture
  const exitCanvas = document.createElement('canvas');
  exitCanvas.width = 256;
  exitCanvas.height = 128;
  const exCtx = exitCanvas.getContext('2d')!;
  exCtx.fillStyle = '#180405';
  exCtx.fillRect(0, 0, 256, 128);
  exCtx.strokeStyle = '#991b1b';
  exCtx.lineWidth = 8;
  exCtx.strokeRect(8, 8, 240, 112);
  exCtx.fillStyle = '#ff3b30';
  exCtx.font = 'bold 68px sans-serif';
  exCtx.textAlign = 'center';
  exCtx.textBaseline = 'middle';
  exCtx.fillText('EXIT', 128, 66);
  const exitAlbedo = trackTex(exitCanvas, true, 1, 1);

  // 9. Clue Note Texture
  const noteCanvas = document.createElement('canvas');
  noteCanvas.width = noteCanvas.height = 128;
  const nCtx = noteCanvas.getContext('2d')!;
  nCtx.fillStyle = '#cfc3a7';
  nCtx.fillRect(0, 0, 128, 128);
  nCtx.fillStyle = '#3b0909';
  nCtx.font = 'bold 20px monospace';
  nCtx.fillText('CODE', 34, 48);
  nCtx.fillText('CLUE', 34, 82);
  const noteAlbedo = trackTex(noteCanvas, true, 1, 1);

  // 10. Forest Soil / Mossy Earth Ground Texture (256x256 tileable)
  const gSize = 256;
  const gCanvas = document.createElement('canvas');
  gCanvas.width = gCanvas.height = gSize;
  const gCtx = gCanvas.getContext('2d')!;
  const gImg = gCtx.createImageData(gSize, gSize);
  for (let y = 0; y < gSize; y++) {
    const v = y / gSize;
    for (let x = 0; x < gSize; x++) {
      const u = x / gSize;
      const idx = (y * gSize + x) * 4;
      const soil = tileableFbmXY(u, v, 6.0, 601, 4);
      const moss = smoothstep(0.48, 0.72, tileableFbmXY(u, v, 3.6, 719, 3));
      const grit = hash2D(x, y, 811) * 10;
      const base = 18 + soil * 18 + grit;
      gImg.data[idx] = Math.max(8, Math.min(62, base + 2 - moss * 5));
      gImg.data[idx + 1] = Math.max(10, Math.min(72, base + 4 + moss * 14));
      gImg.data[idx + 2] = Math.max(7, Math.min(54, base - 2 - moss * 4));
      gImg.data[idx + 3] = 255;
    }
  }
  gCtx.putImageData(gImg, 0, 0);
  const groundAlbedo = trackTex(gCanvas, true, 14, 14);

  // 11. Gnarled Tree Bark & Creosote Pole Texture (256x256 tileable)
  const bSize = 256;
  const bCanvas = document.createElement('canvas');
  const bbCanvas = document.createElement('canvas');
  bCanvas.width = bbCanvas.width = bSize;
  bCanvas.height = bbCanvas.height = bSize;
  const bCtx = bCanvas.getContext('2d')!;
  const bbCtx = bbCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(bSize, bSize);
  const bbImg = bbCtx.createImageData(bSize, bSize);
  for (let y = 0; y < bSize; y++) {
    const v = y / bSize;
    for (let x = 0; x < bSize; x++) {
      const u = x / bSize;
      const idx = (y * bSize + x) * 4;
      const ridge = Math.sin(u * Math.PI * 26 + tileableFbmXY(u, v, 5.0, 907, 3) * 7.5) * 0.5 + 0.5;
      const grain = tileableFbmXY(u, v, 7.5, 953, 3);
      const lum = 22 + ridge * 24 + grain * 12;
      bImg.data[idx] = Math.max(10, lum + 8);
      bImg.data[idx + 1] = Math.max(8, lum + 4);
      bImg.data[idx + 2] = Math.max(7, lum);
      bImg.data[idx + 3] = 255;

      const bump = Math.max(20, Math.min(240, 80 + ridge * 135));
      bbImg.data[idx] = bbImg.data[idx + 1] = bbImg.data[idx + 2] = bump;
      bbImg.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  bbCtx.putImageData(bbImg, 0, 0);
  const barkAlbedo = trackTex(bCanvas, true, 2, 3);
  const barkBump = trackTex(bbCanvas, false, 2, 3);

  // 12. Leaf Cluster / Foliage Mottled Texture + Organic Multi-Leaf Cutout Alpha Map (128x128)
  const fSize = 128;
  const fCanvas = document.createElement('canvas');
  const faCanvas = document.createElement('canvas');
  fCanvas.width = faCanvas.width = fSize;
  fCanvas.height = faCanvas.height = fSize;
  const fCtx = fCanvas.getContext('2d')!;
  const faCtx = faCanvas.getContext('2d')!;

  const fImg = fCtx.createImageData(fSize, fSize);
  for (let y = 0; y < fSize; y++) {
    const v = y / fSize;
    for (let x = 0; x < fSize; x++) {
      const u = x / fSize;
      const idx = (y * fSize + x) * 4;
      const n = tileableFbmXY(u, v, 6.5, 1021, 3);
      const vein = Math.abs(Math.sin((u + v) * Math.PI * 10)) * 28;
      const lum = Math.max(125, Math.min(255, 165 + n * 65 + vein));
      fImg.data[idx] = lum;
      fImg.data[idx + 1] = lum;
      fImg.data[idx + 2] = Math.max(105, lum - 15);
      fImg.data[idx + 3] = 255;
    }
  }
  fCtx.putImageData(fImg, 0, 0);

  // Paint jagged overlapping leaf cluster mask inside circle (zero square borders)
  faCtx.fillStyle = '#000000';
  faCtx.fillRect(0, 0, fSize, fSize);
  const leafMaskRng = createSeededRng(2048);
  const drawPointedLeaf = (
    cx: number,
    cy: number,
    ang: number,
    len: number,
    wid: number,
    shade: string
  ) => {
    faCtx.save();
    faCtx.translate(cx, cy);
    faCtx.rotate(ang);
    faCtx.fillStyle = shade;
    faCtx.beginPath();
    faCtx.moveTo(0, -len * 0.45);
    faCtx.bezierCurveTo(wid * 0.85, -len * 0.15, wid * 0.65, len * 0.3, 0, len * 0.55);
    faCtx.bezierCurveTo(-wid * 0.65, len * 0.3, -wid * 0.85, -len * 0.15, 0, -len * 0.45);
    faCtx.fill();
    faCtx.restore();
  };

  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + (leafMaskRng() - 0.5) * 0.35;
    const dist = i < 6 ? leafMaskRng() * 14 : 14 + leafMaskRng() * 24;
    const cx = 64 + Math.cos(a) * dist;
    const cy = 64 + Math.sin(a) * dist;
    const len = 24 + leafMaskRng() * 18;
    const wid = 13 + leafMaskRng() * 9;
    drawPointedLeaf(cx, cy, a + (leafMaskRng() - 0.5) * 0.7, len, wid, '#ffffff');
  }

  const foliageAlbedo = trackTex(fCanvas, true, 1, 1);
  const foliageAlpha = trackTex(faCanvas, false, 1, 1);

  return {
    wallMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: wallAlbedo,
        bumpMap: wallBump,
        bumpScale: 0.024,
        roughness: 0.92,
        metalness: 0.04,
      })
    ),
    exteriorWallMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22201d,
        bumpMap: wallBump,
        bumpScale: 0.03,
        roughness: 0.95,
        metalness: 0.05,
      })
    ),
    ceilingMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1a1c1e,
        map: wallAlbedo,
        roughness: 0.95,
        metalness: 0.04,
      })
    ),
    woodFloorMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: woodFloorAlbedo,
        roughnessMap: woodFloorRough,
        roughness: 0.84,
        metalness: 0.04,
        envMapIntensity: 0.55,
      })
    ),
    tileFloorMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tileFloorAlbedo,
        roughness: 0.72,
        metalness: 0.06,
        envMapIntensity: 0.5,
      })
    ),
    porchConcreteMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2b2d30,
        roughness: 0.9,
        metalness: 0.04,
      })
    ),
    groundEarthMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: groundAlbedo,
        roughness: 0.96,
        metalness: 0.0,
      })
    ),
    oakWoodMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: oakAlbedo,
        roughness: 0.82,
        metalness: 0.04,
      })
    ),
    darkCabinetWoodMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x857567,
        map: oakAlbedo,
        roughness: 0.78,
        metalness: 0.06,
      })
    ),
    rustedIronMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2d211d,
        roughness: 0.65,
        metalness: 0.68,
        envMapIntensity: 0.5,
      })
    ),
    darkSteelMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b1e23,
        roughness: 0.52,
        metalness: 0.76,
        envMapIntensity: 0.55,
      })
    ),
    brassMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8a6d3b,
        roughness: 0.36,
        metalness: 0.85,
        envMapIntensity: 0.75,
      })
    ),
    mattressMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: fabricAlbedo,
        roughness: 0.94,
        metalness: 0.0,
      })
    ),
    sofaFabricMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2a1c1a,
        roughness: 0.92,
        metalness: 0.0,
      })
    ),
    rugMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: rugAlbedo,
        roughness: 0.95,
        metalness: 0.0,
      })
    ),
    blanketMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x241616,
        roughness: 0.95,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    ),
    crtBeigeMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4b4840,
        roughness: 0.7,
        metalness: 0.08,
      })
    ),
    crtScreenMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: crtAlbedo,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: crtAlbedo,
        emissiveIntensity: 0.95,
        roughness: 0.18,
        metalness: 0.1,
      })
    ),
    exitSignMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: exitAlbedo,
        emissive: new THREE.Color(0xff2b2b),
        emissiveMap: exitAlbedo,
        emissiveIntensity: 1.5,
        roughness: 0.25,
      })
    ),
    keypadLedLockedMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        emissive: new THREE.Color(0xef4444),
        emissiveIntensity: 1.6,
        roughness: 0.25,
      })
    ),
    keypadLedUnlockedMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x166534,
        emissive: new THREE.Color(0x22c55e),
        emissiveIntensity: 1.8,
        roughness: 0.25,
      })
    ),
    bulbMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff0cc,
        emissive: new THREE.Color(0xffb86c),
        emissiveIntensity: 1.5,
        roughness: 0.2,
      })
    ),
    windowPaneMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b1520,
        emissive: new THREE.Color(0x1b344d),
        emissiveIntensity: 0.5,
        roughness: 0.28,
      })
    ),
    mirrorMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7a858d,
        roughness: 0.14,
        metalness: 0.9,
        envMapIntensity: 0.95,
      })
    ),
    pitchVoidMat: trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x020203,
      })
    ),
    cableMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x111316,
        roughness: 0.62,
        metalness: 0.05,
      })
    ),
    clueNoteMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: noteAlbedo,
        emissive: new THREE.Color(0x422006),
        emissiveIntensity: 0.35,
        roughness: 0.85,
      })
    ),
    barkMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: barkAlbedo,
        bumpMap: barkBump,
        bumpScale: 0.035,
        roughness: 0.94,
        metalness: 0.02,
      })
    ),
    utilityPoleMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9c8b78,
        map: barkAlbedo,
        bumpMap: barkBump,
        bumpScale: 0.02,
        roughness: 0.86,
        metalness: 0.04,
      })
    ),
    ceramicInsulatorMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2f434a,
        roughness: 0.24,
        metalness: 0.14,
        envMapIntensity: 0.85,
      })
    ),
    foliageMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: foliageAlbedo,
        roughness: 0.86,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    ),
    leafSprayMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: foliageAlbedo,
        alphaMap: foliageAlpha,
        alphaTest: 0.42,
        roughness: 0.86,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    ),
    fallenLeafMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: foliageAlbedo,
        roughness: 0.84,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    ),
    dirtPathMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b332b,
        map: groundAlbedo,
        roughness: 0.94,
        metalness: 0.0,
      })
    ),
    streetLampBulbMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffe4b5,
        emissive: new THREE.Color(0xff9f43),
        emissiveIntensity: 2.3,
        roughness: 0.18,
      })
    ),
    updateStudyDigit: (digit: string) => {
      drawCrtScreen(digit);
      crtAlbedo.needsUpdate = true;
    },
    dispose: () => {
      for (const t of textures) t.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
