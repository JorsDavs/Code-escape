import * as THREE from 'three';

export interface CampusBuildingMaterials {
  creamWallMat: THREE.MeshStandardMaterial;
  lightGreyWallMat: THREE.MeshStandardMaterial;
  yellowWallMat: THREE.MeshStandardMaterial;
  tanPierMat: THREE.MeshStandardMaterial;
  darkBrownMat: THREE.MeshStandardMaterial;
  whiteTrimMat: THREE.MeshStandardMaterial;
  brickBandMat: THREE.MeshStandardMaterial;
  stonePierMat: THREE.MeshStandardMaterial;
  tealRoofMat: THREE.MeshStandardMaterial;
  redRoofMat: THREE.MeshStandardMaterial;
  slateRoofMat: THREE.MeshStandardMaterial;
  terracottaBandMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  eerieGlowWindowMat: THREE.MeshStandardMaterial;
  concreteMat: THREE.MeshStandardMaterial;
  darkSteelMat: THREE.MeshStandardMaterial;
  chairTealMat: THREE.MeshStandardMaterial;
  shrubGreenMat: THREE.MeshStandardMaterial;
  flowerRedMat: THREE.MeshStandardMaterial;
  flowerYellowMat: THREE.MeshStandardMaterial;
  boardWhiteMat: THREE.MeshStandardMaterial;
  boardCorkMat: THREE.MeshStandardMaterial;
  ceilingStripMat: THREE.MeshStandardMaterial;
  ceilingStripMats: THREE.MeshStandardMaterial[];
  boardedPlankMat: THREE.MeshStandardMaterial;
  vineMat: THREE.MeshStandardMaterial;
  rustedBarrelMat: THREE.MeshStandardMaterial;
  flagPoleMat: THREE.MeshStandardMaterial;
  ccitSignMat: THREE.MeshStandardMaterial;
  engSignMat: THREE.MeshStandardMaterial;
  libSignMat: THREE.MeshStandardMaterial;
  sciSignMat: THREE.MeshStandardMaterial;
  annexSignMat: THREE.MeshStandardMaterial;
  abeSignMat: THREE.MeshStandardMaterial;
  compLabSignMat: THREE.MeshStandardMaterial;
  compOfficeSignMat: THREE.MeshStandardMaterial;
  compRoomSignMats: THREE.MeshStandardMaterial[];
  functionHallSignMat: THREE.MeshStandardMaterial;
  oldLibSignMat: THREE.MeshStandardMaterial;
  registrarSignMat: THREE.MeshStandardMaterial;
  citSignMat: THREE.MeshStandardMaterial;
  yellowBldgSignMat: THREE.MeshStandardMaterial;
  blueBldgSignMat: THREE.MeshStandardMaterial;
  studentCenterSignMat: THREE.MeshStandardMaterial;
  classroomSignMat: THREE.MeshStandardMaterial;
  nstpSignMat: THREE.MeshStandardMaterial;
  gymnasiumSignMat: THREE.MeshStandardMaterial;
  hostelSignMat: THREE.MeshStandardMaterial;
  clinicSignMat: THREE.MeshStandardMaterial;
  gradSchoolSignMat: THREE.MeshStandardMaterial;
  deskWoodMat: THREE.MeshStandardMaterial;
  pcTowerMat: THREE.MeshStandardMaterial;
  monitorScreenMat: THREE.MeshStandardMaterial;
  bookSpineMat: THREE.MeshStandardMaterial;
  bedLinenMat: THREE.MeshStandardMaterial;
  stainlessMat: THREE.MeshStandardMaterial;
  foodMedallionMat: THREE.MeshStandardMaterial;
  agroMedallionMat: THREE.MeshStandardMaterial;
  crestDiscMat: THREE.MeshStandardMaterial;
  bloodPuddleMat: THREE.MeshStandardMaterial;
  cabinetSteelMat: THREE.MeshStandardMaterial;
  cabinetWoodMat: THREE.MeshStandardMaterial;
  getRoomPlaqueMat: (title: string, sub: string) => THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function addGrimeOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  strength = 1
) {
  const rnd = seededRand(seed);

  // Damp water-streak drips from top & bottom edges
  for (let i = 0; i < 24; i++) {
    const x = rnd() * w;
    const len = h * (0.28 + rnd() * 0.58);
    const fromTop = rnd() > 0.35;
    const grad = ctx.createLinearGradient(x, fromTop ? 0 : h, x, fromTop ? len : h - len);
    grad.addColorStop(0, `rgba(20, 22, 16, ${0.32 * strength})`);
    grad.addColorStop(0.5, `rgba(34, 40, 24, ${0.14 * strength})`);
    grad.addColorStop(1, 'rgba(20, 22, 16, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, fromTop ? 0 : h - len, 4 + rnd() * 14, len);
  }

  // Mold & soot blotches
  for (let i = 0; i < 36; i++) {
    const cx = rnd() * w;
    const cy = rnd() * h;
    const r = 8 + rnd() * 28;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
    g.addColorStop(0, `rgba(24, 30, 18, ${0.22 * strength})`);
    g.addColorStop(1, 'rgba(24, 30, 18, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hairline masonry cracks
  ctx.strokeStyle = `rgba(14, 12, 10, ${0.52 * strength})`;
  ctx.lineWidth = 1.6;
  for (let c = 0; c < 8; c++) {
    let px = rnd() * w;
    let py = rnd() * h;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let s = 0; s < 5; s++) {
      px += (rnd() - 0.5) * 26;
      py += (rnd() - 0.35) * 24;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Sparse dried rust-crimson streaks & 4-claw gouge marks
  if (strength >= 0.8) {
    for (let b = 0; b < 3; b++) {
      const bx = rnd() * w;
      const by = h * (0.2 + rnd() * 0.55);
      const bh = 18 + rnd() * 34;
      const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
      grad.addColorStop(0, `rgba(74, 14, 12, ${0.26 * strength})`);
      grad.addColorStop(1, 'rgba(54, 10, 10, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, 4 + rnd() * 7, bh);
    }
    const cx = w * (0.2 + rnd() * 0.6);
    const cy = h * (0.25 + rnd() * 0.5);
    ctx.strokeStyle = `rgba(68, 12, 10, ${0.34 * strength})`;
    ctx.lineWidth = 1.8;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(cx + k * 5, cy);
      ctx.lineTo(cx + k * 5 + 16, cy + 28);
      ctx.stroke();
    }
  }
}

function createWeatheredWallTex(
  baseHex: string,
  speckHex: string,
  seed: number,
  aniso: number,
  rx = 3,
  ry = 2
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  const rnd = seededRand(seed);
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = speckHex;
    ctx.globalAlpha = 0.04 + rnd() * 0.09;
    ctx.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 6, 2 + rnd() * 5);
  }
  ctx.globalAlpha = 1;
  addGrimeOverlay(ctx, 256, 256, seed + 77, 1.18);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}

function createBoardedPlankTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#3b281a';
  ctx.fillRect(0, 0, 256, 128);
  const rnd = seededRand(9921);
  for (let y = 0; y < 128; y += 4) {
    ctx.fillStyle = rnd() > 0.5 ? '#2b1c12' : '#4d3524';
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, y, 256, 2 + rnd() * 2);
  }
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = '#1b1410';
  // Nail heads at plank ends
  for (const nx of [14, 240]) {
    ctx.beginPath();
    ctx.arc(nx, 36, 4, 0, Math.PI * 2);
    ctx.arc(nx, 92, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  addGrimeOverlay(ctx, 256, 128, 9955, 0.7);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}

function createCorrugatedTex(
  baseHex: string,
  hiHex: string,
  loHex: string,
  aniso: number,
  rx = 10,
  ry = 2
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 12) {
    ctx.fillStyle = x % 24 === 0 ? hiHex : loHex;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(x, 0, 5, 256);
  }
  ctx.globalAlpha = 1;
  // Rust blotches & moss on corrugated sheets
  const rnd = seededRand(4411);
  for (let i = 0; i < 28; i++) {
    const cx = rnd() * 256;
    const cy = rnd() * 256;
    const r = 10 + rnd() * 26;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, rnd() > 0.35 ? 'rgba(84, 34, 16, 0.46)' : 'rgba(26, 38, 18, 0.4)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}

function createBrickTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#472b21';
  ctx.fillRect(0, 0, 256, 128);
  const tones = ['#6e3b2a', '#522c1e', '#784431', '#5f3526'];
  const rw = 32;
  const rh = 16;
  for (let r = 0; r < 8; r++) {
    const off = (r % 2) * 16;
    for (let col = -1; col < 9; col++) {
      ctx.fillStyle = tones[(r * 3 + col + 4) % tones.length];
      ctx.fillRect(col * rw + off + 2, r * rh + 2, rw - 4, rh - 4);
    }
  }
  addGrimeOverlay(ctx, 256, 128, 3033, 0.85);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}

function createSignTex(
  lines: string[],
  bgHex: string,
  textHex: string,
  aniso: number,
  subLine?: string
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 192);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 192);

  // Subtle grime & weathering behind text so signs look aged yet remain legible
  addGrimeOverlay(ctx, 512, 192, lines.join('').length * 97 + 13, 0.52);

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const startY = subLine ? 46 : lines.length === 1 ? 96 : 56;
  const stepY = lines.length >= 3 ? 34 : 42;
  ctx.font = `800 ${lines.length >= 3 ? 32 : 38}px system-ui, -apple-system, sans-serif`;
  lines.forEach((line, idx) => {
    ctx.fillText(line, 256, startY + idx * stepY, 470);
  });

  if (subLine) {
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.globalAlpha = 0.82;
    ctx.fillText(subLine, 256, 166, 460);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}

function createFoodtechMedallionTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  ctx.fillStyle = '#b6ac97';
  ctx.beginPath();
  ctx.arc(256, 256, 240, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#331d15';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.arc(256, 256, 224, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#331d15';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(256, 232, 124, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 94, 18, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#331d15';
  ctx.fillRect(108, 254, 296, 14);

  ctx.fillStyle = '#856d4c';
  ctx.beginPath();
  ctx.moveTo(194, 298);
  ctx.lineTo(318, 298);
  ctx.lineTo(280, 366);
  ctx.lineTo(280, 444);
  ctx.lineTo(232, 444);
  ctx.lineTo(232, 366);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#291912';
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FOOD SERVICE', 256, 198);
  ctx.fillText('BLDG', 256, 232);

  ctx.save();
  ctx.beginPath();
  ctx.arc(256, 256, 238, 0, Math.PI * 2);
  ctx.clip();
  addGrimeOverlay(ctx, 512, 512, 701, 0.75);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}

function createAgroforestryMedallionTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  ctx.fillStyle = '#9aa09f';
  ctx.beginPath();
  ctx.arc(256, 266, 232, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#94742d';
  ctx.beginPath();
  ctx.arc(252, 272, 162, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3c2520';
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.arc(252, 272, 174, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#3c2520';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(395, 160);
  ctx.quadraticCurveTo(320, 62, 195, 84);
  ctx.stroke();

  const drawLeaf = (lx: number, ly: number, rx: number, ry: number, rot: number) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = '#3a4f2c';
    ctx.strokeStyle = '#223018';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  drawLeaf(192, 108, 46, 26, -0.52);
  drawLeaf(246, 62, 34, 17, 0.25);
  drawLeaf(336, 74, 38, 19, 0.2);
  drawLeaf(408, 108, 24, 15, -0.35);

  ctx.fillStyle = '#151817';
  ctx.beginPath();
  ctx.arc(252, 392, 92, Math.PI * 1.15, Math.PI * 1.85);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#151817';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(252, 388);
  ctx.lineTo(252, 316);
  ctx.lineTo(212, 266);
  ctx.moveTo(252, 316);
  ctx.lineTo(298, 276);
  ctx.stroke();

  ctx.fillStyle = '#151817';
  ctx.beginPath();
  ctx.ellipse(244, 242, 128, 28, -0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(302, 286, 56, 15, 0.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 38px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = 'rgba(20, 14, 8, 0.5)';
  ctx.fillText('AGRO', 194, 159);
  ctx.fillText('FORESTRY', 180, 199);
  ctx.fillStyle = '#dcd7c9';
  ctx.fillText('AGRO', 191, 156);
  ctx.fillText('FORESTRY', 177, 196);

  ctx.save();
  ctx.beginPath();
  ctx.arc(256, 266, 230, 0, Math.PI * 2);
  ctx.clip();
  addGrimeOverlay(ctx, 512, 512, 811, 0.78);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}

function createCrestTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = '#aba494';
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#14331d';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1d4728';
  ctx.beginPath();
  ctx.arc(128, 138, 46, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#915210';
  ctx.beginPath();
  ctx.moveTo(128, 56);
  ctx.lineTo(148, 118);
  ctx.lineTo(108, 118);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(128, 128, 116, 0, Math.PI * 2);
  ctx.clip();
  addGrimeOverlay(ctx, 256, 256, 602, 0.65);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}

export function createCampusBuildingMaterials(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): CampusBuildingMaterials {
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

  const tealTex = trackTex(createCorrugatedTex('#0e4038', '#22594f', '#07211d', maxAnisotropy));
  const redTex = trackTex(createCorrugatedTex('#5e1e1e', '#823434', '#330d0d', maxAnisotropy));
  const slateTex = trackTex(createCorrugatedTex('#2a333f', '#3c4857', '#131921', maxAnisotropy));
  const brickTex = trackTex(createBrickTex(maxAnisotropy));

  const creamWallTex = trackTex(createWeatheredWallTex('#9e9784', '#6b6453', 101, maxAnisotropy));
  const greyWallTex = trackTex(createWeatheredWallTex('#878d8e', '#595f5e', 202, maxAnisotropy));
  const yellowWallTex = trackTex(createWeatheredWallTex('#9b8d59', '#615632', 303, maxAnisotropy));
  const tanPierTex = trackTex(createWeatheredWallTex('#7c674f', '#4a3b2a', 404, maxAnisotropy, 1, 2));
  const whiteTrimTex = trackTex(createWeatheredWallTex('#aba698', '#757063', 505, maxAnisotropy, 2, 1));
  const plankTex = trackTex(createBoardedPlankTex(maxAnisotropy));

  const ccitTex = trackTex(
    createSignTex(
      ['COLLEGE OF', 'COMPUTING &', 'INFORMATION', 'TECHNOLOGY'],
      '#846f56',
      '#1a110d',
      maxAnisotropy
    )
  );
  const engTex = trackTex(
    createSignTex(['COLLEGE OF ENGINEERING'], '#331c17', '#b9aa95', maxAnisotropy)
  );
  const libTex = trackTex(
    createSignTex(['GENERAL LIBRARY'], '#a59e90', '#211915', maxAnisotropy)
  );
  const sciTex = trackTex(
    createSignTex(['SCIENCE LABORATORY'], '#331e17', '#c2b69e', maxAnisotropy)
  );
  const annexTex = trackTex(
    createSignTex(['ANNEX BUILDING'], '#2c1914', '#f0e2be', maxAnisotropy, 'LECTURE ROOMS 1 - 3')
  );
  const abeTex = trackTex(
    createSignTex(['ABE BUILDING'], '#10341c', '#beb8a7', maxAnisotropy, 'AGRICULTURAL & BIOSYSTEMS ENG.')
  );
  const compLabTex = trackTex(
    createSignTex(['COMPUTER LABORATORY'], '#331c17', '#c8bd95', maxAnisotropy, 'OFFICE & 4 COMPUTER LABS')
  );
  const compOfficeTex = trackTex(
    createSignTex(['OFFICE'], '#131b24', '#c9b23a', maxAnisotropy, 'COMPUTER LAB ADMIN')
  );
  const compRoomTexes = [1, 2, 3, 4].map((n) =>
    trackTex(createSignTex([`LAB ${n}`], '#0e361c', '#c8cfc9', maxAnisotropy, 'COMPUTER ROOM'))
  );
  const functionHallTex = trackTex(
    createSignTex(['FUNCTION HALL'], '#331c17', '#c8bd95', maxAnisotropy, 'EVENTS & ASSEMBLY PAVILION')
  );
  const oldLibTex = trackTex(
    createSignTex(['OLD LIBRARY'], '#0b3a34', '#c2c8cc', maxAnisotropy, 'HERITAGE & ARCHIVE HALL')
  );
  const registrarTex = trackTex(
    createSignTex(['REGISTRATION OFFICE'], '#331c17', '#c8bd95', maxAnisotropy, 'ADMISSIONS & STUDENT RECORDS')
  );
  const citTex = trackTex(
    createSignTex(['CIT BUILDING'], '#331c17', '#bfb5a1', maxAnisotropy, 'COLLEGE OF INDUSTRIAL TECHNOLOGY')
  );
  const yellowBldgTex = trackTex(
    createSignTex(['YELLOW BUILDING'], '#331c17', '#c9b36b', maxAnisotropy, 'ACADEMIC CLASSROOMS 101 - 103')
  );
  const blueBldgTex = trackTex(
    createSignTex(['BLUE BUILDING'], '#0b3a34', '#c8cfd4', maxAnisotropy, 'GENERAL EDUCATION PAVILION')
  );
  const studentCenterTex = trackTex(
    createSignTex(['STUDENT CENTER'], '#1b3526', '#d4c9a6', maxAnisotropy, 'CAMPUS ACTIVITIES & COUNCIL')
  );
  const classroomTex = trackTex(
    createSignTex(['CLASSROOM BUILDING'], '#331c17', '#c8bd95', maxAnisotropy, 'ACADEMIC LECTURE WING')
  );
  const nstpTex = trackTex(
    createSignTex(['NSTP BUILDING'], '#1a2f1d', '#d2cfa8', maxAnisotropy, 'ROTC · CWTS · LTS COMMAND')
  );
  const gymnasiumTex = trackTex(
    createSignTex(['GYMNASIUM'], '#0b3a34', '#e5dfc8', maxAnisotropy, 'DEBESMSCAT ATHLETIC PAVILION')
  );
  const hostelTex = trackTex(
    createSignTex(['CAMPUS HOSTEL'], '#4d1b0a', '#c8bd95', maxAnisotropy, 'RESIDENCE HALL')
  );
  const clinicTex = trackTex(
    createSignTex(['+ CAMPUS CLINIC'], '#a8a8a2', '#0b4742', maxAnisotropy, 'MEDICAL & DENTAL SERVICES')
  );
  const gradSchoolTex = trackTex(
    createSignTex(['GRADUATE SCHOOL'], '#2b1711', '#bfb5a1', maxAnisotropy, 'ADVANCED STUDIES')
  );
  const foodMedTex = trackTex(createFoodtechMedallionTex(maxAnisotropy));
  const agroMedTex = trackTex(createAgroforestryMedallionTex(maxAnisotropy));
  const crestTex = trackTex(createCrestTex(maxAnisotropy));

  const creamWallMat = trackMat(
    new THREE.MeshStandardMaterial({ map: creamWallTex, roughness: 0.94, metalness: 0.01 })
  );
  const lightGreyWallMat = trackMat(
    new THREE.MeshStandardMaterial({ map: greyWallTex, roughness: 0.94, metalness: 0.01 })
  );
  const yellowWallMat = trackMat(
    new THREE.MeshStandardMaterial({ map: yellowWallTex, roughness: 0.92, metalness: 0.01 })
  );
  const tanPierMat = trackMat(
    new THREE.MeshStandardMaterial({ map: tanPierTex, roughness: 0.9, metalness: 0.02 })
  );
  const darkBrownMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x331d17, roughness: 0.82, metalness: 0.06 })
  );
  const whiteTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ map: whiteTrimTex, roughness: 0.86, metalness: 0.02 })
  );
  const brickBandMat = trackMat(
    new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.92, metalness: 0.02 })
  );
  const stonePierMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x73634e, roughness: 0.94, metalness: 0.02 })
  );
  const tealRoofMat = trackMat(
    new THREE.MeshStandardMaterial({ map: tealTex, roughness: 0.72, metalness: 0.16 })
  );
  const redRoofMat = trackMat(
    new THREE.MeshStandardMaterial({ map: redTex, roughness: 0.74, metalness: 0.16 })
  );
  const slateRoofMat = trackMat(
    new THREE.MeshStandardMaterial({ map: slateTex, roughness: 0.72, metalness: 0.18 })
  );
  const terracottaBandMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x622620, roughness: 0.88, metalness: 0.03 })
  );
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x16242a,
      roughness: 0.18,
      metalness: 0.08,
      transparent: true,
      opacity: isSoftwareGl ? 0.3 : 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const eerieGlowWindowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161c12,
      emissive: 0x6f8536,
      emissiveIntensity: 0.62,
      roughness: 0.35,
      metalness: 0.05,
    })
  );
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7c7970, roughness: 0.94, metalness: 0.01 })
  );
  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.58, metalness: 0.52 })
  );
  const chairTealMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1c4244, roughness: 0.75, metalness: 0.04 })
  );
  const shrubGreenMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x222d17, roughness: 0.98, flatShading: true })
  );
  const flowerRedMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5c1818, roughness: 0.9 })
  );
  const flowerYellowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x765a1e, roughness: 0.88 })
  );
  const boardWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb8bcb6, roughness: 0.6 })
  );
  const boardCorkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6b531c, roughness: 0.92 })
  );
  const ceilingStripMats = [0, 1, 2, 3].map(() =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8d9b91,
        emissive: 0x8ac49e,
        emissiveIntensity: 0.75,
        roughness: 0.38,
      })
    )
  );
  const ceilingStripMat = ceilingStripMats[0];
  const boardedPlankMat = trackMat(
    new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.92, metalness: 0.02 })
  );
  const vineMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1a2615, roughness: 0.96, metalness: 0.0 })
  );
  const rustedBarrelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4b2416, roughness: 0.84, metalness: 0.42 })
  );
  const flagPoleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x8b9299, roughness: 0.52, metalness: 0.65 })
  );

  const ccitSignMat = trackMat(new THREE.MeshStandardMaterial({ map: ccitTex, roughness: 0.86 }));
  const engSignMat = trackMat(new THREE.MeshStandardMaterial({ map: engTex, roughness: 0.84 }));
  const libSignMat = trackMat(new THREE.MeshStandardMaterial({ map: libTex, roughness: 0.84 }));
  const sciSignMat = trackMat(new THREE.MeshStandardMaterial({ map: sciTex, roughness: 0.84 }));
  const annexSignMat = trackMat(new THREE.MeshStandardMaterial({ map: annexTex, roughness: 0.84 }));
  const abeSignMat = trackMat(new THREE.MeshStandardMaterial({ map: abeTex, roughness: 0.84 }));
  const compLabSignMat = trackMat(new THREE.MeshStandardMaterial({ map: compLabTex, roughness: 0.82 }));
  const compOfficeSignMat = trackMat(new THREE.MeshStandardMaterial({ map: compOfficeTex, roughness: 0.82 }));
  const compRoomSignMats = compRoomTexes.map((t) =>
    trackMat(new THREE.MeshStandardMaterial({ map: t, roughness: 0.82 }))
  );
  const functionHallSignMat = trackMat(
    new THREE.MeshStandardMaterial({ map: functionHallTex, roughness: 0.82 })
  );
  const oldLibSignMat = trackMat(new THREE.MeshStandardMaterial({ map: oldLibTex, roughness: 0.82 }));
  const registrarSignMat = trackMat(new THREE.MeshStandardMaterial({ map: registrarTex, roughness: 0.82 }));
  const citSignMat = trackMat(new THREE.MeshStandardMaterial({ map: citTex, roughness: 0.84 }));
  const yellowBldgSignMat = trackMat(
    new THREE.MeshStandardMaterial({ map: yellowBldgTex, roughness: 0.84 })
  );
  const blueBldgSignMat = trackMat(new THREE.MeshStandardMaterial({ map: blueBldgTex, roughness: 0.82 }));
  const studentCenterSignMat = trackMat(
    new THREE.MeshStandardMaterial({ map: studentCenterTex, roughness: 0.82 })
  );
  const classroomSignMat = trackMat(
    new THREE.MeshStandardMaterial({ map: classroomTex, roughness: 0.84 })
  );
  const nstpSignMat = trackMat(new THREE.MeshStandardMaterial({ map: nstpTex, roughness: 0.84 }));
  const gymnasiumSignMat = trackMat(
    new THREE.MeshStandardMaterial({ map: gymnasiumTex, roughness: 0.82 })
  );
  const hostelSignMat = trackMat(new THREE.MeshStandardMaterial({ map: hostelTex, roughness: 0.84 }));
  const clinicSignMat = trackMat(new THREE.MeshStandardMaterial({ map: clinicTex, roughness: 0.82 }));
  const gradSchoolSignMat = trackMat(new THREE.MeshStandardMaterial({ map: gradSchoolTex, roughness: 0.84 }));
  const deskWoodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6f5438, roughness: 0.82, metalness: 0.03 })
  );
  const pcTowerMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x161c24, roughness: 0.56, metalness: 0.3 })
  );
  const monitorScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b2219,
      emissive: 0x3b8f64,
      emissiveIntensity: 0.48,
      roughness: 0.28,
      metalness: 0.1,
    })
  );
  const bookSpineMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4f1c0d, roughness: 0.84, metalness: 0.03 })
  );
  const bedLinenMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x9aa3a4, roughness: 0.92, metalness: 0.01 })
  );
  const stainlessMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x89929b, roughness: 0.5, metalness: 0.62 })
  );
  const foodMedallionMat = trackMat(
    new THREE.MeshStandardMaterial({ map: foodMedTex, transparent: true, alphaTest: 0.25, roughness: 0.82 })
  );
  const agroMedallionMat = trackMat(
    new THREE.MeshStandardMaterial({ map: agroMedTex, transparent: true, alphaTest: 0.2, roughness: 0.84 })
  );
  const crestDiscMat = trackMat(
    new THREE.MeshStandardMaterial({ map: crestTex, transparent: true, alphaTest: 0.25, roughness: 0.7 })
  );
  const bloodPuddleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x450606,
      emissive: 0x180202,
      roughness: 0.16,
      metalness: 0.1,
    })
  );
  const cabinetSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x262e33, roughness: 0.62, metalness: 0.45 })
  );
  const cabinetWoodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b271c, roughness: 0.84, metalness: 0.04 })
  );

  const plaqueCache = new Map<string, THREE.MeshStandardMaterial>();
  const getRoomPlaqueMat = (title: string, sub: string): THREE.MeshStandardMaterial => {
    const key = `${title}|${sub}`;
    const existing = plaqueCache.get(key);
    if (existing) return existing;

    const [c, ctx] = makeCanvas(256, 96);
    ctx.fillStyle = '#151c24';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#8b4e09';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, 248, 88);

    addGrimeOverlay(ctx, 256, 96, title.length * 41, 0.42);

    ctx.fillStyle = '#d4c89e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(title, 128, 36, 232);

    ctx.fillStyle = '#9aa5b1';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(sub, 128, 68, 232);

    const tex = trackTex(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, maxAnisotropy);
    const mat = trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.74 }));
    plaqueCache.set(key, mat);
    return mat;
  };

  return {
    creamWallMat,
    lightGreyWallMat,
    yellowWallMat,
    tanPierMat,
    darkBrownMat,
    whiteTrimMat,
    brickBandMat,
    stonePierMat,
    tealRoofMat,
    redRoofMat,
    slateRoofMat,
    terracottaBandMat,
    glassMat,
    eerieGlowWindowMat,
    concreteMat,
    darkSteelMat,
    chairTealMat,
    shrubGreenMat,
    flowerRedMat,
    flowerYellowMat,
    boardWhiteMat,
    boardCorkMat,
    ceilingStripMat,
    ceilingStripMats,
    boardedPlankMat,
    vineMat,
    rustedBarrelMat,
    flagPoleMat,
    ccitSignMat,
    engSignMat,
    libSignMat,
    sciSignMat,
    annexSignMat,
    abeSignMat,
    compLabSignMat,
    compOfficeSignMat,
    compRoomSignMats,
    functionHallSignMat,
    oldLibSignMat,
    registrarSignMat,
    citSignMat,
    yellowBldgSignMat,
    blueBldgSignMat,
    studentCenterSignMat,
    classroomSignMat,
    nstpSignMat,
    gymnasiumSignMat,
    hostelSignMat,
    clinicSignMat,
    gradSchoolSignMat,
    deskWoodMat,
    pcTowerMat,
    monitorScreenMat,
    bookSpineMat,
    bedLinenMat,
    stainlessMat,
    foodMedallionMat,
    agroMedallionMat,
    crestDiscMat,
    bloodPuddleMat,
    cabinetSteelMat,
    cabinetWoodMat,
    getRoomPlaqueMat,
    dispose: () => {
      plaqueCache.clear();
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
