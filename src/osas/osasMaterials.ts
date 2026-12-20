import * as THREE from 'three';
import { createSeededRng } from '../character/dna';

export interface OsasMaterialLibrary {
  yellowWallMat: THREE.MeshStandardMaterial;
  creamStuccoMat: THREE.MeshStandardMaterial;
  maroonTrimMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  signboardMat: THREE.MeshStandardMaterial;
  bannerLeftMat: THREE.MeshStandardMaterial;
  bannerRightMat: THREE.MeshStandardMaterial;
  canopySlabMat: THREE.MeshStandardMaterial;
  porchTileMat: THREE.MeshStandardMaterial;
  interiorTileMat: THREE.MeshStandardMaterial;
  paverMat: THREE.MeshStandardMaterial;
  grassMat: THREE.MeshStandardMaterial;
  darkFrameMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  floralGlassMat: THREE.MeshStandardMaterial;
  urnPorcelainMat: THREE.MeshStandardMaterial;
  terracottaMat: THREE.MeshStandardMaterial;
  soilMat: THREE.MeshStandardMaterial;
  tropicalLeafMat: THREE.MeshStandardMaterial;
  acBodyMat: THREE.MeshStandardMaterial;
  acFanMat: THREE.MeshStandardMaterial;
  woodDeskMat: THREE.MeshStandardMaterial;
  fluorescentMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createOsasMaterials(maxAnisotropy: number): OsasMaterialLibrary {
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

  // 1. Stacked Ledgestone Cladding Texture + Bump Map (512x256)
  const stW = 512;
  const stH = 256;
  const stCanvas = document.createElement('canvas');
  const stbCanvas = document.createElement('canvas');
  stCanvas.width = stbCanvas.width = stW;
  stCanvas.height = stbCanvas.height = stH;
  const stCtx = stCanvas.getContext('2d')!;
  const stbCtx = stbCanvas.getContext('2d')!;

  stCtx.fillStyle = '#382a22';
  stCtx.fillRect(0, 0, stW, stH);
  stbCtx.fillStyle = '#202020';
  stbCtx.fillRect(0, 0, stW, stH);

  const stoneRng = createSeededRng(7711);
  const stonePalette = [
    '#b68449',
    '#9a5738',
    '#d2b27c',
    '#74523a',
    '#c79252',
    '#5c4a3d',
    '#a76d44',
    '#dfcaa0',
  ];
  const rows = 10;
  const rowH = stH / rows;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * -18;
    while (x < stW) {
      const w = 32 + Math.floor(stoneRng() * 54);
      const h = rowH - 3;
      const y = r * rowH + 1.5;
      const tone = stonePalette[Math.floor(stoneRng() * stonePalette.length)];
      stCtx.fillStyle = tone;
      stCtx.fillRect(x + 1, y, w - 2, h);

      // Subtle rock face highlight & shadow
      stCtx.fillStyle = 'rgba(255,245,220,0.14)';
      stCtx.fillRect(x + 1, y, w - 2, 4);
      stCtx.fillStyle = 'rgba(20,12,8,0.22)';
      stCtx.fillRect(x + 1, y + h - 4, w - 2, 4);

      const bumpLum = 135 + Math.floor(stoneRng() * 105);
      stbCtx.fillStyle = `rgb(${bumpLum},${bumpLum},${bumpLum})`;
      stbCtx.fillRect(x + 1.5, y + 0.5, w - 3, h - 1);

      x += w;
    }
  }
  const stoneAlbedo = trackTex(stCanvas, true, 2.2, 1.35);
  const stoneBump = trackTex(stbCanvas, false, 2.2, 1.35);

  // 2. "STUDENT SERVICES" Signboard Texture (1024x192)
  const sgCanvas = document.createElement('canvas');
  sgCanvas.width = 1024;
  sgCanvas.height = 192;
  const sgCtx = sgCanvas.getContext('2d')!;
  sgCtx.fillStyle = '#ece3b8';
  sgCtx.fillRect(0, 0, 1024, 192);
  sgCtx.strokeStyle = '#3b1e23';
  sgCtx.lineWidth = 6;
  sgCtx.strokeRect(4, 4, 1016, 184);

  sgCtx.font = 'bold 74px Arial, Helvetica, sans-serif';
  sgCtx.textAlign = 'center';
  sgCtx.textBaseline = 'middle';
  sgCtx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  sgCtx.fillText('STUDENT SERVICES', 515, 102);
  sgCtx.fillStyle = '#1f4f23';
  sgCtx.fillText('STUDENT SERVICES', 512, 98);
  const signAlbedo = trackTex(sgCanvas, true, 1, 1);

