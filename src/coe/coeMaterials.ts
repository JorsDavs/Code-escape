import * as THREE from 'three';

export interface CoeMaterialLibrary {
  creamWallMat: THREE.MeshStandardMaterial;
  terracottaTrimMat: THREE.MeshStandardMaterial;
  brickPierMat: THREE.MeshStandardMaterial;
  canopyFasciaMat: THREE.MeshStandardMaterial;
  coeSignMat: THREE.MeshStandardMaterial;
  stonePlanterMat: THREE.MeshStandardMaterial;
  concreteStepMat: THREE.MeshStandardMaterial;
  darkWoodMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  grassMat: THREE.MeshStandardMaterial;
  hallTileMat: THREE.MeshStandardMaterial;
  interiorWallMat: THREE.MeshStandardMaterial;
  chalkboardMat: THREE.MeshStandardMaterial;
  deskWoodMat: THREE.MeshStandardMaterial;
  steelMat: THREE.MeshStandardMaterial;
  redBinMat: THREE.MeshStandardMaterial;
  blackBinMat: THREE.MeshStandardMaterial;
  blueBinMat: THREE.MeshStandardMaterial;
  topiaryMat: THREE.MeshStandardMaterial;
  treeCanopyMat: THREE.MeshStandardMaterial;
  treeTrunkMat: THREE.MeshStandardMaterial;
  leafCutoutMat: THREE.MeshStandardMaterial;
  roofCapMat: THREE.MeshStandardMaterial;
  lightFixtureMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function createStuccoTex(
  baseHex: string,
  speckLight: string,
  speckDark: string,
  aniso: number,
  repeatX = 2,
  repeatY = 1
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  let s = 4219;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = rnd() > 0.5 ? speckLight : speckDark;
    ctx.globalAlpha = 0.05 + rnd() * 0.08;
    ctx.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 6, 2 + rnd() * 5);
  }
  ctx.globalAlpha = 0.06;
  for (let i = 0; i < 24; i++) {
    const x = rnd() * 512;
    const grad = ctx.createLinearGradient(x, 0, x, 512);
    grad.addColorStop(0, '#261e16');
    grad.addColorStop(0.5, 'transparent');
    grad.addColorStop(1, '#261e16');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 12 + rnd() * 24, 512);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createTerracottaBrickTex(aniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(512, 512);
  const [bCanvas, bCtx] = makeCanvas(512, 512);

  ctx.fillStyle = '#33211c';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, 512, 512);

  const palette = ['#682c1f', '#753526', '#5e271b', '#7d3d2d', '#6b2f21', '#542218'];
  let s = 8841;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const rows = 14;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = r % 2 === 0 ? 0 : -45;
    while (x < 512) {
      const w = 96 + Math.floor(rnd() * 34);
      const col = palette[Math.floor(rnd() * palette.length)];
      ctx.fillStyle = col;
      ctx.fillRect(x + 3, r * rowH + 3, w - 6, rowH - 6);

      ctx.fillStyle = 'rgba(200,175,155,0.08)';
      ctx.fillRect(x + 3, r * rowH + 3, w - 6, 4);

      const bumpShade = 165 + Math.floor(rnd() * 75);
      bCtx.fillStyle = `rgb(${bumpShade},${bumpShade},${bumpShade})`;
      bCtx.fillRect(x + 3, r * rowH + 3, w - 6, rowH - 6);

      x += w;
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 2.2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = aniso;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1, 2.2);
  bumpMap.anisotropy = aniso;

  return { map, bumpMap };
}

