import * as THREE from 'three';

export interface PlazaMaterialLibrary {
  creamFacadeMat: THREE.MeshStandardMaterial;
  tanPierMat: THREE.MeshStandardMaterial;
  limeAccentMat: THREE.MeshStandardMaterial;
  darkMetalMat: THREE.MeshStandardMaterial;
  monumentBronzeMat: THREE.MeshStandardMaterial;
  plinthConcreteMat: THREE.MeshStandardMaterial;
  plazaPaverMat: THREE.MeshStandardMaterial;
  quadPaverMat: THREE.MeshStandardMaterial;
  terracottaRoofMat: THREE.MeshStandardMaterial;
  flagPoleMat: THREE.MeshStandardMaterial;
  flagGoldMat: THREE.MeshStandardMaterial;
  flagMats: THREE.MeshStandardMaterial[];
  grassMat: THREE.MeshStandardMaterial;
  floorTileMat: THREE.MeshStandardMaterial;
  interiorWallMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  emblemMedallionMat: THREE.MeshStandardMaterial;
  debesmscatSignMat: THREE.MeshStandardMaterial;
  deskWoodMat: THREE.MeshStandardMaterial;
  stairTreadMat: THREE.MeshStandardMaterial;
  leatherChairMat: THREE.MeshStandardMaterial;
  staffFabricMat: THREE.MeshStandardMaterial;
  monitorScreenMat: THREE.MeshStandardMaterial;
  execRugMat: THREE.MeshStandardMaterial;
  landbankGreenMat: THREE.MeshStandardMaterial;
  landbankGoldMat: THREE.MeshStandardMaterial;
  atmBodyMat: THREE.MeshStandardMaterial;
  landbankSignMat: THREE.MeshStandardMaterial;
  atmScreenMat: THREE.MeshStandardMaterial;
  shrubMat: THREE.MeshStandardMaterial;
  treeCanopyMat: THREE.MeshStandardMaterial;
  treeTrunkMat: THREE.MeshStandardMaterial;
  lightBarMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function createFacadeTex(
  baseHex: string,
  lightHex: string,
  darkHex: string,
  aniso: number,
  rx = 3,
  ry = 2
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  let s = 9183;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 3800; i++) {
    ctx.fillStyle = rnd() > 0.5 ? lightHex : darkHex;
    ctx.globalAlpha = 0.06 + rnd() * 0.08;
    ctx.fillRect(rnd() * 512, rnd() * 512, 3 + rnd() * 7, 2 + rnd() * 5);
  }
  // Damp mildew streaks & cracks on facade
  for (let i = 0; i < 24; i++) {
    const x = rnd() * 512;
    const len = 130 + rnd() * 260;
    const grad = ctx.createLinearGradient(x, 0, x, len);
    grad.addColorStop(0, 'rgba(18, 22, 14, 0.34)');
    grad.addColorStop(1, 'rgba(18, 22, 14, 0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 5 + rnd() * 14, len);
  }
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = darkHex;
  ctx.lineWidth = 2;
  for (let y = 128; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createPlazaPaverTex(aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#4f2c22';
  ctx.fillRect(0, 0, 512, 512);

  const tones = ['#613629', '#572f23', '#6b3e2f', '#4b271d', '#6f4232'];
  let s = 2719;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const cols = 8;
  const rows = 16;
  const cw = 512 / cols;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
      ctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createQuadPaverTex(aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#5e5b52';
  ctx.fillRect(0, 0, 512, 512);

  let s = 3341;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const shade = 92 + Math.floor((rnd() - 0.5) * 24);
      ctx.fillStyle = `rgb(${shade + 4}, ${shade + 2}, ${shade - 4})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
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

function createTerracottaRoofTex(aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#6c3228';
  ctx.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 16) {
    ctx.fillStyle = x % 32 === 0 ? 'rgba(190, 140, 120, 0.1)' : 'rgba(30, 10, 8, 0.28)';
    ctx.fillRect(x, 0, 7, 512);
  }
  ctx.strokeStyle = 'rgba(28, 12, 8, 0.3)';
  ctx.lineWidth = 2;
  for (let y = 64; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createFlagTex(kind: number, aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 160);
  if (kind === 0) {
    // Philippine Flag (Blue upper, Red lower, White triangle with gold sun & 3 stars)
    ctx.fillStyle = '#0038a8';
    ctx.fillRect(0, 0, 256, 80);
    ctx.fillStyle = '#ce1126';
    ctx.fillRect(0, 80, 256, 80);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(108, 80);
    ctx.lineTo(0, 160);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fcd116';
    ctx.beginPath();
    ctx.arc(38, 80, 14, 0, Math.PI * 2);
    ctx.fill();
    for (const [sx, sy] of [
      [14, 24],
      [14, 136],
      [84, 80],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 1) {
    // DEBESMSCAT Institutional Flag (White field + green top/bottom bands + gold sun emblem)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, 0, 256, 26);
    ctx.fillRect(0, 134, 256, 26);
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(128, 80, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(128, 80, 16, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Crisp colorful ASEAN-inspired horizontal/diagonal banner palettes
    const palettes: [string, string, string][] = [
      ['#dc2626', '#ffffff', '#1d4ed8'],
      ['#facc15', '#dc2626', '#16a34a'],
      ['#1d4ed8', '#ffffff', '#dc2626'],
      ['#ffffff', '#b91c1c', '#ffffff'],
      ['#0284c7', '#facc15', '#0284c7'],
    ];
    const [c1, c2, c3] = palettes[(kind - 2) % palettes.length];
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, 256, 54);
    ctx.fillStyle = c2;
    ctx.fillRect(0, 54, 256, 52);
    ctx.fillStyle = c3;
    ctx.fillRect(0, 106, 256, 54);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createGrassTex(aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#252f19';
  ctx.fillRect(0, 0, 512, 512);
  let s = 6611;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 7000; i++) {
    const pick = rnd();
    ctx.fillStyle = pick > 0.6 ? '#2e381e' : pick > 0.3 ? '#1c2413' : '#3a351e';
    ctx.globalAlpha = 0.28 + rnd() * 0.3;
    ctx.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 3, 4 + rnd() * 8);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createFloorTileTex(aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#9b9588';
  ctx.fillRect(0, 0, 512, 512);
  const step = 128;
  ctx.strokeStyle = '#6c665b';
  ctx.lineWidth = 3;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      ctx.fillStyle = (x / step + y / step) % 2 === 0 ? '#a19b8e' : '#8f897d';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeRect(x, y, step, step);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

// Purely geometric architectural medallion crest (zero letters or written words per user request)
function createGeometricSealTex(aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  // Outer white disc + deep forest-green border rings
  ctx.fillStyle = '#f6f5f0';
  ctx.beginPath();
  ctx.arc(256, 256, 232, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.arc(256, 256, 212, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(256, 256, 178, 0, Math.PI * 2);
  ctx.stroke();

  // Inner emblem geometry: open book arc + golden flame torch + green leaves (no text!)
  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.arc(256, 280, 92, Math.PI * 0.12, Math.PI * 0.88);
  ctx.lineTo(256, 240);
  ctx.closePath();
  ctx.fill();

  // Stylized torch stem
  ctx.fillStyle = '#b45309';
  ctx.fillRect(246, 200, 20, 128);

  // Golden flame crest
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(256, 118);
  ctx.quadraticCurveTo(298, 168, 256, 208);
  ctx.quadraticCurveTo(214, 168, 256, 118);
  ctx.fill();

  // Symmetrical botanical leaves
  ctx.fillStyle = '#166534';
  for (const dir of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      ctx.save();
      ctx.translate(256 + dir * (48 + k * 18), 270 - k * 24);
      ctx.rotate(dir * (0.55 - k * 0.08));
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createDebesmscatSignTex(aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 128);
  ctx.clearRect(0, 0, 512, 128);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 66px "Inter", "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = 'rgba(20, 83, 45, 0.22)';
  ctx.fillText('DEBESMSCAT', 258, 67);
  ctx.fillStyle = '#1b221c';
  ctx.fillText('DEBESMSCAT', 256, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createLandbankSignTex(aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 160);
  const grad = ctx.createLinearGradient(0, 0, 512, 160);
  grad.addColorStop(0, '#007a33');
  grad.addColorStop(1, '#005623');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);

  // Signature LANDBANK gold/yellow horizontal bar
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 134, 512, 26);

  // Subtle white corner badge mark
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(28, 30, 14, 72);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(46, 52, 10, 50);

  // Bold white LANDBANK wordmark + 24-HR ATM subtitle
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 66px system-ui, -apple-system, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('LANDBANK', 74, 62);

  ctx.fillStyle = '#fef08a';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('24-HOUR ATM', 76, 108);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function createAtmScreenTex(aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#044e2b');
  bg.addColorStop(1, '#0c2340');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#007a33';
  ctx.fillRect(0, 0, 256, 48);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 48, 256, 5);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText('LANDBANK', 24, 32);

  // Clean UI menu tiles
  ctx.fillStyle = '#15803d';
  for (const [bx, by] of [
    [16, 76],
    [136, 76],
    [16, 136],
    [136, 136],
    [16, 196],
    [136, 196],
  ]) {
    ctx.fillRect(bx, by, 104, 38);
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('WITHDRAW', 28, 99);
  ctx.fillText('BALANCE', 152, 99);
  ctx.fillText('TRANSFER', 28, 159);
  ctx.fillText('DEPOSIT', 156, 159);
  ctx.fillText('BILLS PAY', 28, 219);
  ctx.fillText('RECEIPT', 156, 219);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

export function createPlazaMaterials(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): PlazaMaterialLibrary {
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

  const creamTex = trackTex(createFacadeTex('#9e9785', '#b0a996', '#6d6656', maxAnisotropy, 4, 2));
  const tanTex = trackTex(createFacadeTex('#7c6750', '#917a61', '#544332', maxAnisotropy, 1, 3));
  const paverTex = trackTex(createPlazaPaverTex(maxAnisotropy));
  const quadPaverTex = trackTex(createQuadPaverTex(maxAnisotropy));
  const terracottaRoofTex = trackTex(createTerracottaRoofTex(maxAnisotropy));
  const grassTex = trackTex(createGrassTex(maxAnisotropy));
  const tileTex = trackTex(createFloorTileTex(maxAnisotropy));
  const sealTex = trackTex(createGeometricSealTex(maxAnisotropy));
  const debesmscatSignTex = trackTex(createDebesmscatSignTex(maxAnisotropy));
  const landbankSignTex = trackTex(createLandbankSignTex(maxAnisotropy));
  const atmScreenTex = trackTex(createAtmScreenTex(maxAnisotropy));
  let isDisposed = false;

  const creamFacadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: creamTex,
      roughness: 0.94,
      metalness: 0.01,
    })
  );

  const tanPierMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tanTex,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const limeAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b661d,
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1c1f,
      roughness: 0.56,
      metalness: 0.5,
    })
  );

  const monumentBronzeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x292724,
      roughness: 0.42,
      metalness: 0.76,
    })
  );

  const plinthConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x878379,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const plazaPaverMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: paverTex,
      roughness: 0.94,
      metalness: 0.01,
    })
  );

  const quadPaverMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: quadPaverTex,
      roughness: 0.95,
      metalness: 0.01,
    })
  );

  const terracottaRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: terracottaRoofTex,
      roughness: 0.82,
      metalness: 0.12,
    })
  );

  const flagPoleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8e969e,
      roughness: 0.46,
      metalness: 0.7,
    })
  );

  const flagGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b6608,
      roughness: 0.42,
      metalness: 0.76,
    })
  );

  const flagMats: THREE.MeshStandardMaterial[] = [];
  for (let fk = 0; fk < 7; fk++) {
    const fTex = trackTex(createFlagTex(fk, maxAnisotropy));
    flagMats.push(
      trackMat(
        new THREE.MeshStandardMaterial({
          map: fTex,
          color: 0xbcbab0,
          roughness: 0.85,
          metalness: 0.01,
          side: THREE.DoubleSide,
        })
      )
    );
  }

  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.96,
      metalness: 0.0,
    })
  );

  const floorTileMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tileTex,
      roughness: 0.62,
      metalness: 0.04,
    })
  );

  const interiorWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9e9785,
      roughness: 0.92,
      metalness: 0.01,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0c1317,
      roughness: 0.22,
      metalness: 0.14,
      transparent: true,
      opacity: isSoftwareGl ? 0.46 : 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  const emblemMedallionMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: sealTex,
      color: 0xcac6bc,
      roughness: 0.54,
      metalness: 0.05,
    })
  );

  const textureLoader = new THREE.TextureLoader();
  textureLoader.load(
    '/assets/aistudio/FB_IMG_1797241203922_86e52538.jpg',
    (loadedTex) => {
      if (isDisposed) {
        loadedTex.dispose();
        return;
      }
      loadedTex.colorSpace = THREE.SRGBColorSpace;
      loadedTex.anisotropy = maxAnisotropy;
      loadedTex.repeat.set(0.985, 0.985);
      loadedTex.offset.set(0.0075, 0.0075);
      loadedTex.needsUpdate = true;
      textures.push(loadedTex);
      emblemMedallionMat.map = loadedTex;
      emblemMedallionMat.needsUpdate = true;
    }
  );

  const debesmscatSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: debesmscatSignTex,
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.45,
      metalness: 0.08,
    })
  );

  const deskWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8a5d36,
      roughness: 0.58,
      metalness: 0.06,
    })
  );

  const stairTreadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2b9aa,
      roughness: 0.72,
      metalness: 0.05,
    })
  );

  const leatherChairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x26201c,
      roughness: 0.44,
      metalness: 0.08,
    })
  );

  const staffFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b4a38,
      roughness: 0.86,
      metalness: 0.02,
    })
  );

  const monitorScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16222e,
      emissive: 0x112736,
      emissiveIntensity: 0.45,
      roughness: 0.14,
      metalness: 0.25,
    })
  );

  const execRugMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x214030,
      roughness: 0.94,
      metalness: 0.0,
    })
  );

  const landbankGreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x007a33,
      roughness: 0.46,
      metalness: 0.08,
    })
  );

  const landbankGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.32,
      metalness: 0.35,
    })
  );

  const atmBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6e8eb,
      roughness: 0.38,
      metalness: 0.18,
    })
  );

  const landbankSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: landbankSignTex,
      emissiveMap: landbankSignTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.32,
      roughness: 0.36,
      metalness: 0.05,
    })
  );

  const atmScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: atmScreenTex,
      emissiveMap: atmScreenTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.1,
    })
  );

  const shrubMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x263119,
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.1,
      flatShading: true,
    })
  );

  const treeCanopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2615,
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.08,
      flatShading: true,
    })
  );

  const treeTrunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b2019,
      roughness: 0.96,
      metalness: 0.0,
    })
  );

  const lightBarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd0d8d2,
      emissive: 0xb7d1b2,
      emissiveIntensity: 0.72,
      roughness: 0.35,
    })
  );

  return {
    creamFacadeMat,
    tanPierMat,
    limeAccentMat,
    darkMetalMat,
    monumentBronzeMat,
    plinthConcreteMat,
    plazaPaverMat,
    quadPaverMat,
    terracottaRoofMat,
    flagPoleMat,
    flagGoldMat,
    flagMats,
    grassMat,
    floorTileMat,
    interiorWallMat,
    glassMat,
    emblemMedallionMat,
    debesmscatSignMat,
    deskWoodMat,
    stairTreadMat,
    leatherChairMat,
    staffFabricMat,
    monitorScreenMat,
    execRugMat,
    landbankGreenMat,
    landbankGoldMat,
    atmBodyMat,
    landbankSignMat,
    atmScreenMat,
    shrubMat,
    treeCanopyMat,
    treeTrunkMat,
    lightBarMat,
    dispose: () => {
      isDisposed = true;
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