  // 3. Wing Institutional Blue Tarpaulin Banners (512x128)
  const createBannerTex = (header: string, seed: number) => {
    const bc = document.createElement('canvas');
    bc.width = 512;
    bc.height = 128;
    const bCtx = bc.getContext('2d')!;
    const grad = bCtx.createLinearGradient(0, 0, 512, 128);
    grad.addColorStop(0, '#0f2d6b');
    grad.addColorStop(0.55, '#194fa8');
    grad.addColorStop(1, '#0c2454');
    bCtx.fillStyle = grad;
    bCtx.fillRect(0, 0, 512, 128);

    bCtx.fillStyle = 'rgba(255,255,255,0.12)';
    bCtx.fillRect(0, 0, 512, 24);
    bCtx.fillStyle = '#e8f1ff';
    bCtx.font = 'bold 13px sans-serif';
    bCtx.fillText(header, 16, 16);

    const rng = createSeededRng(seed);
    // Clean stylized student officer group silhouettes + info columns
    for (let i = 0; i < 8; i++) {
      const px = 42 + i * 54 + (rng() - 0.5) * 6;
      const ph = 48 + rng() * 18;
      bCtx.fillStyle = i % 3 === 0 ? '#dbeafe' : i % 2 === 0 ? '#1e3a8a' : '#f3e8ff';
      bCtx.beginPath();
      bCtx.arc(px, 118 - ph, 10, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.fillRect(px - 11, 128 - ph, 22, ph);
    }
    return trackTex(bc, true, 1, 1);
  };
  const bannerLeftAlbedo = createBannerTex('DEBESMSCAT  •  OSAS  2021 - 2022', 91);
  const bannerRightAlbedo = createBannerTex('GLOW WITH PASSION  •  IGNITE TOMORROW', 92);

  // 4. Tropical Campus Lawn Grass (256x256)
  const grCanvas = document.createElement('canvas');
  grCanvas.width = grCanvas.height = 256;
  const grCtx = grCanvas.getContext('2d')!;
  const grImg = grCtx.createImageData(256, 256);
  const grRng = createSeededRng(404);
  for (let i = 0; i < 256 * 256; i++) {
    const n = grRng();
    const idx = i * 4;
    grImg.data[idx] = Math.floor(34 + n * 18);
    grImg.data[idx + 1] = Math.floor(46 + n * 22);
    grImg.data[idx + 2] = Math.floor(20 + n * 12);
    grImg.data[idx + 3] = 255;
  }
  grCtx.putImageData(grImg, 0, 0);
  const grassAlbedo = trackTex(grCanvas, true, 18, 18);

  // 5. Left Glass Door Floral Decal Pattern (256x256)
  const flCanvas = document.createElement('canvas');
  flCanvas.width = flCanvas.height = 256;
  const flCtx = flCanvas.getContext('2d')!;
  flCtx.fillStyle = '#18241f';
  flCtx.fillRect(0, 0, 256, 256);
  const flRng = createSeededRng(505);
  for (let i = 0; i < 42; i++) {
    const cx = 18 + flRng() * 220;
    const cy = 18 + flRng() * 220;
    const rad = 7 + flRng() * 9;
    flCtx.fillStyle = i % 2 === 0 ? 'rgba(139, 92, 246, 0.72)' : 'rgba(167, 139, 250, 0.6)';
    flCtx.beginPath();
    flCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    flCtx.fill();
    flCtx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    flCtx.beginPath();
    flCtx.arc(cx, cy, rad * 0.35, 0, Math.PI * 2);
    flCtx.fill();
  }
  const floralGlassAlbedo = trackTex(flCanvas, true, 1, 1);

  // 6. Split AC Condenser Fan Grille (128x128)
  const acCanvas = document.createElement('canvas');
  acCanvas.width = acCanvas.height = 128;
  const acCtx = acCanvas.getContext('2d')!;
  acCtx.fillStyle = '#e7eaee';
  acCtx.fillRect(0, 0, 128, 128);
  acCtx.fillStyle = '#252930';
  acCtx.beginPath();
  acCtx.arc(48, 64, 38, 0, Math.PI * 2);
  acCtx.fill();
  acCtx.strokeStyle = '#9ca3af';
  acCtx.lineWidth = 2;
  for (let r = 10; r <= 36; r += 8) {
    acCtx.beginPath();
    acCtx.arc(48, 64, r, 0, Math.PI * 2);
    acCtx.stroke();
  }
  acCtx.fillStyle = '#334155';
  acCtx.fillRect(96, 22, 20, 10);
  const acFanAlbedo = trackTex(acCanvas, true, 1, 1);

  // 7. Tropical Fern / Palm Cluster Leaf Texture + Cutout Alpha Map (128x128)
  const lfCanvas = document.createElement('canvas');
  const lfaCanvas = document.createElement('canvas');
  lfCanvas.width = lfaCanvas.width = 128;
  lfCanvas.height = lfaCanvas.height = 128;
  const lfCtx = lfCanvas.getContext('2d')!;
  const lfaCtx = lfaCanvas.getContext('2d')!;

  lfCtx.fillStyle = '#6db33f';
  lfCtx.fillRect(0, 0, 128, 128);
  lfaCtx.fillStyle = '#000000';
  lfaCtx.fillRect(0, 0, 128, 128);

  const lfRng = createSeededRng(882);
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + (lfRng() - 0.5) * 0.25;
    const len = 34 + lfRng() * 20;
    const wid = 9 + lfRng() * 5;
    for (const ctx of [lfCtx, lfaCtx]) {
      ctx.save();
      ctx.translate(64, 64);
      ctx.rotate(ang);
      ctx.fillStyle = ctx === lfaCtx ? '#ffffff' : i % 2 === 0 ? '#84cc16' : '#4d9c2b';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(wid, -len * 0.45, 0, -len);
      ctx.quadraticCurveTo(-wid, -len * 0.45, 0, 0);
      ctx.fill();
      ctx.restore();
    }
  }
  const tropicalLeafAlbedo = trackTex(lfCanvas, true, 1, 1);
  const tropicalLeafAlpha = trackTex(lfaCanvas, false, 1, 1);