function createCoeSignTexture(aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1408, 128);

  // Smooth cool light-gray / off-white aluminum composite fascia matching 11.3:1 plane aspect
  const bg = ctx.createLinearGradient(0, 0, 0, 128);
  bg.addColorStop(0, '#eef1f4');
  bg.addColorStop(0.5, '#e2e6eb');
  bg.addColorStop(1, '#cfd5dc');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1408, 128);

  // Subtle horizontal panel seams
  ctx.strokeStyle = 'rgba(110,120,134,0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 1400, 120);

  // Small crest emblem on left just like photo
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(240, 64, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d4d8de';
  ctx.beginPath();
  ctx.arc(240, 64, 10, 0, Math.PI * 2);
  ctx.fill();

  // Tall, narrow architectural lettering "COLLEGE OF EDUCATION"
  ctx.save();
  ctx.translate(716, 66);
  ctx.scale(0.82, 1.0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 54px "Arial Narrow", "Trebuchet MS", sans-serif';
  ctx.fillStyle = 'rgba(20, 24, 30, 0.34)';
  ctx.fillText('COLLEGE OF EDUCATION', 2, 3);
  ctx.fillStyle = '#242a32';
  ctx.fillText('COLLEGE OF EDUCATION', 0, 0);
  ctx.restore();

  // Small emblem detail on right
  ctx.fillStyle = '#475569';
  ctx.fillRect(1148, 52, 22, 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createStonePlanterTex(aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#7c766e';
  ctx.fillRect(0, 0, 512, 256);

  const stones = ['#9e9587', '#8a8276', '#a89f91', '#6e675d', '#b3aa9c'];
  let s = 3311;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let r = 0; r < 5; r++) {
    let x = r % 2 === 0 ? 0 : -35;
    while (x < 512) {
      const w = 64 + Math.floor(rnd() * 48);
      ctx.fillStyle = stones[Math.floor(rnd() * stones.length)];
      ctx.fillRect(x + 3, r * 51 + 3, w - 6, 45);
      x += w;
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createGrassTex(aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#252f19';
  ctx.fillRect(0, 0, 512, 512);

  let s = 5509;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 6500; i++) {
    const pick = rnd();
    ctx.fillStyle = pick > 0.65 ? '#2f3a1e' : pick > 0.3 ? '#1c2413' : '#3a341e';
    ctx.globalAlpha = 0.28 + rnd() * 0.35;
    ctx.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 3, 4 + rnd() * 8);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createHallTileTex(aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#999284';
  ctx.fillRect(0, 0, 512, 512);
  const step = 128;
  ctx.strokeStyle = '#6c665a';
  ctx.lineWidth = 3;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      ctx.fillStyle = (x / step + y / step) % 2 === 0 ? '#9e9788' : '#8c8577';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeRect(x, y, step, step);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createChalkboardTex(aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#1f4531';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#6f4b2b';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 242);

  // Subtle chalk writing lines
  ctx.fillStyle = 'rgba(235, 245, 238, 0.72)';
  ctx.font = '600 22px Georgia, serif';
  ctx.fillText('COLLEGE OF EDUCATION', 38, 62);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = 'rgba(235, 245, 238, 0.55)';
  ctx.fillText('Curriculum & Pedagogy · Room 101', 38, 100);
  ctx.fillRect(38, 124, 240, 2);
  ctx.fillRect(38, 148, 190, 2);
  ctx.fillRect(38, 172, 215, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createLeafClusterTex(aniso: number): {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(256, 256);
  const [aCanvas, aCtx] = makeCanvas(256, 256);

  ctx.fillStyle = '#2d6223';
  ctx.fillRect(0, 0, 256, 256);
  aCtx.fillStyle = '#000000';
  aCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const len = 64 + (i % 3) * 18;
    const cx = 128 + Math.cos(angle) * (len * 0.48);
    const cy = 128 + Math.sin(angle) * (len * 0.48);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = i % 2 === 0 ? '#3e7f2b' : '#2c5f22';
    ctx.beginPath();
    ctx.ellipse(0, 0, len * 0.44, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    aCtx.save();
    aCtx.translate(cx, cy);
    aCtx.rotate(angle);
    aCtx.fillStyle = '#ffffff';
    aCtx.beginPath();
    aCtx.ellipse(0, 0, len * 0.44, 15, 0, 0, Math.PI * 2);
    aCtx.fill();
    aCtx.restore();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = aniso;

  const alphaMap = new THREE.CanvasTexture(aCanvas);
  alphaMap.anisotropy = aniso;

  return { map, alphaMap };
}

export function createCoeMaterials(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): CoeMaterialLibrary {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = <T extends THREE.Texture>(t: T) => {
    textures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T) => {
    materials.push(m);
    return m;
  };

  const creamTex = trackTex(createStuccoTex('#9f967f', '#b2a98f', '#6b6451', maxAnisotropy, 3, 1));
  const terracottaTex = trackTex(
    createStuccoTex('#7d412e', '#94513b', '#56291c', maxAnisotropy, 2, 1)
  );
  const brick = createTerracottaBrickTex(maxAnisotropy);
  trackTex(brick.map);
  trackTex(brick.bumpMap);
  const coeSignTex = trackTex(createCoeSignTexture(maxAnisotropy));
  const planterTex = trackTex(createStonePlanterTex(maxAnisotropy));
  const grassTex = trackTex(createGrassTex(maxAnisotropy));
  const hallTileTex = trackTex(createHallTileTex(maxAnisotropy));
  const chalkTex = trackTex(createChalkboardTex(maxAnisotropy));
  const leaf = createLeafClusterTex(maxAnisotropy);
  trackTex(leaf.map);
  trackTex(leaf.alphaMap);

  const creamWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: creamTex,
      roughness: 0.94,
      metalness: 0.01,
    })
  );

  const terracottaTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: terracottaTex,
      roughness: 0.9,
      metalness: 0.02,
    })
  );

  const brickPierMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: brick.map,
      bumpMap: brick.bumpMap,
      bumpScale: 0.03,
      roughness: 0.94,
      metalness: 0.02,
    })
  );

  const canopyFasciaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9fa5ab,
      roughness: 0.72,
      metalness: 0.06,
    })
  );

  const coeSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: coeSignTex,
      color: 0xc2c6cc,
      roughness: 0.58,
      metalness: 0.06,
    })
  );

  const stonePlanterMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: planterTex,
      color: 0xb6b2a6,
      roughness: 0.94,
      metalness: 0.01,
    })
  );

  const concreteStepMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7b786e,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const darkWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a1910,
      roughness: 0.72,
      metalness: 0.08,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1216,
      roughness: 0.22,
      metalness: 0.12,
      transparent: true,
      opacity: isSoftwareGl ? 0.5 : 0.58,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.96,
      metalness: 0.0,
    })
  );

  const hallTileMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: hallTileTex,
      roughness: 0.65,
      metalness: 0.03,
    })
  );

  const interiorWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9f9782,
      roughness: 0.92,
      metalness: 0.01,
    })
  );

  const chalkboardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: chalkTex,
      roughness: 0.78,
      metalness: 0.02,
    })
  );

  const deskWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8a5c34,
      roughness: 0.62,
      metalness: 0.05,
    })
  );

  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.35,
      metalness: 0.75,
    })
  );

  const redBinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.42,
      metalness: 0.08,
    })
  );

  const blackBinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2228,
      roughness: 0.45,
      metalness: 0.1,
    })
  );

  const blueBinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.45,
      metalness: 0.06,
    })
  );

  const topiaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x253019,
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.1,
    })
  );

  const treeCanopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x182113,
      roughness: 0.99,
      metalness: 0.0,
      envMapIntensity: 0.08,
      flatShading: true,
    })
  );

  const treeTrunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b2018,
      roughness: 0.96,
      metalness: 0.0,
    })
  );

  const leafCutoutMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: leaf.map,
      alphaMap: leaf.alphaMap,
      color: 0x706a45,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.01,
    })
  );

  const roofCapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x54362a,
      roughness: 0.9,
      metalness: 0.04,
    })
  );

  const lightFixtureMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd0d8d2,
      emissive: 0xb7d1b2,
      emissiveIntensity: 0.72,
      roughness: 0.35,
    })
  );

  return {
    creamWallMat,
    terracottaTrimMat,
    brickPierMat,
    canopyFasciaMat,
    coeSignMat,
    stonePlanterMat,
    concreteStepMat,
    darkWoodMat,
    glassMat,
    grassMat,
    hallTileMat,
    interiorWallMat,
    chalkboardMat,
    deskWoodMat,
    steelMat,
    redBinMat,
    blackBinMat,
    blueBinMat,
    topiaryMat,
    treeCanopyMat,
    treeTrunkMat,
    leafCutoutMat,
    roofCapMat,
    lightFixtureMat,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