  // 8. Interior Polished Floor Tiles (256x256)
  const tlCanvas = document.createElement('canvas');
  tlCanvas.width = tlCanvas.height = 256;
  const tlCtx = tlCanvas.getContext('2d')!;
  tlCtx.fillStyle = '#dedad0';
  tlCtx.fillRect(0, 0, 256, 256);
  tlCtx.strokeStyle = '#9e9a90';
  tlCtx.lineWidth = 3;
  for (let g = 0; g <= 256; g += 64) {
    tlCtx.beginPath();
    tlCtx.moveTo(g, 0);
    tlCtx.lineTo(g, 256);
    tlCtx.stroke();
    tlCtx.beginPath();
    tlCtx.moveTo(0, g);
    tlCtx.lineTo(256, g);
    tlCtx.stroke();
  }
  const interiorTileAlbedo = trackTex(tlCanvas, true, 7, 3);

  return {
    yellowWallMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9c8b34,
        roughness: 0.9,
        metalness: 0.01,
      })
    ),
    creamStuccoMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9c957c,
        roughness: 0.92,
        metalness: 0.01,
      })
    ),
    maroonTrimMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2a1418,
        roughness: 0.78,
        metalness: 0.04,
      })
    ),
    stoneMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb6b0a2,
        map: stoneAlbedo,
        bumpMap: stoneBump,
        bumpScale: 0.04,
        roughness: 0.94,
        metalness: 0.02,
      })
    ),
    signboardMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc2bca8,
        map: signAlbedo,
        roughness: 0.68,
        metalness: 0.03,
      })
    ),
    bannerLeftMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9ca4b0,
        map: bannerLeftAlbedo,
        roughness: 0.62,
        metalness: 0.03,
      })
    ),
    bannerRightMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9ca4b0,
        map: bannerRightAlbedo,
        roughness: 0.62,
        metalness: 0.03,
      })
    ),
    canopySlabMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2c3035,
        roughness: 0.9,
        metalness: 0.04,
      })
    ),
    porchTileMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7b7f84,
        roughness: 0.82,
        metalness: 0.03,
      })
    ),
    interiorTileMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9c988e,
        map: interiorTileAlbedo,
        roughness: 0.62,
        metalness: 0.03,
        envMapIntensity: 0.45,
      })
    ),
    paverMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7c7f7a,
        roughness: 0.92,
        metalness: 0.01,
      })
    ),
    grassMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: grassAlbedo,
        roughness: 0.96,
        metalness: 0.0,
      })
    ),
    darkFrameMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161413,
        roughness: 0.56,
        metalness: 0.54,
      })
    ),
    glassMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b1411,
        roughness: 0.24,
        metalness: 0.14,
        transparent: true,
        opacity: 0.56,
        side: THREE.DoubleSide,
        envMapIntensity: 0.6,
      })
    ),
    floralGlassMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xaab0aa,
        map: floralGlassAlbedo,
        roughness: 0.28,
        metalness: 0.12,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      })
    ),
    urnPorcelainMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9aa09e,
        roughness: 0.64,
        metalness: 0.03,
      })
    ),
    terracottaMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x622f1c,
        roughness: 0.9,
        metalness: 0.02,
      })
    ),
    soilMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1d140d,
        roughness: 0.98,
        metalness: 0.0,
      })
    ),
    tropicalLeafMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x757b52,
        map: tropicalLeafAlbedo,
        alphaMap: tropicalLeafAlpha,
        alphaTest: 0.42,
        roughness: 0.85,
        metalness: 0.01,
        side: THREE.DoubleSide,
      })
    ),
    acBodyMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9ca0a4,
        roughness: 0.62,
        metalness: 0.14,
      })
    ),
    acFanMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xa4a8ac,
        map: acFanAlbedo,
        roughness: 0.64,
        metalness: 0.18,
      })
    ),
    woodDeskMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x52341e,
        roughness: 0.74,
        metalness: 0.03,
      })
    ),
    fluorescentMat: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd0dcd6,
        emissive: new THREE.Color(0x9dc7b5),
        emissiveIntensity: 1.05,
        roughness: 0.28,
      })
    ),
    dispose: () => {
      for (const t of textures) t.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
