import * as THREE from 'three';
import { createSeededRng } from '../character/dna';
import { mergeStaticMeshesByMaterial } from '../utils/meshBatcher';
import {
  CAMPUS_LOT_TRANSFORMS,
  CAMPUS_ROAD_BOUNDS,
  LOOP_ARM_EAST_PTS,
  LOOP_ARM_WEST_PTS,
  PARK_ROAD_PTS,
  TRICYCLE_PLACEMENTS,
  isOnCampusRoadSurface,
} from './campusLayout';
import { EXTRA_CAMPUS_LOTS } from '../campusBuildings/campusBuildingLayout';
import { buildCampusTricycles } from './tricycleBuilder';

export interface CampusGroundsRig {
  group: THREE.Group;
  exportGroup: THREE.Group;
  triangleCount: number;
  setGateUnlocked: (unlocked: boolean) => void;
  update: (elapsed: number, isNightLighting: boolean, flicker?: boolean) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function createHauntedGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(7711);

  // Dark damp dead moss & charred soil base
  ctx.fillStyle = '#1b2416';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 7200; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const tone = rng();
    ctx.fillStyle =
      tone < 0.34
        ? 'rgba(18, 22, 13, 0.55)'
        : tone < 0.68
          ? 'rgba(48, 38, 24, 0.42)'
          : 'rgba(54, 68, 34, 0.3)';
    ctx.fillRect(x, y, 2 + rng() * 5, 2 + rng() * 6);
  }

  // Muddy dead earth blotches
  for (let b = 0; b < 22; b++) {
    const bx = rng() * 512;
    const by = rng() * 512;
    const br = 12 + rng() * 28;
    const g = ctx.createRadialGradient(bx, by, 2, bx, by, br);
    g.addColorStop(0, 'rgba(34, 24, 15, 0.42)');
    g.addColorStop(1, 'rgba(34, 24, 15, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(bx - br, by - br, br * 2, br * 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(72, 62);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createDarkWoodsFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(3099);

  ctx.fillStyle = '#141510';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 5600; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const t = rng();
    ctx.fillStyle =
      t < 0.45
        ? 'rgba(12, 10, 8, 0.6)'
        : t < 0.8
          ? 'rgba(42, 32, 20, 0.4)'
          : 'rgba(32, 42, 20, 0.3)';
    ctx.fillRect(x, y, 2 + rng() * 5, 2 + rng() * 5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createAsphaltCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(9123);

  ctx.fillStyle = '#1b1e24';
  ctx.fillRect(0, 0, 1024, 512);

  const laneGrad = ctx.createLinearGradient(0, 0, 0, 512);
  laneGrad.addColorStop(0.0, 'rgba(10, 12, 15, 0.35)');
  laneGrad.addColorStop(0.26, 'rgba(12, 14, 18, 0.42)');
  laneGrad.addColorStop(0.5, 'rgba(32, 35, 42, 0.16)');
  laneGrad.addColorStop(0.74, 'rgba(12, 14, 18, 0.42)');
  laneGrad.addColorStop(1.0, 'rgba(10, 12, 15, 0.35)');
  ctx.fillStyle = laneGrad;
  ctx.fillRect(0, 0, 1024, 512);

  for (let i = 0; i < 16000; i++) {
    const x = rng() * 1024;
    const y = rng() * 512;
    const v = rng();
    ctx.fillStyle =
      v < 0.5
        ? 'rgba(10, 12, 16, 0.48)'
        : v < 0.85
          ? 'rgba(54, 58, 66, 0.25)'
          : 'rgba(84, 90, 98, 0.14)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Jagged weathering cracks across abandoned road
  ctx.strokeStyle = 'rgba(8, 9, 12, 0.72)';
  ctx.lineWidth = 2.5;
  for (let c = 0; c < 18; c++) {
    let cx = rng() * 1024;
    let cy = rng() * 512;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (rng() - 0.5) * 44;
      cy += (rng() - 0.5) * 38;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Faded weathered white edge lines & peeling muted yellow center dashes
  ctx.fillStyle = 'rgba(176, 180, 184, 0.48)';
  ctx.fillRect(0, 18, 1024, 14);
  ctx.fillRect(0, 480, 1024, 14);

  ctx.fillStyle = 'rgba(180, 138, 28, 0.62)';
  for (const dashX of [64, 576]) {
    ctx.fillRect(dashX, 248, 280, 16);
  }

  return canvas;
}

function createPlainAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(9124);

  ctx.fillStyle = '#1b1e24';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7000; i++) {
    const v = rng();
    ctx.fillStyle = v < 0.5 ? 'rgba(10, 12, 16, 0.48)' : 'rgba(56, 60, 68, 0.24)';
    ctx.fillRect(rng() * 512, rng() * 512, 2, 2);
  }
  ctx.strokeStyle = 'rgba(8, 9, 12, 0.7)';
  ctx.lineWidth = 2;
  for (let c = 0; c < 10; c++) {
    let cx = rng() * 512;
    let cy = rng() * 512;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rng() - 0.5) * 40;
      cy += (rng() - 0.5) * 40;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createSidewalkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(4281);

  ctx.fillStyle = '#6c6960';
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 5500; i++) {
    ctx.fillStyle =
      rng() < 0.45
        ? 'rgba(32, 34, 24, 0.34)'
        : rng() < 0.8
          ? 'rgba(54, 52, 46, 0.25)'
          : 'rgba(130, 126, 114, 0.16)';
    ctx.fillRect(rng() * 512, rng() * 256, 2 + rng() * 4, 2 + rng() * 4);
  }

  ctx.strokeStyle = 'rgba(26, 25, 22, 0.58)';
  ctx.lineWidth = 4;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 1);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createGateSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(1917);

  ctx.fillStyle = '#0d2618';
  ctx.fillRect(0, 0, 1024, 256);

  // Grime & rain streaks across weathered entrance banner
  for (let s = 0; s < 52; s++) {
    const gx = rng() * 1024;
    const gw = 4 + rng() * 18;
    const grad = ctx.createLinearGradient(gx, 0, gx, 256);
    grad.addColorStop(0, 'rgba(10, 12, 10, 0.65)');
    grad.addColorStop(0.6, 'rgba(18, 20, 14, 0.28)');
    grad.addColorStop(1, 'rgba(10, 10, 8, 0.45)');
    ctx.fillStyle = grad;
    ctx.fillRect(gx, 0, gw, 256);
  }

  ctx.strokeStyle = '#856518';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 996, 228);

  ctx.fillStyle = '#cfc9b8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 72px system-ui, -apple-system, sans-serif';
  ctx.fillText('DEBESMSCAT', 512, 102);

  ctx.fillStyle = '#b49438';
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('DR. EMILIO B. ESPINOSA, SR. MEMORIAL STATE COLLEGE', 512, 178);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createWarningSignTexture(maxAnisotropy: number, text: string, sub: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#472a18';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(8, 8, 240, 112);
  ctx.strokeStyle = '#9a7b32';
  ctx.lineWidth = 5;
  ctx.strokeRect(12, 12, 232, 104);

  ctx.fillStyle = '#e5dccb';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText(text, 128, 48, 210);
  ctx.fillStyle = '#fca5a5';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(sub, 128, 86, 210);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createCrossedLeafSprayGeometry(): THREE.BufferGeometry {
  const planes: THREE.BufferGeometry[] = [];
  const angles = [0, Math.PI / 3, (2 * Math.PI) / 3];
  for (let i = 0; i < angles.length; i++) {
    const g = new THREE.PlaneGeometry(0.95, 0.72, 2, 2);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const px = pos.getX(v);
      const py = pos.getY(v);
      pos.setY(v, py - Math.abs(px) * 0.22);
      pos.setZ(v, Math.sin(px * 3.1 + i) * 0.08);
    }
    g.rotateY(angles[i]);
    g.rotateX((i - 1) * 0.24);
    g.computeVertexNormals();
    planes.push(g);
  }

  let totalVerts = 0;
  let totalIdx = 0;
  for (const p of planes) {
    totalVerts += p.attributes.position.count;
    totalIdx += p.index!.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint16Array(totalIdx);

  let vOffset = 0;
  let iOffset = 0;
  for (const p of planes) {
    const count = p.attributes.position.count;
    positions.set(p.attributes.position.array as Float32Array, vOffset * 3);
    normals.set(p.attributes.normal.array as Float32Array, vOffset * 3);
    uvs.set(p.attributes.uv.array as Float32Array, vOffset * 2);
    const idxArr = p.index!.array;
    for (let k = 0; k < idxArr.length; k++) {
      indices[iOffset + k] = idxArr[k] + vOffset;
    }
    vOffset += count;
    iOffset += idxArr.length;
    p.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

function createLeafAlphaTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  // Jagged withered leaf silhouette cluster
  const leaves: [number, number, number, number, number][] = [
    [64, 62, 22, 46, 0],
    [36, 54, 18, 34, -0.58],
    [92, 56, 18, 34, 0.56],
    [42, 86, 15, 28, -0.92],
    [86, 86, 15, 28, 0.92],
  ];
  ctx.fillStyle = '#ffffff';
  for (const [lx, ly, rx, ry, rot] of leaves) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMistTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
  grad.addColorStop(0, 'rgba(176, 198, 220, 0.44)');
  grad.addColorStop(0.5, 'rgba(132, 152, 178, 0.22)');
  grad.addColorStop(1, 'rgba(100, 118, 142, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHauntedMoonTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rng = createSeededRng(7331);

  const grad = ctx.createRadialGradient(118, 114, 18, 128, 128, 126);
  grad.addColorStop(0, '#e8d8cc');
  grad.addColorStop(0.68, '#b59d93');
  grad.addColorStop(1, '#6e4e4a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Dark lunar maria & ominous craters
  for (let i = 0; i < 48; i++) {
    const x = 24 + rng() * 208;
    const y = 24 + rng() * 208;
    const r = 6 + rng() * 24;
    const cg = ctx.createRadialGradient(x, y, 1, x, y, r);
    cg.addColorStop(0, 'rgba(42, 24, 24, 0.34)');
    cg.addColorStop(1, 'rgba(42, 24, 24, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLampBeamTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.45)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildPolylineRibbonGeometry(
  pts: readonly [number, number][],
  halfWidth: number,
  y: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let accumLen = 0;

  for (let i = 0; i < pts.length; i++) {
    const [cx, cz] = pts[i];
    const [px, pz] = i > 0 ? pts[i - 1] : pts[i];
    const [nx, nz] = i < pts.length - 1 ? pts[i + 1] : pts[i];
    if (i > 0) accumLen += Math.hypot(cx - px, cz - pz);

    const tx = nx - px;
    const tz = nz - pz;
    const len = Math.hypot(tx, tz) || 1;
    const ox = (-tz / len) * halfWidth;
    const oz = (tx / len) * halfWidth;

    positions.push(cx + ox, y, cz + oz);
    positions.push(cx - ox, y, cz - oz);
    uvs.push(accumLen / 10, 0, accumLen / 10, 1);

    if (i < pts.length - 1) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1);
      indices.push(base + 1, base + 2, base + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildCampusGrounds(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): CampusGroundsRig {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const rng = createSeededRng(6661);

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const setShadow = <T extends THREE.Object3D>(obj: T, cast = true, receive = true): T => {
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = !isSoftwareGl && cast;
        child.receiveShadow = !isSoftwareGl && receive;
      }
    });
    return obj;
  };

  const grassTex = createHauntedGroundTexture(maxAnisotropy);
  const woodsTex = createDarkWoodsFloorTexture(maxAnisotropy);
  const asphaltCanvas = createAsphaltCanvas();
  const plainAsphaltTex = createPlainAsphaltTexture(maxAnisotropy);
  const sidewalkTex = createSidewalkTexture(maxAnisotropy);
  const gateSignTex = createGateSignTexture(maxAnisotropy);
  const warnSignTex = createWarningSignTexture(maxAnisotropy, 'KEEP OUT', 'RESTRICTED GROUNDS');
  const dangerSignTex = createWarningSignTexture(maxAnisotropy, 'DANGER', 'HIGH VOLTAGE · CONDEMNED');
  const leafAlphaTex = createLeafAlphaTex();
  const mistTex = createMistTex();
  const moonTex = createHauntedMoonTexture();
  const lampBeamTex = createLampBeamTex();
  textures.push(
    grassTex,
    woodsTex,
    plainAsphaltTex,
    sidewalkTex,
    gateSignTex,
    warnSignTex,
    dangerSignTex,
    leafAlphaTex,
    mistTex,
    moonTex,
    lampBeamTex
  );

  const makeRoadMat = (repeatX: number) => {
    const t = new THREE.CanvasTexture(asphaltCanvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.set(Math.max(1, repeatX), 1);
    t.anisotropy = Math.min(8, maxAnisotropy);
    textures.push(t);
    return trackMat(
      new THREE.MeshStandardMaterial({
        map: t,
        roughness: 0.9,
        metalness: 0.04,
      })
    );
  };

  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0.0 })
  );
  const woodsFloorMat = trackMat(
    new THREE.MeshStandardMaterial({ map: woodsTex, roughness: 0.98, metalness: 0.0 })
  );
  const plainAsphaltMat = trackMat(
    new THREE.MeshStandardMaterial({ map: plainAsphaltTex, roughness: 0.9, metalness: 0.04 })
  );
  const ribbonRoadMat = makeRoadMat(1);
  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.9, metalness: 0.02 })
  );
  const curbConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x625f58, roughness: 0.92, metalness: 0.02 })
  );
  const stripePaintMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide })
  );
  const yellowPaintMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xa17e22, roughness: 0.76, metalness: 0.02, side: THREE.DoubleSide })
  );
  const trackClayMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5c2f22, roughness: 0.94, metalness: 0.0 })
  );
  const gravelPathMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.96, metalness: 0.0 })
  );
  const gateStoneMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6e6a60, roughness: 0.92, metalness: 0.03 })
  );
  const gateGreenMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x102819, roughness: 0.82, metalness: 0.08 })
  );
  const gateIronMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2a1f1c, roughness: 0.78, metalness: 0.45 })
  );
  const gateSignMat = trackMat(
    new THREE.MeshStandardMaterial({ map: gateSignTex, roughness: 0.78, side: THREE.DoubleSide })
  );

  // Creepy utility pole & horror woods materials
  const creosotePoleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x261f1a, roughness: 0.92, metalness: 0.04 })
  );
  const rustedIronMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x452b20, roughness: 0.82, metalness: 0.35 })
  );
  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.62, metalness: 0.48 })
  );
  const ceramicInsulatorMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x67757d, roughness: 0.38, metalness: 0.08 })
  );
  const powerCableMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262d38,
      emissive: 0x090d14,
      roughness: 0.55,
      metalness: 0.32,
    })
  );
  const lampBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd79e,
      emissive: 0xff8c28,
      emissiveIntensity: 2.8,
      roughness: 0.25,
    })
  );
  const lampConeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffa447,
      alphaMap: lampBeamTex,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const redBeaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff6b6b,
      emissive: 0xdc2626,
      emissiveIntensity: 3.2,
      roughness: 0.25,
    })
  );
  const sparkMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.0 })
  );
  const barkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0.0 })
  );
  const leafSprayMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      alphaMap: leafAlphaTex,
      alphaTest: 0.35,
      roughness: 0.9,
      side: THREE.DoubleSide,
    })
  );
  const pineCanopyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, flatShading: true })
  );
  const mossTendrilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x272e21,
      roughness: 0.95,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    })
  );
  const fallenLeafMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, side: THREE.DoubleSide })
  );
  const crowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0d0e12, roughness: 0.65, metalness: 0.15 })
  );
  const warnSignMat = trackMat(
    new THREE.MeshStandardMaterial({ map: warnSignTex, roughness: 0.82, side: THREE.DoubleSide })
  );
  const dangerSignMat = trackMat(
    new THREE.MeshStandardMaterial({ map: dangerSignTex, roughness: 0.82, side: THREE.DoubleSide })
  );
  const tombStoneMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x525552, roughness: 0.94, metalness: 0.03 })
  );
  const mistMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const moonMat = trackMat(
    new THREE.MeshBasicMaterial({ map: moonTex, color: 0xe2c7be, fog: false })
  );
  const moonHaloMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: mistTex,
      color: 0x99332e,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      fog: false,
    })
  );
  const moonCloudMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: mistTex,
      color: 0x05070c,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      fog: false,
    })
  );
  const shadowBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x050608,
      roughness: 0.96,
      metalness: 0.02,
    })
  );
  const wildGrassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );
  const bushMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.96,
      flatShading: true,
    })
  );
  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.03,
      flatShading: true,
    })
  );
  const bloodPoolMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x450606,
      emissive: 0x160202,
      roughness: 0.16,
      metalness: 0.1,
    })
  );
  const stalkerEyeMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xff2b2b, fog: false })
  );
  const candleWaxMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.85 })
  );
  const candleFlameMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xffb347 })
  );
  const emberMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff8c42,
      transparent: true,
      opacity: 0.65,
    })
  );

  const group = new THREE.Group();
  group.name = 'DEBESMSCAT_Campus_Grounds';

  const exportGroup = new THREE.Group();
  exportGroup.name = 'DEBESMSCAT_Campus_Road_And_Grounds';
  group.add(exportGroup);

  const r = CAMPUS_ROAD_BOUNDS;

  // --- EERIE BLOOD-TINTED FULL MOON OVER NORTHERN HORIZON (Night modes only) ---
  const moonGroup = new THREE.Group();
  moonGroup.name = 'Haunted_Full_Moon';
  moonGroup.position.set(14, 108, -265);
  group.add(moonGroup);

  const moonDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(15.5, 28)), moonMat);
  moonGroup.add(moonDisc);
  const moonHalo = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(76, 76)), moonHaloMat);
  moonHalo.position.z = -0.5;
  moonGroup.add(moonHalo);
  const moonCloud = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(36, 11)), moonCloudMat);
  moonCloud.position.set(-4, 2, 0.5);
  moonGroup.add(moonCloud);

  // --- 1. HAUNTED CAMPUS TERRAIN & WOODED 3F HOUSE CLEARING ---
  const mainLawn = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1600, 1600)), grassMat);
  mainLawn.name = 'Unified_Campus_Grass';
  mainLawn.rotation.x = -Math.PI * 0.5;
  mainLawn.position.set(0, -0.015, 96);
  mainLawn.receiveShadow = !isSoftwareGl;
  exportGroup.add(mainLawn);

  const houseWoodsPad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(26, 26)), woodsFloorMat);
  houseWoodsPad.name = 'House_Woodland_Lot';
  houseWoodsPad.rotation.x = -Math.PI * 0.5;
  houseWoodsPad.position.set(CAMPUS_LOT_TRANSFORMS.house.x, 0.002, CAMPUS_LOT_TRANSFORMS.house.z);
  houseWoodsPad.receiveShadow = !isSoftwareGl;
  exportGroup.add(houseWoodsPad);

  // --- 2. WEATHERED CRACKED ROAD NETWORK (Pages 1 -> 4) ---
  const addRoadSegment = (
    name: string,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    orientation: 'ew' | 'ns' | 'junction'
  ) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const mesh =
      orientation === 'ns'
        ? setShadow(
            new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(d, 0.07, w)),
              makeRoadMat(Math.max(1, Math.round(d / 10)))
            ),
            false,
            true
          )
        : setShadow(
            new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(w, 0.07, d)),
              orientation === 'junction'
                ? plainAsphaltMat
                : makeRoadMat(Math.max(1, Math.round(w / 10)))
            ),
            false,
            true
          );
    mesh.name = name;
    mesh.position.set(cx, 0.0, cz);
    if (orientation === 'ns') {
      mesh.rotation.y = Math.PI * 0.5;
    }
    exportGroup.add(mesh);
  };

  // Straight Entrance Avenue split cleanly across River Bridge (Z = 188.5..199.5)
  addRoadSegment(
    'Long_Entrance_Avenue_South',
    r.entranceRoadMinX,
    r.entranceRoadMaxX,
    r.bridgeMaxZ,
    r.entranceRoadMaxZ,
    'ns'
  );
  addRoadSegment(
    'Long_Entrance_Avenue_North',
    r.entranceRoadMinX,
    r.entranceRoadMaxX,
    r.entranceRoadMinZ,
    r.bridgeMinZ,
    'ns'
  );

  // Page 1 Curved Branch Road West to DEBESMSCAT Park (-53, 296)
  const parkRibbon = setShadow(
    new THREE.Mesh(
      trackGeo(buildPolylineRibbonGeometry(PARK_ROAD_PTS, r.parkRoadHalfWidth, 0.036)),
      ribbonRoadMat
    ),
    false,
    true
  );
  parkRibbon.name = 'Curved_DEBESMSCAT_Park_Road';
  exportGroup.add(parkRibbon);

  // Page 1 Inner Access Road (Park turnoff -> Classroom / Annex / Student Center), Student Center Spur & Classroom T-Driveway
  addRoadSegment(
    'Page1_Inner_Access_Road',
    r.page1InnerRoadMinX,
    r.page1InnerRoadMaxX,
    r.studentCenterSpurMaxZ,
    r.page1InnerRoadMaxZ,
    'ns'
  );
  addRoadSegment(
    'Page1_Inner_Junction_South',
    r.page1InnerRoadMinX,
    r.page1InnerRoadMaxX,
    r.studentCenterSpurMinZ,
    r.studentCenterSpurMaxZ,
    'junction'
  );
  addRoadSegment(
    'Page1_StudentCenter_Spur',
    r.studentCenterSpurMinX,
    r.page1InnerRoadMinX,
    r.studentCenterSpurMinZ,
    r.studentCenterSpurMaxZ,
    'ew'
  );
  addRoadSegment(
    'Page1_Classroom_Row_Driveway',
    r.classroomDriveMinX,
    r.classroomDriveMaxX,
    r.classroomDriveMinZ,
    r.classroomDriveMaxZ,
    'ew'
  );

  // Page 3 East Woods Paved Branch Road (Old Library / Yellow Bldg -> 3F House woods)
  addRoadSegment(
    'Page3_OldLib_East_Road',
    r.eastBranchRoadMinX,
    r.eastBranchRoadMaxX,
    r.eastBranchRoadMinZ,
    r.eastBranchRoadMaxZ,
    'ew'
  );

  // Page 4 North Apex COE Entry Driveway
  addRoadSegment(
    'Page4_COE_Apex_Driveway',
    r.coeDriveMinX,
    r.coeDriveMaxX,
    r.coeDriveMinZ,
    r.coeDriveMaxZ,
    'ns'
  );

  // Smooth asphalt junction patches where spurs branch cleanly off Entrance Ave & Inner Road
  for (const [jx, jz, jw, jd] of [
    [-23.5, 315.5, 6.2, 6.2],
    [-4.0, 229.0, 3.2, 5.2],
    [4.0, 91.0, 3.2, 5.2],
    [-6.0, -114.0, 5.4, 4.2],
  ] as const) {
    addRoadSegment(`Junction_Spur_${jx}_${jz}`, jx - jw * 0.5, jx + jw * 0.5, jz - jd * 0.5, jz + jd * 0.5, 'junction');
    const last = exportGroup.children[exportGroup.children.length - 1];
    if (last) last.position.y = 0.002;
  }

  const roundGeo = trackGeo(new THREE.RingGeometry(r.roundaboutInnerR, r.roundaboutOuterR, 42));
  roundGeo.rotateX(-Math.PI * 0.5);
  const roundMesh = setShadow(new THREE.Mesh(roundGeo, plainAsphaltMat), false, true);
  roundMesh.name = 'Plaza_Roundabout_Road';
  roundMesh.position.set(r.roundaboutCenterX, 0.036, r.roundaboutCenterZ);
  exportGroup.add(roundMesh);

  for (const rad of [r.roundaboutInnerR + 0.22, r.roundaboutOuterR - 0.22]) {
    const shGeo = trackGeo(new THREE.RingGeometry(rad - 0.12, rad + 0.12, 42));
    shGeo.rotateX(-Math.PI * 0.5);
    const sh = new THREE.Mesh(shGeo, stripePaintMat);
    sh.position.set(r.roundaboutCenterX, 0.038, r.roundaboutCenterZ);
    exportGroup.add(sh);
  }
  const midRoundR = (r.roundaboutInnerR + r.roundaboutOuterR) * 0.5;
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * Math.PI * 2;
    const dGeo = trackGeo(new THREE.RingGeometry(midRoundR - 0.12, midRoundR + 0.12, 3, 1, a0, Math.PI / 11));
    dGeo.rotateX(-Math.PI * 0.5);
    const d = new THREE.Mesh(dGeo, yellowPaintMat);
    d.position.set(r.roundaboutCenterX, 0.038, r.roundaboutCenterZ);
    exportGroup.add(d);
  }

  const islandCurb = setShadow(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(r.roundaboutInnerR - 0.15, r.roundaboutInnerR, 0.18, 32)),
      curbConcreteMat
    ),
    false,
    true
  );
  islandCurb.position.set(r.roundaboutCenterX, 0.09, r.roundaboutCenterZ);
  exportGroup.add(islandCurb);

  const islandGrass = setShadow(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(r.roundaboutInnerR - 0.45, r.roundaboutInnerR - 0.45, 0.2, 32)),
      grassMat
    ),
    false,
    true
  );
  islandGrass.position.set(r.roundaboutCenterX, 0.095, r.roundaboutCenterZ);
  exportGroup.add(islandGrass);

  // Haunted broken monument obelisk + eerie red warning beacon on Roundabout center island
  const obeliskBase = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.45, 2.2)), curbConcreteMat));
  obeliskBase.position.set(r.roundaboutCenterX, 0.42, r.roundaboutCenterZ);
  exportGroup.add(obeliskBase);
  const obeliskShaft = setShadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.62, 3.2, 6)), tombStoneMat)
  );
  obeliskShaft.position.set(r.roundaboutCenterX, 2.15, r.roundaboutCenterZ);
  obeliskShaft.rotation.z = 0.06;
  exportGroup.add(obeliskShaft);
  const roundaboutBeacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 10, 8)), redBeaconMat);
  roundaboutBeacon.position.set(r.roundaboutCenterX - 0.1, 3.85, r.roundaboutCenterZ);
  exportGroup.add(roundaboutBeacon);

  for (const [label, pts, sideX] of [
    ['Loop_Arm_West', LOOP_ARM_WEST_PTS, r.westLoopCenterX],
    ['Loop_Arm_East', LOOP_ARM_EAST_PTS, r.eastLoopCenterX],
  ] as const) {
    const ribbon = setShadow(
      new THREE.Mesh(
        trackGeo(buildPolylineRibbonGeometry(pts, r.loopHalfWidth, 0.0355)),
        ribbonRoadMat
      ),
      false,
      true
    );
    ribbon.name = label;
    exportGroup.add(ribbon);

    const cap = setShadow(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(r.loopHalfWidth, r.loopHalfWidth, 0.07, 20)), plainAsphaltMat),
      false,
      true
    );
    cap.position.set(sideX, 0.0, 7.6);
    exportGroup.add(cap);
  }

  addRoadSegment('West_Loop_South', r.westLoopMinX, r.westLoopMaxX, r.crossRoadMaxZ, r.loopStraightMaxZ, 'ns');
  addRoadSegment('Junction_West_Cross', r.westLoopMinX, r.westLoopMaxX, r.crossRoadMinZ, r.crossRoadMaxZ, 'junction');
  addRoadSegment('West_Loop_North', r.westLoopMinX, r.westLoopMaxX, r.loopStraightMinZ, r.crossRoadMinZ, 'ns');

  addRoadSegment('East_Loop_South', r.eastLoopMinX, r.eastLoopMaxX, r.crossRoadMaxZ, r.loopStraightMaxZ, 'ns');
  addRoadSegment('Junction_East_Cross', r.eastLoopMinX, r.eastLoopMaxX, r.crossRoadMinZ, r.crossRoadMaxZ, 'junction');
  addRoadSegment('East_Loop_North', r.eastLoopMinX, r.eastLoopMaxX, r.loopStraightMinZ, r.crossRoadMinZ, 'ns');

  addRoadSegment(
    'Top_Loop_North_Road',
    -r.topLoopStraightHalfX,
    r.topLoopStraightHalfX,
    r.topLoopMinZ,
    r.topLoopMaxZ,
    'ew'
  );

  for (const [dir, startAngle] of [
    [-1, Math.PI * 0.5],
    [1, 0],
  ] as const) {
    const cx = dir * r.topLoopStraightHalfX;
    const cz = r.loopStraightMinZ;
    const arcGeo = trackGeo(
      new THREE.RingGeometry(r.topCornerInnerR, r.topCornerOuterR, 24, 1, startAngle, Math.PI * 0.5)
    );
    arcGeo.rotateX(-Math.PI * 0.5);
    const arc = setShadow(new THREE.Mesh(arcGeo, plainAsphaltMat), false, true);
    arc.name = dir < 0 ? 'Top_Left_Loop_Arc' : 'Top_Right_Loop_Arc';
    arc.position.set(cx, 0.036, cz);
    exportGroup.add(arc);

    for (const rad of [r.topCornerInnerR + 0.22, r.topCornerOuterR - 0.22]) {
      const shGeo = trackGeo(
        new THREE.RingGeometry(rad - 0.11, rad + 0.11, 24, 1, startAngle, Math.PI * 0.5)
      );
      shGeo.rotateX(-Math.PI * 0.5);
      const sh = new THREE.Mesh(shGeo, stripePaintMat);
      sh.position.set(cx, 0.038, cz);
      exportGroup.add(sh);
    }
    for (let i = 0; i < 6; i++) {
      const a0 = startAngle + ((i + 0.18) / 6) * (Math.PI * 0.5);
      const dGeo = trackGeo(
        new THREE.RingGeometry(r.topCornerRadius - 0.12, r.topCornerRadius + 0.12, 4, 1, a0, (0.55 / 6) * (Math.PI * 0.5))
      );
      dGeo.rotateX(-Math.PI * 0.5);
      const d = new THREE.Mesh(dGeo, yellowPaintMat);
      d.position.set(cx, 0.038, cz);
      exportGroup.add(d);
    }
  }

  addRoadSegment(
    'Plaza_Inner_Cross_Road',
    r.crossRoadMinX,
    r.crossRoadMaxX,
    r.crossRoadMinZ,
    r.crossRoadMaxZ,
    'ew'
  );

  // --- 3. WORN CROSSWALKS ---
  const nsStripeGeo = trackGeo(new THREE.BoxGeometry(2.5, 0.01, 0.42));
  for (const cz of r.entranceCrosswalkZs) {
    for (let s = -3; s <= 3; s++) {
      for (const laneX of [-1.9, 1.9]) {
        const bar = setShadow(new THREE.Mesh(nsStripeGeo, stripePaintMat), false, true);
        bar.position.set(laneX, 0.037, cz + s * 0.58);
        exportGroup.add(bar);
      }
    }
  }

  const ewStripeGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.01, 2.3));
  for (const cx of r.crossRoadCrosswalkXs) {
    for (let s = -3; s <= 3; s++) {
      for (const laneZ of [r.crossRoadCenterZ - 1.5, r.crossRoadCenterZ + 1.5]) {
        const bar = setShadow(new THREE.Mesh(ewStripeGeo, stripePaintMat), false, true);
        bar.position.set(cx + s * 0.58, 0.037, laneZ);
        exportGroup.add(bar);
      }
    }
  }
  for (const cx of r.topLoopCrosswalkXs) {
    for (let s = -3; s <= 3; s++) {
      for (const laneZ of [r.topLoopCenterZ - 1.5, r.topLoopCenterZ + 1.5]) {
        const bar = setShadow(new THREE.Mesh(ewStripeGeo, stripePaintMat), false, true);
        bar.position.set(cx + s * 0.58, 0.037, laneZ);
        exportGroup.add(bar);
      }
    }
  }

  // --- 4. HAUNTED RUSTED DEBESMSCAT MAIN ENTRANCE GATE (Z = 324, CLOSED UNTIL MAIN GATE MASTER KEY) ---
  const gateGroup = new THREE.Group();
  gateGroup.name = 'DEBESMSCAT_Main_Gate';
  gateGroup.position.set(0, 0, r.gateZ);
  exportGroup.add(gateGroup);

  const gateLockStatusMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf87171,
      emissive: 0xef4444,
      emissiveIntensity: 3.0,
      roughness: 0.2,
    })
  );
  const gatePadlockMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.42, metalness: 0.72 })
  );
  const gateLeafSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.48, metalness: 0.65 })
  );
  const gateLeafPivots: { pivot: THREE.Group; dir: -1 | 1 }[] = [];
  const leafWidth = 4.55;
  const leafHeight = 2.6;
  const gateHingeX = 4.55;
  const leafRailGeo = trackGeo(new THREE.BoxGeometry(leafWidth, 0.09, 0.09));
  const leafStileGeo = trackGeo(new THREE.BoxGeometry(0.1, leafHeight, 0.1));
  const leafBarGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, leafHeight + 0.12, 6));
  const leafFinialGeo = trackGeo(new THREE.ConeGeometry(0.048, 0.16, 4));
  const pikeGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.032, 1.4, 5));

  for (const dir of [-1, 1] as const) {
    const px = dir * 5.2;
    const base = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 1.1, 1.6)), gateGreenMat));
    base.position.set(px, 0.55, 0);
    gateGroup.add(base);

    const col = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.25, 4.6, 1.3)), gateStoneMat));
    col.position.set(px, 3.4, 0);
    gateGroup.add(col);

    const cap = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.55, 0.35, 1.6)), gateGreenMat));
    cap.position.set(px, 5.85, 0);
    gateGroup.add(cap);

    const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 8, 6)), redBeaconMat);
    beacon.position.set(px, 6.14, 0);
    gateGroup.add(beacon);

    const wall = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16.0, 0.9, 0.35)), gateStoneMat));
    wall.position.set(dir * 14.0, 0.45, 0);
    gateGroup.add(wall);

    const railTop = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16.0, 0.08, 0.08)), gateIronMat));
    railTop.position.set(dir * 14.0, 1.85, 0);
    gateGroup.add(railTop);

    for (let k = 0; k < 14; k++) {
      const pike = setShadow(new THREE.Mesh(pikeGeo, gateIronMat));
      pike.position.set(dir * (6.6 + k * 1.05), 1.48, 0);
      pike.rotation.z = (rng() - 0.5) * 0.2;
      gateGroup.add(pike);
    }

    const leafPivot = new THREE.Group();
    leafPivot.name = dir < 0 ? 'MainGate_Leaf_West' : 'MainGate_Leaf_East';
    leafPivot.position.set(dir * gateHingeX, 0.0, 0.0);
    gateGroup.add(leafPivot);
    gateLeafPivots.push({ pivot: leafPivot, dir });

    const signCenter = -dir;
    const midSpanX = signCenter * (leafWidth * 0.5);

    for (const ry of [0.22, 1.25, 2.48]) {
      const rail = setShadow(new THREE.Mesh(leafRailGeo, gateIronMat));
      rail.position.set(midSpanX, ry, 0);
      leafPivot.add(rail);
    }

    for (const endX of [0.06 * signCenter, (leafWidth - 0.06) * signCenter]) {
      const stile = setShadow(new THREE.Mesh(leafStileGeo, gateIronMat));
      stile.position.set(endX, leafHeight * 0.5 + 0.08, 0);
      leafPivot.add(stile);
    }

    for (let p = 1; p <= 8; p++) {
      const bx = signCenter * (p * (leafWidth / 9));
      const bar = setShadow(new THREE.Mesh(leafBarGeo, gateIronMat));
      bar.position.set(bx, leafHeight * 0.5 + 0.1, 0);
      leafPivot.add(bar);

      const finial = new THREE.Mesh(leafFinialGeo, gateIronMat);
      finial.position.set(bx, leafHeight + 0.24, 0);
      finial.rotation.y = Math.PI * 0.25;
      leafPivot.add(finial);
    }

    if (dir === -1) {
      const lockPlate = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.42, 0.18)), gateLeafSteelMat));
      lockPlate.position.set(leafWidth - 0.12, 1.24, 0);
      leafPivot.add(lockPlate);

      const padlockBody = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.22, 0.12)), gatePadlockMat));
      padlockBody.position.set(leafWidth - 0.04, 1.18, -0.14);
      leafPivot.add(padlockBody);

      const lockLight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.11, 0.05)), gateLockStatusMat);
      lockLight.position.set(leafWidth - 0.12, 1.36, -0.11);
      leafPivot.add(lockLight);
    }
  }
  let gateUnlockedTarget = false;
  let gateOpenProgress = 0;
  const archBeam = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.2, 1.75, 0.85)), gateGreenMat));
  archBeam.position.set(0, 5.45, 0);
  gateGroup.add(archBeam);

  const gateBannerFront = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.6, 1.45)), gateSignMat);
  gateBannerFront.position.set(0, 5.45, 0.45);
  gateGroup.add(gateBannerFront);

  const gateBannerBack = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.6, 1.45)), gateSignMat);
  gateBannerBack.position.set(0, 5.45, -0.45);
  gateBannerBack.rotation.y = Math.PI;
  gateGroup.add(gateBannerBack);

  // --- 5. WEATHERED SIDEWALKS & STITCHED CONNECTOR WALKWAYS ---
  const addWalkApron = (cx: number, cz: number, w: number, d: number, y = 0.0) => {
    const walk = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.048, d)), sidewalkMat),
      false,
      true
    );
    walk.position.set(cx, y, cz);
    exportGroup.add(walk);
  };

  // Entrance Sidewalks split cleanly at Road Junctions & River Bridge (never sticking through crossroads)
  // West Sidewalk (-5.1): gaps at Park turnoff (313.5..318.5), Classroom Row driveway (226.5..231.5), River Bridge (188.5..199.5)
  addWalkApron(-5.1, 327.25, 2.2, 17.5, 0.02);
  addWalkApron(-5.1, 272.5, 2.2, 82.0, 0.02);
  addWalkApron(-5.1, 213.0, 2.2, 27.0, 0.02);
  addWalkApron(-5.1, 117.5, 2.2, 142.0, 0.02);

  // East Sidewalk (+5.1): gaps at River Bridge (188.5..199.5) and East Woods Paved Road (88.5..93.5)
  addWalkApron(5.1, 267.75, 2.2, 136.5, 0.02);
  addWalkApron(5.1, 141.0, 2.2, 95.0, 0.02);
  addWalkApron(5.1, 67.5, 2.2, 42.0, 0.02);

  // Page 1 Walkways linking Inner Access Road & T-Driveway directly to Doors
  addWalkApron(-27.85, 305.0, 3.2, 4.4); // Classroom (Gate West)
  addWalkApron(-27.6, 279.45, 3.4, 4.6); // Annex Building
  addWalkApron(-28.8, 256.0, 2.2, 5.2);  // Student Center
  addWalkApron(-27.4, 229.0, 2.2, 4.8);  // Classroom (Rice Field North)

  // Page 2 Walkways (North of Bridge)
  addWalkApron(-10.8, 173.0, 9.4, 3.8);   // Classroom 2F
  addWalkApron(-10.6, 150.0, 9.0, 3.8);   // Science Lab 2F
  addWalkApron(10.7, 156.0, 9.0, 3.8);    // ABE Building 2F

  // Page 3 Walkways
  addWalkApron(-10.5, 128.5, 8.8, 3.8);   // CCIT 2F
  addWalkApron(-10.6, 95.0, 9.0, 3.8);    // Blue Building 2F
  addWalkApron(-10.7, 67.5, 9.0, 3.8);    // Function Hall 2F
  addWalkApron(10.7, 114.25, 9.0, 3.8);   // Yellow Building 2F
  addWalkApron(10.7, 70.0, 9.0, 3.8);     // Old Library 2F

  // Haunted Gravel Turn from East Woods Paved Road end (X=45, Z=91) North to 3F Haunted House porch (52, 82.6)
  const houseTrailEW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.032, 2.6)), gravelPathMat);
  houseTrailEW.position.set(44.2, 0.005, 91.0);
  exportGroup.add(houseTrailEW);
  const houseTrailNS = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.032, 10.5)), gravelPathMat);
  houseTrailNS.position.set(44.5, 0.005, 86.8);
  exportGroup.add(houseTrailNS);
  const houseTrailTurn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.0, 0.032, 2.6)), gravelPathMat);
  houseTrailTurn.position.set(48.2, 0.005, 82.6);
  exportGroup.add(houseTrailTurn);

  // Page 4 Walkways
  addWalkApron(0, 15.5, 5.4, 13.0);        // Roundabout -> 6 Stands -> Plaza forecourt
  addWalkApron(-26.5, -24.4, 4.6, 5.0);    // General Library
  addWalkApron(0.0, -24.5, 4.6, 5.0);      // Registration Office
  addWalkApron(24.5, -24.5, 4.6, 5.0);     // CIT Building 2F
  addWalkApron(-48.75, -58.0, 7.5, 4.0);   // NSTP West Entrance -> West Loop Road
  addWalkApron(-48.05, -85.0, 8.9, 4.4);   // OSAS West Entrance -> West Loop Road
  addWalkApron(0.0, -40.5, 4.6, 5.0);      // B-Court South Link
  addWalkApron(0.0, -87.0, 4.6, 7.0);      // Field -> Gymnasium Link
  addWalkApron(0.0, -106.5, 4.6, 7.0);     // Gymnasium -> Top Loop Road
  addWalkApron(-62.6, -22.0, 6.6, 4.0);    // Campus Hostel
  addWalkApron(-62.6, -68.0, 6.6, 4.0);    // Campus Clinic
  addWalkApron(49.6, -57.5, 5.8, 4.4);     // Computer Lab East Entrance -> East Loop Road
  addWalkApron(48.7, -94.65, 7.6, 4.0);    // Foodtech East Entrance -> East Loop Road
  addWalkApron(62.7, -20.0, 6.6, 4.0);     // Classroom (East Wing)
  addWalkApron(62.7, -47.8, 6.6, 4.0);     // Engineering
  addWalkApron(62.7, -90.0, 6.6, 4.2);     // Graduate School
  addWalkApron(-6.0, -121.0, 4.8, 4.0);    // College of Education (COE Apex)
  addWalkApron(15.6, -119.8, 4.4, 5.0);    // Classroom (Education East Annex)

  // --- 5B. GUIDE MAP LANDMARKS: GUARD HOUSE/TENT, PARK, RICE FIELD, GARDEN, RIVER & BRIDGE & DAM, COURTYARD TABLES/CHAIRS/FENCES, PLAZA 6 STANDS & POND, WAVY CIT PATH ---
  const parkBarkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.96, metalness: 0.0 })
  );
  const parkLeafDarkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e4d23, roughness: 0.9, flatShading: true })
  );
  const parkLeafMidMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2f6d31, roughness: 0.88, flatShading: true })
  );
  const parkLeafLightMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x45883e, roughness: 0.86, flatShading: true })
  );
  const benchWoodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7c502c, roughness: 0.82, metalness: 0.04 })
  );
  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x144558,
      emissive: 0x051a24,
      roughness: 0.16,
      metalness: 0.35,
    })
  );
  const paddyGreenMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x355c24, roughness: 0.94, metalness: 0.0 })
  );
  const paddyStalkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x778d2e, roughness: 0.88 })
  );
  const tentCanopyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.82, side: THREE.DoubleSide })
  );
  const crownGeo = trackGeo(new THREE.IcosahedronGeometry(1.0, 1));

  const addLeafyTree = (parent: THREE.Group, tx: number, tz: number, trunkH: number, trunkR: number, yaw: number) => {
    const tree = new THREE.Group();
    tree.position.set(tx, 0.04, tz);
    tree.rotation.y = yaw;
    const trunk = setShadow(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(trunkR * 0.58, trunkR * 1.12, trunkH, 8)), parkBarkMat),
      true,
      true
    );
    trunk.position.y = trunkH * 0.5;
    tree.add(trunk);
    for (const [px, py, pz, sx, sy, sz, mat] of [
      [0, trunkH + 0.45, 0, 1.32, 0.92, 1.32, parkLeafDarkMat],
      [-0.78, trunkH + 0.08, 0.48, 0.92, 0.72, 0.88, parkLeafMidMat],
      [0.74, trunkH + 0.12, -0.42, 0.88, 0.7, 0.86, parkLeafMidMat],
      [0.25, trunkH + 0.82, 0.42, 0.82, 0.66, 0.78, parkLeafLightMat],
    ] as [number, number, number, number, number, number, THREE.MeshStandardMaterial][]) {
      const puff = setShadow(new THREE.Mesh(crownGeo, mat), true, true);
      puff.position.set(px, py, pz);
      puff.scale.set(sx, sy, sz);
      tree.add(puff);
    }
    parent.add(tree);
  };

  const benchSeatGeo = trackGeo(new THREE.BoxGeometry(2.15, 0.055, 0.125));
  const benchBackGeo = trackGeo(new THREE.BoxGeometry(2.15, 0.115, 0.045));
  const benchLegGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.44, 0.48));
  const benchPostGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.46, 0.06));
  const addLongBenchTo = (parent: THREE.Group, bx: number, bz: number, rotY: number) => {
    const bench = new THREE.Group();
    bench.position.set(bx, 0.04, bz);
    bench.rotation.y = rotY;
    for (const lx of [-0.88, 0, 0.88]) {
      const leg = setShadow(new THREE.Mesh(benchLegGeo, darkSteelMat), true, true);
      leg.position.set(lx, 0.22, 0);
      bench.add(leg);
      const backPost = setShadow(new THREE.Mesh(benchPostGeo, darkSteelMat), true, true);
      backPost.position.set(lx, 0.62, -0.22);
      backPost.rotation.x = -0.22;
      bench.add(backPost);
    }
    for (const sz of [-0.14, 0.01, 0.16]) {
      const plank = setShadow(new THREE.Mesh(benchSeatGeo, benchWoodMat), true, true);
      plank.position.set(0, 0.465, sz);
      bench.add(plank);
    }
    for (const [by, bzOff] of [[0.6, -0.2], [0.74, -0.235], [0.88, -0.27]]) {
      const slat = setShadow(new THREE.Mesh(benchBackGeo, benchWoodMat), true, true);
      slat.position.set(0, by, bzOff);
      slat.rotation.x = -0.22;
      bench.add(slat);
    }
    parent.add(bench);
  };

  // Page 1 East Guard House & Tent (+11.5, 317)
  {
    const gh = new THREE.Group();
    gh.name = 'Gate_Guard_House_Tent';
    gh.position.set(11.5, 0, 317.0);
    exportGroup.add(gh);
    const slab = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.14, 3.4)), sidewalkMat), false, true);
    slab.position.y = 0.07;
    gh.add(slab);
    const booth = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 2.35, 2.4)), gateStoneMat));
    booth.position.set(0, 1.24, 0.2);
    gh.add(booth);
    const boothRoof = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.1, 0.22, 2.9)), gateGreenMat));
    boothRoof.position.set(0, 2.52, 0.2);
    gh.add(boothRoof);
    const tentRoof = setShadow(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.35, 0.95, 4)), tentCanopyMat));
    tentRoof.position.set(-0.2, 2.9, -1.65);
    tentRoof.rotation.y = Math.PI * 0.25;
    gh.add(tentRoof);
    for (const px of [-1.45, 1.05]) {
      const tp = setShadow(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6)), darkSteelMat));
      tp.position.set(px, 1.2, -2.55);
      gh.add(tp);
    }
    const guardLight = new THREE.PointLight(0xffd28a, 10, 11, 1.6);
    guardLight.position.set(0, 2.35, -1.2);
    gh.add(guardLight);
  }

  // Page 1 DEBESMSCAT Park (-46, 296)
  {
    const park = new THREE.Group();
    park.name = 'DEBESMSCAT_Park';
    park.position.set(r.parkCenterX, 0, r.parkCenterZ);
    exportGroup.add(park);
    const parkPad = setShadow(new THREE.Mesh(trackGeo(new THREE.CircleGeometry(11.5, 28)), grassMat), false, true);
    parkPad.rotation.x = -Math.PI * 0.5;
    parkPad.position.y = 0.015;
    park.add(parkPad);
    const gazeboPad = setShadow(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.2, 4.4, 0.14, 16)), sidewalkMat), false, true);
    gazeboPad.position.y = 0.07;
    park.add(gazeboPad);
    const parkSignTex = createWarningSignTexture(maxAnisotropy, 'DEBESMSCAT', 'CAMPUS PARK');
    textures.push(parkSignTex);
    const parkSignMat = trackMat(new THREE.MeshStandardMaterial({ map: parkSignTex, roughness: 0.78 }));
    for (const sx of [-2.2, 2.2]) {
      const post = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 2.4, 0.16)), curbConcreteMat));
      post.position.set(sx, 1.2, 5.2);
      park.add(post);
    }
    const signBoard = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 1.35, 0.18)), parkSignMat));
    signBoard.position.set(0, 1.85, 5.2);
    park.add(signBoard);
    addLongBenchTo(park, -5.2, 0, Math.PI * 0.5);
    addLongBenchTo(park, 5.2, 0, -Math.PI * 0.5);
    addLongBenchTo(park, 0, -5.2, 0);
    addLeafyTree(park, -7.8, -6.2, 3.0, 0.2, 0.4);
    addLeafyTree(park, 7.8, -6.0, 3.2, 0.2, 1.9);
    addLeafyTree(park, -8.2, 4.8, 2.9, 0.19, 3.1);
  }

  // Page 1 Rice Field (X: -18.5..-6.5, Z: 248..274 between Main Ave & Inner Access Road)
  {
    const rf = new THREE.Group();
    rf.name = 'Campus_Rice_Field';
    exportGroup.add(rf);
    const basin = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.6, 0.08, 25.6)), paddyGreenMat), false, true);
    basin.position.set(-12.5, 0.04, 261.0);
    rf.add(basin);
    const dikeNSGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.26, 26.0));
    for (const dx of [-18.35, -6.65]) {
      const dike = setShadow(new THREE.Mesh(dikeNSGeo, curbConcreteMat), false, true);
      dike.position.set(dx, 0.13, 261.0);
      rf.add(dike);
    }
    const stalkGeo = trackGeo(new THREE.ConeGeometry(0.06, 0.56, 4));
    const stalkCount = 11 * 22;
    const stalkIM = new THREE.InstancedMesh(stalkGeo, paddyStalkMat, stalkCount);
    let si = 0;
    for (let ix = 0; ix < 11; ix++) {
      for (let iz = 0; iz < 22; iz++) {
        _dummy.position.set(-17.3 + ix * 0.96, 0.3, 249.5 + iz * 1.08);
        _dummy.rotation.set((rng() - 0.5) * 0.16, rng() * Math.PI, (rng() - 0.5) * 0.16);
        _dummy.scale.setScalar(0.9 + rng() * 0.35);
        _dummy.updateMatrix();
        stalkIM.setMatrixAt(si++, _dummy.matrix);
      }
    }
    stalkIM.computeBoundingSphere();
    rf.add(stalkIM);
  }

  // Page 2 West Garden (-14.5, 209)
  {
    const gdn = new THREE.Group();
    gdn.name = 'West_Campus_Garden';
    gdn.position.set(-14.5, 0, 209.0);
    exportGroup.add(gdn);
    const lawn = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 0.08, 10.5)), paddyGreenMat), false, true);
    lawn.position.y = 0.04;
    gdn.add(lawn);
    addLeafyTree(gdn, -3.2, -2.5, 2.7, 0.17, 0.5);
    addLeafyTree(gdn, 3.0, 2.6, 2.8, 0.17, 2.2);
    const bushBallGeo = trackGeo(new THREE.DodecahedronGeometry(0.45, 0));
    for (const [bx, bz] of [[-3.5, 3.2], [0, 3.8], [3.5, -3.0], [-1.5, -3.5]]) {
      const bush = setShadow(new THREE.Mesh(bushBallGeo, parkLeafMidMat), true, true);
      bush.position.set(bx, 0.35, bz);
      gdn.add(bush);
    }
  }

  // Page 2 River, Walkable Bridge, North Bank Wall (-15, 186), River Dam Unit (+14.5, 194)
  {
    const riverGroup = new THREE.Group();
    riverGroup.name = 'Campus_River_Bridge_Dam';
    exportGroup.add(riverGroup);

    const water = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(240, 10.2)), waterMat);
    water.rotation.x = -Math.PI * 0.5;
    water.position.set(0, 0.018, 194.0);
    riverGroup.add(water);

    const bankWallGeo = trackGeo(new THREE.BoxGeometry(86.0, 0.68, 0.55));
    for (const zPos of [188.85, 199.15]) {
      const wBank = setShadow(new THREE.Mesh(bankWallGeo, curbConcreteMat), false, true);
      wBank.position.set(-49.4, 0.34, zPos);
      riverGroup.add(wBank);
      const eBank = setShadow(new THREE.Mesh(bankWallGeo, curbConcreteMat), false, true);
      eBank.position.set(49.4, 0.34, zPos);
      riverGroup.add(eBank);
    }

    // Walkable Concrete Bridge at X = -6.4..+6.4, Z = 188.5..199.5
    const bridgeDeck = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.8, 0.14, 11.2)), plainAsphaltMat), true, true);
    bridgeDeck.position.set(0, 0.02, 194.0);
    riverGroup.add(bridgeDeck);
    for (const rx of [-6.32, 6.32]) {
      const parapet = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 1.05, 11.2)), curbConcreteMat), true, true);
      parapet.position.set(rx, 0.56, 194.0);
      riverGroup.add(parapet);
    }

    // Page 2 Stone Wall North of River (-15, 186)
    const wall = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 2.2, 0.7)), gateStoneMat), true, true);
    wall.position.set(-15.0, 1.1, 186.0);
    riverGroup.add(wall);

    // Page 2 East River Dam Unit (+14.5, 194)
    const damBody = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 2.4, 7.2)), curbConcreteMat), true, true);
    damBody.position.set(14.5, 0.75, 194.0);
    riverGroup.add(damBody);
    const gateFrame = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 2.8, 0.35)), darkSteelMat), true, true);
    gateFrame.position.set(14.5, 2.1, 194.0);
    riverGroup.add(gateFrame);
  }

  // Page 1-3 Roadside Fence lines & Courtyard Trees / Table / Long Chairs
  {
    const fg = new THREE.Group();
    fg.name = 'Roadside_Fences_And_Courtyard';
    exportGroup.add(fg);

    const addFenceSeg = (z0: number, z1: number) => {
      const len = z1 - z0;
      const cz = (z0 + z1) * 0.5;
      const rail = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.9, len)), gateIronMat), true, true);
      rail.position.set(-12.65, 0.7, cz);
      fg.add(rail);
      const count = Math.max(2, Math.round(len / 2.2));
      const postGeo = trackGeo(new THREE.BoxGeometry(0.18, 1.25, 0.18));
      for (let i = 0; i <= count; i++) {
        const post = setShadow(new THREE.Mesh(postGeo, curbConcreteMat), true, true);
        post.position.set(-12.65, 0.62, z0 + (i / count) * len);
        fg.add(post);
      }
    };
    // Page 2 & Page 3 Roadside Fence lines flanking building facades cleanly around entrances
    addFenceSeg(175.5, 181.5);
    addFenceSeg(164.5, 170.5);
    addFenceSeg(152.5, 160.0);
    addFenceSeg(140.0, 147.5);
    addFenceSeg(130.5, 135.5);
    addFenceSeg(117.0, 126.0);
    addFenceSeg(97.5, 105.0);
    addFenceSeg(85.0, 92.5);
    addFenceSeg(70.0, 77.0);
    addFenceSeg(58.5, 65.0);

    // Page 1 Courtyard Bushes between Classroom (305), Annex (281.5), and Student Center (256)
    const courtyardBushGeo = trackGeo(new THREE.DodecahedronGeometry(0.55, 0));
    for (const [bx, bz] of [
      [-31.5, 295.6],
      [-33.2, 296.4],
      [-34.8, 295.2],
      [-31.6, 267.8],
      [-33.4, 267.0],
      [-35.0, 268.2],
    ]) {
      const bMesh = setShadow(new THREE.Mesh(courtyardBushGeo, parkLeafMidMat), true, true);
      bMesh.position.set(bx, 0.42, bz);
      bMesh.scale.set(1.2, 0.85, 1.15);
      fg.add(bMesh);
    }

    // Page 1 Fenced Tree Enclosures between Main Entrance Ave & Inner Access Road
    const postBoxGeo = trackGeo(new THREE.BoxGeometry(0.16, 1.05, 0.16));
    const addBoxFence = (x0: number, x1: number, z0: number, z1: number) => {
      const w = x1 - x0;
      const d = z1 - z0;
      const cx = (x0 + x1) * 0.5;
      const cz = (z0 + z1) * 0.5;
      for (const rz of [z0, z1]) {
        const railEW = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.08, 0.08)), gateIronMat), true, true);
        railEW.position.set(cx, 0.68, rz);
        fg.add(railEW);
      }
      for (const rx of [x0, x1]) {
        const railNS = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.08, d)), gateIronMat), true, true);
        railNS.position.set(rx, 0.68, cz);
        fg.add(railNS);
      }
      for (let i = 0; i <= 4; i++) {
        const px = x0 + (i / 4) * w;
        for (const pz of [z0, z1]) {
          const p = setShadow(new THREE.Mesh(postBoxGeo, curbConcreteMat), true, true);
          p.position.set(px, 0.52, pz);
          fg.add(p);
        }
      }
      for (let i = 1; i <= 3; i++) {
        const pz = z0 + (i / 4) * d;
        for (const px of [x0, x1]) {
          const p = setShadow(new THREE.Mesh(postBoxGeo, curbConcreteMat), true, true);
          p.position.set(px, 0.52, pz);
          fg.add(p);
        }
      }
    };

    // Enclosure #1 (Z = 294..310) & Enclosure #2 (Z = 276..290)
    addBoxFence(-18.5, -6.5, 294.0, 310.0);
    addLeafyTree(fg, -14.5, 305.5, 2.9, 0.18, 0.4);
    addLeafyTree(fg, -10.5, 298.5, 3.0, 0.19, 2.1);

    addBoxFence(-18.5, -6.5, 276.0, 290.0);
    addLeafyTree(fg, -14.5, 285.5, 2.8, 0.18, 1.3);
    addLeafyTree(fg, -10.5, 280.0, 2.9, 0.18, 3.5);

    // Small roadside post North of Rice Field & Fenced Tree Lawns flanking Classroom T-Driveway (Z=226.5..231.5)
    const rfPost = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 1.35, 0.42)), gateStoneMat), true, true);
    rfPost.position.set(-8.8, 0.68, 244.2);
    fg.add(rfPost);
    addBoxFence(-18.5, -6.5, 234.0, 242.0);
    addLeafyTree(fg, -14.5, 238.0, 2.7, 0.17, 0.7);
    addLeafyTree(fg, -9.5, 238.0, 2.8, 0.18, 2.6);

    addBoxFence(-18.5, -6.5, 216.0, 224.0);
    addLeafyTree(fg, -14.5, 220.0, 2.7, 0.17, 1.9);
    addLeafyTree(fg, -9.5, 220.0, 2.8, 0.18, 4.1);

    // Page 3 West Courtyard (between CCIT & Blue Bldg at Z = 110.5): Trees + Wooden Table
    addLeafyTree(fg, -10.8, 113.5, 2.8, 0.18, 0.3);
    addLeafyTree(fg, -10.4, 107.2, 2.9, 0.18, 2.0);
    const tblTop = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 0.08, 1.1)), benchWoodMat), true, true);
    tblTop.position.set(-10.2, 0.74, 110.5);
    fg.add(tblTop);
    for (const dx of [-0.62, 0.62]) {
      for (const dz of [-0.4, 0.4]) {
        const leg = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.72, 0.08)), darkSteelMat));
        leg.position.set(-10.2 + dx, 0.36, 110.5 + dz);
        fg.add(leg);
      }
    }

    // Page 3 West Courtyard (between Blue Bldg & Function Hall at Z = 80.5): Trees + Long Chair Bench
    addLeafyTree(fg, -10.8, 83.2, 2.8, 0.18, 1.1);
    addLeafyTree(fg, -10.4, 77.5, 2.7, 0.17, 3.6);
    addLongBenchTo(fg, -10.2, 80.5, Math.PI * 0.5);

    // Page 3 East Long Chair Bench beside Yellow Bldg (Z = 123.0)
    addLongBenchTo(fg, 9.2, 123.0, -Math.PI * 0.5);
  }

  // Page 4 Plaza 6 Pedestal Stands, West Circular Pond (-16, 11), Forecourt Trees & Wavy CIT Garden Path
  {
    const p4 = new THREE.Group();
    p4.name = 'Page4_Plaza_Stands_And_Garden';
    exportGroup.add(p4);

    // 6 Square Pedestal Stands directly South of 2F Campus Plaza (x = -10..+10, z = 11.5)
    const standGeo = trackGeo(new THREE.BoxGeometry(0.85, 1.1, 0.85));
    const standCapGeo = trackGeo(new THREE.BoxGeometry(1.0, 0.14, 1.0));
    for (const sx of [-10, -6, -2, 2, 6, 10]) {
      const base = setShadow(new THREE.Mesh(standGeo, curbConcreteMat), true, true);
      base.position.set(sx, 0.55, 11.5);
      p4.add(base);
      const cap = setShadow(new THREE.Mesh(standCapGeo, gateGreenMat), true, true);
      cap.position.set(sx, 1.16, 11.5);
      p4.add(cap);
    }

    // Forecourt Trees (2 West flanking Circular Pond, 3 East)
    addLeafyTree(p4, -14.5, 16.0, 3.1, 0.19, 0.2);
    addLeafyTree(p4, -19.5, 7.5, 2.9, 0.18, 1.8);
    addLeafyTree(p4, 15.0, 15.5, 3.0, 0.19, 4.1);
    addLeafyTree(p4, 19.5, 11.0, 3.1, 0.19, 2.7);
    addLeafyTree(p4, 14.5, 7.2, 2.9, 0.18, 0.9);

    const pondRim = setShadow(new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.1, 0.26, 8, 24)), curbConcreteMat), false, true);
    pondRim.rotation.x = Math.PI * 0.5;
    pondRim.position.set(-16.0, 0.14, 11.0);
    p4.add(pondRim);
    const pondWater = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(2.0, 24)), waterMat);
    pondWater.rotation.x = -Math.PI * 0.5;
    pondWater.position.set(-16.0, 0.12, 11.0);
    p4.add(pondWater);

    // Two Wavy Curved Stone Garden Paths North-East of CIT Building toward Com Lab (matching Fourth Page)
    for (const zOff of [0, -4.2]) {
      const wavyPts: readonly [number, number][] = [
        [34.5, -24.5 + zOff],
        [37.5, -27.0 + zOff],
        [40.5, -30.5 + zOff],
        [43.8, -33.2 + zOff],
        [46.8, -36.8 + zOff],
      ];
      const wavyMesh = setShadow(
        new THREE.Mesh(trackGeo(buildPolylineRibbonGeometry(wavyPts, 0.72, 0.04)), sidewalkMat),
        false,
        true
      );
      p4.add(wavyMesh);
    }
  }

  // --- 6. PAGE 4 ATHLETIC FIELD (Between B-Court Z=-53 and Gymnasium Z=-97) ---
  {
    const fieldGrassMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x264c23, map: grassTex, roughness: 0.94 })
    );
    const fieldPad = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(32.0, 0.05, 17.5)), fieldGrassMat), false, true);
    fieldPad.name = 'Campus_Athletic_Field';
    fieldPad.position.set(r.groundCenterX, 0.018, r.groundCenterZ);
    exportGroup.add(fieldPad);

    const trackOuterGeo = trackGeo(new THREE.RingGeometry(9.6, 11.4, 40));
    trackOuterGeo.rotateX(-Math.PI * 0.5);
    const trackOval = setShadow(new THREE.Mesh(trackOuterGeo, trackClayMat), false, true);
    trackOval.position.set(r.groundCenterX, 0.025, r.groundCenterZ);
    trackOval.scale.set(1.52, 1.0, 0.72);
    exportGroup.add(trackOval);

    const trackLineGeo = trackGeo(new THREE.RingGeometry(10.45, 10.58, 40));
    trackLineGeo.rotateX(-Math.PI * 0.5);
    const trackLine = new THREE.Mesh(trackLineGeo, stripePaintMat);
    trackLine.position.set(r.groundCenterX, 0.028, r.groundCenterZ);
    trackLine.scale.set(1.52, 1.0, 0.72);
    exportGroup.add(trackLine);
  }

  // --- 7. CREEPY LEANING WOODEN UTILITY POLES + TRANSFORMERS + SAGGING & SNAPPED WIRES ---
  interface PoleSpec {
    id: string;
    x: number;
    z: number;
    yaw: number;
    leanX: number;
    leanZ: number;
    hasTransformer?: boolean;
    hasLamp?: boolean;
  }

  const poleSpecs: PoleSpec[] = [
    // West Entrance Avenue line (0..6 spanning Page 1 Gate Z=318 -> Page 3 Z=49)
    { id: 'W0', x: -6.55, z: 316, yaw: Math.PI * 0.5, leanX: 0.04, leanZ: -0.02, hasTransformer: true, hasLamp: true },
    { id: 'W1', x: -6.55, z: 274, yaw: Math.PI * 0.5, leanX: -0.035, leanZ: 0.02, hasLamp: true },
    { id: 'W2', x: -6.55, z: 218, yaw: Math.PI * 0.5, leanX: 0.04, leanZ: 0.025, hasLamp: true },
    { id: 'W3', x: -6.55, z: 162, yaw: Math.PI * 0.5, leanX: -0.03, leanZ: -0.025, hasTransformer: true, hasLamp: true },
    { id: 'W4', x: -6.55, z: 118, yaw: Math.PI * 0.5, leanX: 0.04, leanZ: 0.02, hasLamp: true },
    { id: 'W5', x: -6.55, z: 82, yaw: Math.PI * 0.5, leanX: -0.035, leanZ: -0.02, hasLamp: true },
    { id: 'W6', x: -6.55, z: 49, yaw: Math.PI * 0.5, leanX: 0.04, leanZ: -0.03, hasLamp: true },

    // East Entrance Avenue line (7..13)
    { id: 'E0', x: 6.55, z: 316, yaw: -Math.PI * 0.5, leanX: -0.035, leanZ: 0.02, hasLamp: true },
    { id: 'E1', x: 6.55, z: 274, yaw: -Math.PI * 0.5, leanX: 0.04, leanZ: -0.02, hasTransformer: true, hasLamp: true },
    { id: 'E2', x: 6.55, z: 218, yaw: -Math.PI * 0.5, leanX: -0.04, leanZ: 0.025, hasLamp: true },
    { id: 'E3', x: 6.55, z: 162, yaw: -Math.PI * 0.5, leanX: 0.035, leanZ: 0.025, hasLamp: true },
    { id: 'E4', x: 6.55, z: 118, yaw: -Math.PI * 0.5, leanX: -0.04, leanZ: -0.02, hasTransformer: true, hasLamp: true },
    { id: 'E5', x: 6.55, z: 82, yaw: -Math.PI * 0.5, leanX: 0.035, leanZ: 0.02, hasLamp: true },
    { id: 'E6', x: 6.55, z: 49, yaw: -Math.PI * 0.5, leanX: -0.03, leanZ: -0.02, hasLamp: true },

    // Inner Cross Road (14..17)
    { id: 'C0', x: -46, z: -14.2, yaw: Math.PI, leanX: 0.04, leanZ: 0.02, hasTransformer: true, hasLamp: true },
    { id: 'C1', x: -16, z: -14.2, yaw: Math.PI, leanX: -0.035, leanZ: -0.02, hasLamp: true },
    { id: 'C2', x: 14, z: -14.2, yaw: Math.PI, leanX: 0.035, leanZ: 0.025, hasLamp: true },
    { id: 'C3', x: 46, z: -14.2, yaw: Math.PI, leanX: -0.04, leanZ: -0.02, hasTransformer: true, hasLamp: true },

    // Outer West, North & East Loop alleys (18..25)
    { id: 'WL0', x: -60.5, z: -38, yaw: Math.PI * 0.5, leanX: 0.045, leanZ: 0.02, hasLamp: true },
    { id: 'WL1', x: -60.5, z: -55, yaw: Math.PI * 0.5, leanX: -0.04, leanZ: -0.03, hasTransformer: true, hasLamp: true },
    { id: 'WL2', x: -60.5, z: -86, yaw: Math.PI * 0.5, leanX: 0.035, leanZ: 0.03, hasLamp: true },
    { id: 'NL0', x: -24.0, z: -118.4, yaw: 0, leanX: -0.03, leanZ: 0.03, hasLamp: true },
    { id: 'NL1', x: 18.0, z: -118.4, yaw: 0, leanX: 0.04, leanZ: -0.025, hasTransformer: true, hasLamp: true },
    { id: 'EL0', x: 60.5, z: -72, yaw: -Math.PI * 0.5, leanX: -0.035, leanZ: 0.02, hasLamp: true },
    { id: 'EL1', x: 60.5, z: -36, yaw: -Math.PI * 0.5, leanX: 0.045, leanZ: -0.03, hasTransformer: true, hasLamp: true },
    { id: 'EL2', x: 60.5, z: -4, yaw: -Math.PI * 0.5, leanX: -0.04, leanZ: 0.02, hasLamp: true },
  ];

  const poleH = 8.4;
  const poleShaftGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.165, poleH, 8));
  const poleMoundGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.42, 0.24, 8));
  const crossArmGeo = trackGeo(new THREE.BoxGeometry(2.05, 0.12, 0.12));
  const braceGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.78, 0.045));
  const stepPegGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 5));
  const insBaseGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.055, 0.15, 6));
  const xformerGeo = trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.72, 10));
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 6.2, 0),
    new THREE.Vector3(0, 6.55, 0.65),
    new THREE.Vector3(0, 6.42, 1.55),
  ]);
  const lampArmGeo = trackGeo(new THREE.TubeGeometry(armCurve, 8, 0.038, 6, false));
  const hoodGeo = trackGeo(new THREE.ConeGeometry(0.28, 0.16, 8, 1, true));
  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 6));
  const lampConeGeo = trackGeo(new THREE.ConeGeometry(0.95, 3.6, 12, 1, true));

  const poleInsulatorAnchors: THREE.Vector3[][] = [];
  const sparkFlashes: THREE.Mesh[] = [];
  const lampCones: THREE.Mesh[] = [];

  for (const spec of poleSpecs) {
    const pg = new THREE.Group();
    pg.name = `UtilityPole_${spec.id}`;
    pg.position.set(spec.x, 0.02, spec.z);
    pg.rotation.set(spec.leanZ, spec.yaw, spec.leanX);
    exportGroup.add(pg);

    const mound = setShadow(new THREE.Mesh(poleMoundGeo, gravelPathMat), false, true);
    mound.position.y = 0.12;
    pg.add(mound);

    const shaft = setShadow(new THREE.Mesh(poleShaftGeo, creosotePoleMat));
    shaft.position.y = poleH * 0.5;
    pg.add(shaft);

    for (let s = 0; s < 7; s++) {
      const side = s % 2 === 0 ? 1 : -1;
      const peg = new THREE.Mesh(stepPegGeo, rustedIronMat);
      peg.rotation.z = Math.PI * 0.5;
      peg.position.set(side * 0.17, 2.2 + s * 0.68, 0);
      pg.add(peg);
    }

    const armY = poleH - 0.58;
    const arm = setShadow(new THREE.Mesh(crossArmGeo, creosotePoleMat));
    arm.position.set(0, armY, 0.08);
    pg.add(arm);

    const lowerArm = setShadow(new THREE.Mesh(crossArmGeo, creosotePoleMat));
    lowerArm.scale.set(0.75, 0.85, 0.85);
    lowerArm.position.set(0, armY - 0.85, -0.06);
    pg.add(lowerArm);

    for (const bx of [-0.42, 0.42]) {
      const brace = new THREE.Mesh(braceGeo, rustedIronMat);
      brace.position.set(bx, armY - 0.28, 0.08);
      brace.rotation.z = bx < 0 ? -0.78 : 0.78;
      pg.add(brace);
    }

    pg.updateMatrixWorld(true);
    const anchors: THREE.Vector3[] = [];
    for (const ix of [-0.84, 0, 0.84]) {
      const ins = new THREE.Mesh(insBaseGeo, ceramicInsulatorMat);
      ins.position.set(ix, armY + 0.13, 0.08);
      pg.add(ins);
      anchors.push(new THREE.Vector3(ix, armY + 0.2, 0.08).applyMatrix4(pg.matrixWorld));
    }
    poleInsulatorAnchors.push(anchors);

    if (spec.hasTransformer) {
      const drum = setShadow(new THREE.Mesh(xformerGeo, rustedIronMat));
      drum.position.set(-0.36, armY - 1.35, -0.02);
      pg.add(drum);
      const spark = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 6, 6)), sparkMat);
      spark.position.set(-0.36, armY - 0.88, -0.02);
      pg.add(spark);
      sparkFlashes.push(spark);
    }

    if (spec.hasLamp) {
      pg.add(setShadow(new THREE.Mesh(lampArmGeo, rustedIronMat)));
      const hood = setShadow(new THREE.Mesh(hoodGeo, darkSteelMat));
      hood.position.set(0, 6.38, 1.55);
      pg.add(hood);
      const bulb = new THREE.Mesh(bulbGeo, lampBulbMat);
      bulb.position.set(0, 6.31, 1.55);
      pg.add(bulb);
      const cone = new THREE.Mesh(lampConeGeo, lampConeMat);
      cone.position.set(0, 4.45, 1.55);
      pg.add(cone);
      lampCones.push(cone);
    }
  }

  // Sagging 3-wire overhead cables connecting poles
  const addSagWire = (a: THREE.Vector3, b: THREE.Vector3, sag: number, rad = 0.022) => {
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const tube = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 8, rad, 4, false)), powerCableMat);
    exportGroup.add(tube);
  };

  const wireLinks: [number, number, number][] = [
    // West Avenue run (0..6)
    [0, 1, 1.2], [1, 2, 1.25], [2, 3, 1.2], [3, 4, 1.2], [4, 5, 1.2], [5, 6, 1.2],
    // East Avenue run (7..13)
    [7, 8, 1.2], [8, 9, 1.25], [9, 10, 1.2], [10, 11, 1.2], [11, 12, 1.2], [12, 13, 1.2],
    // Overhead road crossovers across Entrance Avenue!
    [0, 7, 0.85], [1, 8, 0.9], [2, 9, 0.88], [3, 10, 0.9], [4, 11, 0.92], [5, 12, 0.9], [6, 13, 0.92],
    // Inner Cross Road (14..17)
    [14, 15, 1.1], [15, 16, 1.4], [16, 17, 1.1],
    // Outer Loop perimeter (18..25)
    [18, 19, 1.25], [19, 20, 1.25], [20, 21, 1.5], [21, 22, 1.3], [22, 23, 1.5], [23, 24, 1.2], [24, 25, 1.25],
  ];

  for (const [idxA, idxB, sag] of wireLinks) {
    for (let w = 0; w < 3; w++) {
      addSagWire(poleInsulatorAnchors[idxA][w], poleInsulatorAnchors[idxB][w], sag + w * 0.12);
    }
  }

  // Snapped swaying live cables dangling ominously over road & woods
  const danglePivots: THREE.Group[] = [];
  for (const [poleIdx, insIdx, swayScale] of [
    [8, 2, 1.0],
    [3, 0, -0.9],
    [19, 1, 0.85],
    [24, 2, -0.8],
  ] as const) {
    const pivot = new THREE.Group();
    pivot.position.copy(poleInsulatorAnchors[poleIdx][insIdx]);
    exportGroup.add(pivot);
    const snapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.32 * swayScale, -2.0, 0.25),
      new THREE.Vector3(0.18 * swayScale, -4.3, -0.18),
      new THREE.Vector3(0.45 * swayScale, -6.2, 0.3),
    ]);
    const snapMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(snapCurve, 10, 0.02, 4, false)),
      powerCableMat
    );
    pivot.add(snapMesh);
    danglePivots.push(pivot);
  }

  // Snapped & toppled electricity poles (tumbang poste ng kuryente) along roads & dark woods
  interface FallenPoleSpec {
    id: string;
    x: number;
    z: number;
    fallYaw: number;
    leanPitch?: number;
    hasTransformer?: boolean;
    hasBrokenLamp?: boolean;
  }

  const fallenPoleSpecs: FallenPoleSpec[] = [
    { id: 'FP_GATE_W', x: -6.45, z: 291.8, fallYaw: 2.38, leanPitch: 1.5, hasTransformer: true, hasBrokenLamp: true },
    { id: 'FP_AVE_E1', x: 6.45, z: 238.0, fallYaw: -2.42, leanPitch: 1.49, hasBrokenLamp: true },
    { id: 'FP_AVE_W2', x: -6.45, z: 140.0, fallYaw: 2.45, leanPitch: 1.5, hasTransformer: true, hasBrokenLamp: true },
    { id: 'FP_AVE_E2', x: 6.45, z: 60.0, fallYaw: -2.35, leanPitch: 1.51, hasBrokenLamp: true },
    { id: 'FP_CROSS_W', x: -34.0, z: -14.2, fallYaw: 1.92, leanPitch: 1.48, hasTransformer: true },
    { id: 'FP_CROSS_E', x: 34.0, z: -14.2, fallYaw: -1.86, leanPitch: 1.5, hasBrokenLamp: true },
    { id: 'FP_LOOP_W', x: -60.5, z: -72.0, fallYaw: 1.12, leanPitch: 1.49, hasTransformer: true },
    { id: 'FP_LOOP_E', x: 60.5, z: -56.0, fallYaw: -1.24, leanPitch: 1.5, hasBrokenLamp: true },
  ];

  const splinterWoodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7a5c40, roughness: 0.94, metalness: 0.02 })
  );
  const scorchOilMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x050608, transparent: true, opacity: 0.58, depthWrite: false })
  );
  const stumpGeo = trackGeo(new THREE.CylinderGeometry(0.145, 0.168, 1.15, 8));
  const splinterSpikeGeo = trackGeo(new THREE.ConeGeometry(0.036, 0.34, 4));
  const fallenShaftGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.148, 6.85, 8));
  const scorchDiscGeo = trackGeo(new THREE.CircleGeometry(1.15, 16));

  for (let fpIdx = 0; fpIdx < fallenPoleSpecs.length; fpIdx++) {
    const fp = fallenPoleSpecs[fpIdx];
    const fg = new THREE.Group();
    fg.name = `FallenUtilityPole_${fp.id}`;
    fg.position.set(fp.x, 0.02, fp.z);
    fg.rotation.y = fp.fallYaw;
    exportGroup.add(fg);

    // Base gravel mound + snapped jagged wooden stump
    const baseMound = setShadow(new THREE.Mesh(poleMoundGeo, gravelPathMat), false, true);
    baseMound.position.y = 0.12;
    fg.add(baseMound);

    const stumpPivot = new THREE.Group();
    stumpPivot.rotation.set(0.08, 0, -0.06);
    fg.add(stumpPivot);

    const stump = setShadow(new THREE.Mesh(stumpGeo, creosotePoleMat));
    stump.position.y = 0.57;
    stumpPivot.add(stump);

    for (let sp = 0; sp < 5; sp++) {
      const ang = (sp / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(splinterSpikeGeo, splinterWoodMat);
      spike.position.set(Math.cos(ang) * 0.075, 1.18 + (sp % 2) * 0.06, Math.sin(ang) * 0.075);
      spike.rotation.set(Math.sin(ang) * 0.28, ang, -Math.cos(ang) * 0.28);
      stumpPivot.add(spike);
    }

    // Toppled upper pole shaft resting diagonally onto shoulder / road edge
    const fallPivot = new THREE.Group();
    fallPivot.position.set(0, 0.22, 0.58);
    fallPivot.rotation.set(fp.leanPitch ?? 1.5, 0.04 * (fpIdx % 2 === 0 ? 1 : -1), 0.14 * (fpIdx % 2 === 0 ? 1 : -1));
    fg.add(fallPivot);

    const shaft = setShadow(new THREE.Mesh(fallenShaftGeo, creosotePoleMat));
    shaft.position.y = 3.42;
    fallPivot.add(shaft);

    // Climbing pegs along fallen shaft
    for (let s = 0; s < 5; s++) {
      const side = s % 2 === 0 ? 1 : -1;
      const peg = new THREE.Mesh(stepPegGeo, rustedIronMat);
      peg.rotation.z = Math.PI * 0.5;
      peg.position.set(side * 0.15, 1.4 + s * 0.9, 0);
      fallPivot.add(peg);
    }

    // Twisted crossarms + braces + porcelain insulators near crashed tip
    const topArmY = 6.22;
    const arm = setShadow(new THREE.Mesh(crossArmGeo, creosotePoleMat));
    arm.position.set(0, topArmY, 0.08);
    arm.rotation.z = 0.18;
    fallPivot.add(arm);

    const lowerArm = setShadow(new THREE.Mesh(crossArmGeo, creosotePoleMat));
    lowerArm.scale.set(0.75, 0.85, 0.85);
    lowerArm.position.set(0, topArmY - 0.82, -0.06);
    lowerArm.rotation.z = -0.14;
    fallPivot.add(lowerArm);

    for (const bx of [-0.42, 0.42]) {
      const brace = new THREE.Mesh(braceGeo, rustedIronMat);
      brace.position.set(bx, topArmY - 0.26, 0.08);
      brace.rotation.z = bx < 0 ? -0.72 : 0.72;
      fallPivot.add(brace);
    }

    for (const ix of [-0.84, 0, 0.84]) {
      const ins = new THREE.Mesh(insBaseGeo, ceramicInsulatorMat);
      ins.position.set(ix, topArmY + 0.12 + ix * 0.18, 0.08);
      fallPivot.add(ins);
    }

    if (fp.hasTransformer) {
      const drum = setShadow(new THREE.Mesh(xformerGeo, rustedIronMat));
      drum.position.set(-0.36, topArmY - 1.32, -0.02);
      drum.rotation.z = 0.22;
      fallPivot.add(drum);

      const oilPool = new THREE.Mesh(scorchDiscGeo, scorchOilMat);
      oilPool.rotation.x = -Math.PI * 0.5;
      oilPool.position.set(-0.35, 0.02, 5.2);
      fg.add(oilPool);
    }

    if (fp.hasBrokenLamp) {
      const lampArm = setShadow(new THREE.Mesh(lampArmGeo, rustedIronMat));
      lampArm.position.y = -0.5;
      fallPivot.add(lampArm);
      const hood = setShadow(new THREE.Mesh(hoodGeo, darkSteelMat));
      hood.position.set(0, 5.88, 1.55);
      fallPivot.add(hood);
      const bulb = new THREE.Mesh(bulbGeo, lampBulbMat);
      bulb.position.set(0, 5.81, 1.55);
      fallPivot.add(bulb);
    }

    // Trailing snapped live power cables coiling onto the ground + crackling electric sparks
    for (let w = 0; w < 2; w++) {
      const side = w === 0 ? -0.82 : 0.82;
      const groundCable = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side, 0.34, 6.75),
        new THREE.Vector3(side * 1.35, 0.07, 7.6),
        new THREE.Vector3(side * 0.55, 0.05, 8.65),
        new THREE.Vector3(side * 1.25, 0.04, 9.55),
      ]);
      const cableMesh = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(groundCable, 10, 0.02, 4, false)),
        powerCableMat
      );
      fg.add(cableMesh);
    }

    const groundSpark = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 6, 6)), sparkMat);
    groundSpark.position.set(0.65, 0.14, 7.65);
    fg.add(groundSpark);
    sparkFlashes.push(groundSpark);
  }

  // --- 8. HAUNTED GNARLED HORROR OAKS & LOOMING DARK PINES ---
  interface HorrorOakSpec {
    x: number;
    z: number;
    h: number;
    r: number;
    leanX: number;
    leanZ: number;
    yaw: number;
    bare: boolean;
  }
  interface HorrorPineSpec {
    x: number;
    z: number;
    h: number;
    r: number;
    leanX: number;
    leanZ: number;
    yaw: number;
  }

  const oakSpecs: HorrorOakSpec[] = [
    // Page 1: Flanking Main Gate (Z=324), DEBESMSCAT Park (-46, 296), Rice Field & Entrance Ave
    { x: -11.5, z: 332, h: 7.8, r: 0.3, leanX: 0.08, leanZ: 0.04, yaw: 0.5, bare: true },
    { x: 11.5, z: 332, h: 7.6, r: 0.29, leanX: -0.09, leanZ: 0.04, yaw: 2.2, bare: false },
    { x: 19.5, z: 314, h: 7.9, r: 0.31, leanX: -0.08, leanZ: -0.04, yaw: 1.4, bare: true },
    { x: 13.5, z: 294, h: 7.6, r: 0.29, leanX: -0.09, leanZ: 0.04, yaw: 3.1, bare: false },
    { x: -42.0, z: 304, h: 7.7, r: 0.3, leanX: 0.08, leanZ: 0.03, yaw: 2.7, bare: false },
    { x: -62.5, z: 294, h: 8.4, r: 0.33, leanX: 0.07, leanZ: -0.04, yaw: 4.5, bare: true },
    { x: -52.0, z: 279, h: 8.2, r: 0.32, leanX: -0.06, leanZ: 0.04, yaw: 1.8, bare: false },
    { x: 13.5, z: 268, h: 7.8, r: 0.3, leanX: -0.08, leanZ: 0.03, yaw: 0.7, bare: true },
    { x: 14.0, z: 238, h: 7.5, r: 0.29, leanX: -0.07, leanZ: -0.04, yaw: 3.8, bare: false },
    { x: -41.5, z: 230, h: 8.3, r: 0.33, leanX: 0.07, leanZ: 0.04, yaw: 2.1, bare: true },
    { x: 12.5, z: 212, h: 7.6, r: 0.3, leanX: -0.09, leanZ: 0.04, yaw: 5.0, bare: false },
    { x: -27.0, z: 212, h: 7.9, r: 0.31, leanX: 0.08, leanZ: -0.03, yaw: 1.1, bare: true },
    // Page 2: North of River (Z=186..202) & East Woods / Sidewalk Alleys
    { x: -9.5, z: 180, h: 7.4, r: 0.28, leanX: 0.1, leanZ: 0.05, yaw: 0.4, bare: true },
    { x: 9.5, z: 180, h: 7.3, r: 0.28, leanX: -0.1, leanZ: 0.04, yaw: 2.1, bare: false },
    { x: 12.5, z: 142, h: 7.2, r: 0.27, leanX: -0.09, leanZ: 0.04, yaw: 3.4, bare: false },
    { x: -12.0, z: 137, h: 7.3, r: 0.28, leanX: 0.08, leanZ: 0.03, yaw: 4.8, bare: true },
    // Page 3: Trees drawn in Courtyard between CCIT / Blue Bldg / Function Hall & East side!
    { x: -14.2, z: 112.5, h: 7.4, r: 0.28, leanX: 0.07, leanZ: -0.03, yaw: 0.9, bare: false },
    { x: -14.4, z: 108.5, h: 7.0, r: 0.26, leanX: 0.09, leanZ: 0.04, yaw: 2.5, bare: true },
    { x: -14.2, z: 82.8, h: 7.2, r: 0.27, leanX: 0.08, leanZ: -0.04, yaw: 1.6, bare: false },
    { x: 12.8, z: 125.0, h: 7.1, r: 0.27, leanX: -0.08, leanZ: 0.04, yaw: 3.2, bare: false },
    { x: -10.5, z: 51, h: 7.4, r: 0.28, leanX: 0.08, leanZ: 0.04, yaw: 1.1, bare: true },
    { x: 10.5, z: 51, h: 7.2, r: 0.28, leanX: -0.08, leanZ: -0.04, yaw: 3.7, bare: true },
    // Flanking 2F Campus Plaza & Roundabout (including Page 4 Plaza Stands grove)
    { x: -16.5, z: 15.5, h: 7.6, r: 0.3, leanX: 0.06, leanZ: 0.04, yaw: 1.2, bare: false },
    { x: 14.5, z: 16.5, h: 7.5, r: 0.29, leanX: -0.07, leanZ: 0.03, yaw: 2.8, bare: false },
    { x: -34, z: -2, h: 8.2, r: 0.34, leanX: -0.06, leanZ: 0.04, yaw: 2.7, bare: false },
    { x: -24, z: 3, h: 7.4, r: 0.29, leanX: 0.08, leanZ: -0.04, yaw: 0.6, bare: true },
    { x: 25, z: -3, h: 8.1, r: 0.32, leanX: -0.07, leanZ: 0.05, yaw: 3.9, bare: false },
    { x: 32, z: 5, h: 7.6, r: 0.3, leanX: 0.06, leanZ: -0.05, yaw: 1.9, bare: true },
    { x: 40, z: -2, h: 8.4, r: 0.33, leanX: -0.08, leanZ: 0.04, yaw: 5.1, bare: false },
    // Dense West Horror Woods (clear of River Z=186..202 & Park)
    { x: -31, z: 48, h: 8.4, r: 0.34, leanX: 0.08, leanZ: 0.04, yaw: 0.5, bare: true },
    { x: -38, z: 68, h: 8.8, r: 0.36, leanX: -0.07, leanZ: -0.05, yaw: 2.4, bare: false },
    { x: -31, z: 90, h: 7.9, r: 0.32, leanX: 0.09, leanZ: 0.05, yaw: 4.1, bare: true },
    { x: -40, z: 112, h: 8.6, r: 0.35, leanX: -0.06, leanZ: 0.06, yaw: 1.3, bare: false },
    { x: -32, z: 134, h: 8.2, r: 0.33, leanX: 0.07, leanZ: -0.04, yaw: 3.8, bare: true },
    { x: -38, z: 156, h: 8.5, r: 0.34, leanX: -0.08, leanZ: 0.05, yaw: 5.4, bare: false },
    { x: -31, z: 176, h: 7.8, r: 0.31, leanX: 0.06, leanZ: 0.03, yaw: 2.9, bare: true },
    { x: -52, z: 58, h: 9.0, r: 0.36, leanX: -0.05, leanZ: 0.05, yaw: 1.0, bare: false },
    { x: -54, z: 98, h: 8.7, r: 0.35, leanX: 0.07, leanZ: -0.04, yaw: 4.4, bare: true },
    { x: -50, z: 142, h: 9.1, r: 0.37, leanX: -0.06, leanZ: 0.04, yaw: 0.2, bare: false },
    // Dense East Horror Woods (surrounding 3F House at (52, 91) & East Woods Trail at Z=91)
    { x: 30, z: 50, h: 8.3, r: 0.33, leanX: -0.08, leanZ: 0.04, yaw: 1.7, bare: true },
    { x: 36, z: 72, h: 8.7, r: 0.35, leanX: 0.07, leanZ: -0.05, yaw: 3.2, bare: false },
    { x: 64, z: 80, h: 8.9, r: 0.36, leanX: -0.06, leanZ: 0.05, yaw: 5.0, bare: true },
    { x: 64, z: 105, h: 8.8, r: 0.35, leanX: 0.08, leanZ: 0.04, yaw: 2.1, bare: false },
    { x: 30, z: 140, h: 8.2, r: 0.32, leanX: -0.07, leanZ: -0.04, yaw: 4.6, bare: true },
    { x: 38, z: 162, h: 8.5, r: 0.34, leanX: 0.06, leanZ: 0.05, yaw: 0.8, bare: false },
    { x: 32, z: 178, h: 7.9, r: 0.31, leanX: -0.08, leanZ: 0.03, yaw: 3.5, bare: true },
    { x: 54, z: 60, h: 9.1, r: 0.36, leanX: 0.05, leanZ: -0.05, yaw: 1.4, bare: false },
    { x: 54, z: 164, h: 9.0, r: 0.36, leanX: -0.06, leanZ: 0.04, yaw: 5.7, bare: true },
    // Inner Quad & Outer Loop Horror Oaks (placed strictly inside gaps)
    { x: -25, z: -60, h: 7.6, r: 0.29, leanX: 0.08, leanZ: 0.03, yaw: 1.8, bare: true },
    { x: 25, z: -60, h: 7.6, r: 0.29, leanX: -0.08, leanZ: -0.03, yaw: 3.1, bare: true },
    { x: -78, z: -44, h: 8.4, r: 0.33, leanX: 0.08, leanZ: 0.03, yaw: 0.7, bare: true },
    { x: 82, z: -72, h: 8.5, r: 0.34, leanX: -0.07, leanZ: 0.04, yaw: 2.8, bare: true },
    { x: 84, z: -18, h: 8.4, r: 0.33, leanX: 0.06, leanZ: -0.05, yaw: 4.3, bare: false },
    { x: -28.0, z: -126, h: 8.1, r: 0.32, leanX: -0.05, leanZ: 0.05, yaw: 1.3, bare: true },
    { x: 28.5, z: -126, h: 8.2, r: 0.32, leanX: 0.06, leanZ: -0.04, yaw: 3.7, bare: false },
    // Extra Page 1-4 Perimeter & Woods Oaks (clear of River Z=186..202)
    { x: -28, z: 180, h: 8.2, r: 0.33, leanX: 0.07, leanZ: 0.04, yaw: 1.2, bare: true },
    { x: 28, z: 180, h: 8.4, r: 0.33, leanX: -0.07, leanZ: 0.04, yaw: 3.8, bare: false },
    { x: -28, z: 207, h: 8.8, r: 0.35, leanX: 0.06, leanZ: -0.04, yaw: 0.6, bare: false },
    { x: 28, z: 207, h: 8.6, r: 0.34, leanX: -0.06, leanZ: 0.05, yaw: 2.9, bare: true },
    { x: -64, z: 176, h: 9.0, r: 0.36, leanX: 0.05, leanZ: 0.04, yaw: 4.1, bare: false },
    { x: -68, z: 126, h: 9.2, r: 0.37, leanX: -0.07, leanZ: 0.03, yaw: 1.9, bare: true },
    { x: -68, z: 76, h: 8.9, r: 0.35, leanX: 0.06, leanZ: -0.04, yaw: 5.0, bare: false },
    { x: -66, z: 30, h: 8.7, r: 0.34, leanX: -0.05, leanZ: 0.05, yaw: 2.4, bare: true },
    { x: 66, z: 178, h: 9.1, r: 0.36, leanX: -0.06, leanZ: 0.04, yaw: 0.9, bare: false },
    { x: 68, z: 146, h: 9.0, r: 0.36, leanX: 0.07, leanZ: -0.03, yaw: 3.3, bare: true },
    { x: 68, z: 126, h: 8.8, r: 0.35, leanX: -0.06, leanZ: 0.05, yaw: 5.2, bare: false },
    { x: 66, z: 32, h: 8.9, r: 0.35, leanX: 0.05, leanZ: -0.04, yaw: 1.7, bare: true },
    { x: -42, z: -6, h: 7.7, r: 0.3, leanX: 0.06, leanZ: 0.04, yaw: 0.8, bare: true },
    { x: 42, z: -6, h: 7.9, r: 0.31, leanX: -0.07, leanZ: 0.03, yaw: 3.1, bare: false },
    { x: -34, z: 10, h: 7.6, r: 0.29, leanX: 0.08, leanZ: -0.04, yaw: 4.6, bare: true },
    { x: 34, z: 10, h: 7.8, r: 0.3, leanX: -0.08, leanZ: 0.04, yaw: 1.4, bare: false },
    { x: -24, z: -48, h: 7.8, r: 0.3, leanX: 0.07, leanZ: 0.04, yaw: 2.7, bare: false },
    { x: 24, z: -48, h: 7.9, r: 0.3, leanX: -0.06, leanZ: -0.04, yaw: 5.5, bare: true },
    { x: -25, z: -84, h: 8.0, r: 0.31, leanX: -0.06, leanZ: 0.05, yaw: 1.1, bare: true },
    { x: 25, z: -84, h: 8.1, r: 0.31, leanX: 0.07, leanZ: -0.03, yaw: 3.9, bare: false },
    { x: -86, z: -46, h: 8.8, r: 0.35, leanX: 0.06, leanZ: -0.04, yaw: 2.0, bare: true },
    { x: 88, z: -44, h: 8.9, r: 0.35, leanX: -0.06, leanZ: 0.04, yaw: 4.7, bare: false },
    { x: -56, z: -136, h: 9.1, r: 0.36, leanX: 0.05, leanZ: 0.04, yaw: 0.4, bare: true },
    { x: 56, z: -136, h: 9.0, r: 0.36, leanX: -0.06, leanZ: 0.03, yaw: 3.5, bare: false },
    { x: 0, z: -142, h: 9.3, r: 0.37, leanX: 0.04, leanZ: -0.05, yaw: 2.2, bare: true },
  ];

  const pineSpecs: HorrorPineSpec[] = [
    // Page 1 South Woods & Park Perimeter
    { x: -64, z: 312, h: 11.4, r: 0.3, leanX: 0.03, leanZ: 0.02, yaw: 0.8 },
    { x: -62, z: 278, h: 11.8, r: 0.31, leanX: -0.03, leanZ: 0.02, yaw: 2.1 },
    { x: -56, z: 244, h: 11.2, r: 0.29, leanX: 0.03, leanZ: -0.02, yaw: 3.4 },
    { x: -58, z: 214, h: 11.6, r: 0.3, leanX: -0.03, leanZ: 0.02, yaw: 4.9 },
    { x: 26, z: 302, h: 11.2, r: 0.29, leanX: -0.03, leanZ: 0.02, yaw: 1.3 },
    { x: 28, z: 266, h: 11.5, r: 0.3, leanX: 0.03, leanZ: -0.02, yaw: 2.9 },
    { x: 28, z: 226, h: 11.3, r: 0.29, leanX: -0.03, leanZ: 0.02, yaw: 4.4 },
    // Page 2-3 Woods
    { x: -42, z: 46, h: 10.6, r: 0.28, leanX: 0.03, leanZ: 0.02, yaw: 0.5 },
    { x: -46, z: 78, h: 11.4, r: 0.3, leanX: -0.04, leanZ: 0.02, yaw: 1.9 },
    { x: -44, z: 120, h: 11.0, r: 0.29, leanX: 0.03, leanZ: -0.03, yaw: 3.1 },
    { x: -46, z: 164, h: 10.8, r: 0.28, leanX: -0.03, leanZ: 0.03, yaw: 4.6 },
    { x: 42, z: 48, h: 10.8, r: 0.29, leanX: -0.03, leanZ: 0.02, yaw: 1.1 },
    { x: 44, z: 118, h: 11.6, r: 0.3, leanX: 0.04, leanZ: -0.02, yaw: 2.8 },
    { x: 48, z: 162, h: 11.2, r: 0.29, leanX: -0.04, leanZ: 0.02, yaw: 5.2 },
    // Page 4 Upper Perimeter
    { x: -64, z: -128, h: 11.8, r: 0.31, leanX: 0.03, leanZ: 0.03, yaw: 0.4 },
    { x: -48, z: -131, h: 11.4, r: 0.3, leanX: -0.03, leanZ: 0.02, yaw: 2.0 },
    { x: -32, z: -134, h: 12.0, r: 0.32, leanX: 0.02, leanZ: -0.03, yaw: 3.6 },
    { x: 26, z: -134, h: 11.8, r: 0.31, leanX: -0.03, leanZ: 0.02, yaw: 1.5 },
    { x: 48, z: -131, h: 11.5, r: 0.3, leanX: 0.03, leanZ: 0.03, yaw: 4.2 },
    { x: 64, z: -128, h: 11.9, r: 0.32, leanX: -0.04, leanZ: -0.02, yaw: 5.5 },
    { x: -80, z: -90, h: 11.2, r: 0.29, leanX: 0.04, leanZ: 0.02, yaw: 0.9 },
    { x: -80, z: 2, h: 10.9, r: 0.28, leanX: -0.03, leanZ: -0.03, yaw: 2.6 },
    { x: 80, z: -96, h: 11.4, r: 0.3, leanX: -0.04, leanZ: 0.02, yaw: 3.9 },
    { x: 82, z: 4, h: 10.8, r: 0.28, leanX: 0.03, leanZ: -0.02, yaw: 5.0 },
    { x: -48, z: -10, h: 9.8, r: 0.26, leanX: 0.02, leanZ: 0.02, yaw: 1.7 },
    { x: 48, z: -10, h: 9.8, r: 0.26, leanX: -0.02, leanZ: 0.02, yaw: 4.1 },
    // Extra Perimeter & Open-Lawn Pines
    { x: -22, z: 178, h: 11.4, r: 0.3, leanX: 0.03, leanZ: 0.02, yaw: 0.7 },
    { x: 22, z: 178, h: 11.6, r: 0.31, leanX: -0.03, leanZ: 0.02, yaw: 2.4 },
    { x: -38, z: 174, h: 11.9, r: 0.31, leanX: 0.02, leanZ: -0.02, yaw: 4.1 },
    { x: 38, z: 174, h: 11.8, r: 0.31, leanX: -0.02, leanZ: 0.03, yaw: 5.3 },
    { x: -62, z: 20, h: 11.2, r: 0.29, leanX: 0.03, leanZ: 0.02, yaw: 1.4 },
    { x: 62, z: 20, h: 11.3, r: 0.3, leanX: -0.03, leanZ: -0.02, yaw: 3.8 },
    { x: -72, z: 54, h: 12.1, r: 0.32, leanX: -0.03, leanZ: 0.02, yaw: 0.9 },
    { x: -72, z: 106, h: 12.0, r: 0.32, leanX: 0.04, leanZ: -0.02, yaw: 2.7 },
    { x: -72, z: 156, h: 11.8, r: 0.31, leanX: -0.02, leanZ: 0.03, yaw: 4.9 },
    { x: 72, z: 54, h: 12.2, r: 0.32, leanX: 0.03, leanZ: 0.02, yaw: 1.6 },
    { x: 72, z: 112, h: 12.0, r: 0.31, leanX: -0.03, leanZ: -0.02, yaw: 3.4 },
    { x: 72, z: 162, h: 11.9, r: 0.31, leanX: 0.03, leanZ: 0.02, yaw: 5.1 },
    { x: -88, z: -18, h: 11.7, r: 0.31, leanX: -0.03, leanZ: 0.02, yaw: 2.2 },
    { x: -88, z: -72, h: 12.1, r: 0.32, leanX: 0.03, leanZ: -0.02, yaw: 4.5 },
    { x: 90, z: -16, h: 11.8, r: 0.31, leanX: -0.03, leanZ: -0.02, yaw: 0.8 },
    { x: 90, z: -74, h: 12.0, r: 0.32, leanX: 0.03, leanZ: 0.02, yaw: 3.0 },
    { x: -38, z: -140, h: 12.4, r: 0.33, leanX: 0.02, leanZ: 0.02, yaw: 1.1 },
    { x: 38, z: -140, h: 12.3, r: 0.33, leanX: -0.02, leanZ: -0.02, yaw: 4.3 },
    { x: -12, z: -141, h: 12.2, r: 0.32, leanX: 0.02, leanZ: -0.02, yaw: 2.5 },
    { x: 14, z: -141, h: 12.1, r: 0.32, leanX: -0.02, leanZ: 0.02, yaw: 5.6 },
    { x: -38, z: -4, h: 10.2, r: 0.27, leanX: 0.02, leanZ: 0.02, yaw: 1.8 },
    { x: 38, z: -4, h: 10.4, r: 0.27, leanX: -0.02, leanZ: 0.02, yaw: 3.7 },
    { x: -24, z: -72, h: 10.5, r: 0.28, leanX: 0.03, leanZ: -0.02, yaw: 0.3 },
    { x: 24, z: -72, h: 10.6, r: 0.28, leanX: -0.03, leanZ: 0.02, yaw: 4.8 },
  ];

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.36, 1.0, 1.0, 7));
  const rootGeo = trackGeo(new THREE.CylinderGeometry(0.24, 1.0, 1.0, 5));
  const branchGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.68, 1.0, 5));
  const leafSprayGeo = trackGeo(createCrossedLeafSprayGeometry());
  const mossGeo = trackGeo(new THREE.PlaneGeometry(0.28, 1.55));
  const pineTierGeo = trackGeo(new THREE.ConeGeometry(1.0, 1.0, 7, 1, false));

  const barkPalette = [0x2a211b, 0x1e1916, 0x332720, 0x181513];
  const deadLeafPalette = [0x172113, 0x222616, 0x322012, 0x121913, 0x3c2716];
  const pinePalette = [0x0b140e, 0x101a11, 0x131d13, 0x09100b];

  const oakCount = oakSpecs.length;
  const oakTrunkIM = new THREE.InstancedMesh(trunkGeo, barkMat, oakCount);
  const oakRootIM = new THREE.InstancedMesh(rootGeo, barkMat, oakCount * 3);
  const oakBranchIM = new THREE.InstancedMesh(branchGeo, barkMat, oakCount * 4);
  const oakTwigIM = new THREE.InstancedMesh(branchGeo, barkMat, oakCount * 8);
  const oakSprayIM = new THREE.InstancedMesh(leafSprayGeo, leafSprayMat, oakCount * 8);
  const oakMossIM = new THREE.InstancedMesh(mossGeo, mossTendrilMat, oakCount * 4);

  oakTrunkIM.castShadow = !isSoftwareGl;
  oakTrunkIM.receiveShadow = !isSoftwareGl;
  oakBranchIM.castShadow = !isSoftwareGl;
  oakSprayIM.castShadow = !isSoftwareGl;

  let rIdx = 0;
  let bIdx = 0;
  let twIdx = 0;
  let spIdx = 0;
  let msIdx = 0;
  const treePerches: THREE.Vector3[] = [];

  for (let i = 0; i < oakSpecs.length; i++) {
    const t = oakSpecs[i];
    _dummy.position.set(t.x, t.h * 0.44 - 0.04, t.z);
    _dummy.rotation.set(t.leanZ, t.yaw, t.leanX);
    _dummy.scale.set(t.r, t.h * 0.9, t.r);
    _dummy.updateMatrix();
    oakTrunkIM.setMatrixAt(i, _dummy.matrix);
    _color.setHex(barkPalette[i % barkPalette.length]);
    oakTrunkIM.setColorAt(i, _color);

    for (let k = 0; k < 3; k++) {
      const rAng = t.yaw + (k * Math.PI * 2) / 3 + rng() * 0.5;
      _dummy.position.set(
        t.x + Math.cos(rAng) * t.r * 0.9,
        0.36,
        t.z + Math.sin(rAng) * t.r * 0.9
      );
      _dummy.rotation.set(Math.sin(rAng) * 0.58, rAng, -Math.cos(rAng) * 0.58);
      _dummy.scale.set(t.r * 0.65, 1.05, t.r * 0.65);
      _dummy.updateMatrix();
      oakRootIM.setMatrixAt(rIdx, _dummy.matrix);
      oakRootIM.setColorAt(rIdx, _color);
      rIdx++;
    }

    for (let b = 0; b < 4; b++) {
      const bAng = t.yaw + (b * Math.PI * 2) / 4 + (rng() - 0.5) * 0.45;
      const bFrac = 0.52 + (b / 4) * 0.34;
      const bLen = t.h * (0.36 + rng() * 0.14);
      const bY = t.h * bFrac;
      const tilt = 0.68 + rng() * 0.36;
      const dirX = Math.cos(bAng);
      const dirZ = Math.sin(bAng);

      _dummy.position.set(t.x + dirX * (bLen * 0.42), bY + bLen * 0.22, t.z + dirZ * (bLen * 0.42));
      _dummy.rotation.set(0, -bAng, 0);
      _dummy.rotateZ(-tilt);
      _dummy.scale.set(t.r * 0.42, bLen, t.r * 0.42);
      _dummy.updateMatrix();
      oakBranchIM.setMatrixAt(bIdx, _dummy.matrix);
      oakBranchIM.setColorAt(bIdx, _color);
      bIdx++;

      _dummy.position.set(t.x + dirX * (bLen * 0.72), bY + bLen * 0.16, t.z + dirZ * (bLen * 0.72));
      _dummy.rotation.set(0, bAng, (rng() - 0.5) * 0.12);
      _dummy.scale.set(1.0, 0.8 + rng() * 0.75, 1.0);
      _dummy.updateMatrix();
      oakMossIM.setMatrixAt(msIdx++, _dummy.matrix);

      if (t.bare && b === 0 && treePerches.length < 18) {
        treePerches.push(
          new THREE.Vector3(t.x + dirX * (bLen * 0.75), bY + bLen * 0.44, t.z + dirZ * (bLen * 0.75))
        );
      }

      for (let tw = 0; tw < 2; tw++) {
        const twAng = bAng + (tw === 0 ? 0.58 : -0.6) + (rng() - 0.5) * 0.25;
        const twLen = bLen * (0.58 + rng() * 0.22);
        const startDist = bLen * (0.58 + tw * 0.2);
        const sx = t.x + dirX * startDist;
        const sz = t.z + dirZ * startDist;
        const sy = bY + bLen * 0.42;

        _dummy.position.set(
          sx + Math.cos(twAng) * twLen * 0.4,
          sy + twLen * 0.26,
          sz + Math.sin(twAng) * twLen * 0.4
        );
        _dummy.rotation.set(0, -twAng, 0);
        _dummy.rotateZ(-(0.45 + rng() * 0.48));
        _dummy.scale.set(t.r * 0.2, twLen, t.r * 0.2);
        _dummy.updateMatrix();
        oakTwigIM.setMatrixAt(twIdx, _dummy.matrix);
        oakTwigIM.setColorAt(twIdx, _color);
        twIdx++;

        const sc = t.bare ? (tw === 0 && b % 2 === 0 ? 0.45 : 0.001) : 1.05 + rng() * 0.65;
        _dummy.position.set(
          sx + Math.cos(twAng) * twLen * 0.8,
          sy + twLen * 0.44,
          sz + Math.sin(twAng) * twLen * 0.8
        );
        _dummy.rotation.set((rng() - 0.5) * 0.5, rng() * Math.PI * 2, (rng() - 0.5) * 0.5);
        _dummy.scale.set(sc * 1.15, sc, sc * 1.15);
        _dummy.updateMatrix();
        oakSprayIM.setMatrixAt(spIdx, _dummy.matrix);
        _color.setHex(deadLeafPalette[(spIdx + i) % deadLeafPalette.length]);
        oakSprayIM.setColorAt(spIdx, _color);
        _color.setHex(barkPalette[i % barkPalette.length]);
        spIdx++;
      }
    }
  }
  oakTrunkIM.computeBoundingSphere();
  oakRootIM.computeBoundingSphere();
  oakBranchIM.computeBoundingSphere();
  oakTwigIM.computeBoundingSphere();
  oakSprayIM.computeBoundingSphere();
  oakMossIM.computeBoundingSphere();
  exportGroup.add(oakTrunkIM, oakRootIM, oakBranchIM, oakTwigIM, oakSprayIM, oakMossIM);

  // Towering dark silhouette pines
  const pineTrunkIM = new THREE.InstancedMesh(trunkGeo, barkMat, pineSpecs.length);
  const pineTierIM = new THREE.InstancedMesh(pineTierGeo, pineCanopyMat, pineSpecs.length * 4);
  pineTrunkIM.castShadow = !isSoftwareGl;
  pineTierIM.castShadow = !isSoftwareGl;
  let ptIdx = 0;
  for (let i = 0; i < pineSpecs.length; i++) {
    const p = pineSpecs[i];
    _dummy.position.set(p.x, p.h * 0.45, p.z);
    _dummy.rotation.set(p.leanZ, p.yaw, p.leanX);
    _dummy.scale.set(p.r, p.h * 0.9, p.r);
    _dummy.updateMatrix();
    pineTrunkIM.setMatrixAt(i, _dummy.matrix);
    _color.setHex(barkPalette[(i + 1) % barkPalette.length]);
    pineTrunkIM.setColorAt(i, _color);

    for (let tier = 0; tier < 4; tier++) {
      const frac = tier / 3;
      const tierY = p.h * (0.34 + frac * 0.52);
      const tierRad = (2.1 - frac * 1.15) * (0.9 + rng() * 0.22);
      const tierH = p.h * (0.32 - frac * 0.08);
      _dummy.position.set(p.x + p.leanX * tier * 0.2, tierY, p.z + p.leanZ * tier * 0.2);
      _dummy.rotation.set(p.leanZ * 1.4, p.yaw + tier * 0.7, p.leanX * 1.4);
      _dummy.scale.set(tierRad, tierH, tierRad);
      _dummy.updateMatrix();
      pineTierIM.setMatrixAt(ptIdx, _dummy.matrix);
      _color.setHex(pinePalette[(ptIdx + i) % pinePalette.length]);
      pineTierIM.setColorAt(ptIdx, _color);
      ptIdx++;
    }
  }
  pineTrunkIM.computeBoundingSphere();
  pineTierIM.computeBoundingSphere();
  exportGroup.add(pineTrunkIM, pineTierIM);

  // --- 9. PERCHED SHADOW CROWS (ON GATE, UTILITY CROSSARMS & DEAD TREES) ---
  const crowSpots: THREE.Vector3[] = [
    new THREE.Vector3(-3.6, 6.42, r.gateZ),
    new THREE.Vector3(3.9, 6.42, r.gateZ),
    new THREE.Vector3(0.4, 6.42, r.gateZ),
    ...poleInsulatorAnchors
      .filter((_, idx) => idx % 3 === 0)
      .map((a) => new THREE.Vector3(a[1].x, a[1].y + 0.14, a[1].z)),
    ...treePerches,
  ];
  const crowGeo = trackGeo(new THREE.ConeGeometry(0.14, 0.42, 5));
  crowGeo.rotateX(Math.PI * 0.36);
  const crowIM = new THREE.InstancedMesh(crowGeo, crowMat, crowSpots.length);
  for (let i = 0; i < crowSpots.length; i++) {
    const cp = crowSpots[i];
    _dummy.position.copy(cp);
    _dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    _dummy.scale.setScalar(1.0 + rng() * 0.25);
    _dummy.updateMatrix();
    crowIM.setMatrixAt(i, _dummy.matrix);
  }
  crowIM.computeBoundingSphere();
  exportGroup.add(crowIM);

  // --- 10. SPOOKY CAMPUS PROPS (WARNING SIGNS, QUARANTINE BARRICADES, BARRELS, CEMETERY GRAVES) ---
  const addWarningPost = (x: number, z: number, yaw: number, danger = false) => {
    const wg = new THREE.Group();
    wg.position.set(x, 0, z);
    wg.rotation.set((rng() - 0.5) * 0.08, yaw, (rng() - 0.5) * 0.1);
    exportGroup.add(wg);
    const post = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 1.9, 0.1)), creosotePoleMat));
    post.position.y = 0.95;
    wg.add(post);
    const board = setShadow(
      new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.45, 0.72, 0.06)),
        danger ? dangerSignMat : warnSignMat
      )
    );
    board.position.set(0, 1.68, 0.06);
    wg.add(board);
  };

  addWarningPost(-7.2, 315.5, 0.35, false);
  addWarningPost(7.2, 315.5, -0.35, true);
  addWarningPost(-7.0, 218.0, Math.PI * 0.45, true);
  addWarningPost(39.5, 86.2, -0.42, true); // East Woods 3F House trail warning off paved road!
  addWarningPost(-21.0, -40.0, 0.4, false);
  addWarningPost(51.8, -58.0, -Math.PI * 0.5, true);

  // Quarantine hazard barricades flanking dark alleys & Woods trail (never blocking roadways/doors!)
  const addHazardBarricade = (x: number, z: number, yaw: number) => {
    const bg = new THREE.Group();
    bg.position.set(x, 0, z);
    bg.rotation.y = yaw;
    exportGroup.add(bg);
    for (const lx of [-0.75, 0.75]) {
      const leg = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.95, 0.08)), rustedIronMat));
      leg.position.set(lx, 0.45, 0);
      leg.rotation.x = 0.18;
      bg.add(leg);
    }
    const rail = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 0.24, 0.06)), dangerSignMat));
    rail.position.set(0, 0.78, 0.05);
    bg.add(rail);
    const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.08, 6, 6)), redBeaconMat);
    beacon.position.set(0.75, 0.96, 0.05);
    bg.add(beacon);
  };

  addHazardBarricade(9.2, 95.8, 0.28);
  addHazardBarricade(9.2, 86.2, -0.22);
  addHazardBarricade(-9.2, 220.0, Math.PI * 0.45);
  addHazardBarricade(51.8, -72.0, -0.35);
  addHazardBarricade(-51.8, -72.0, 0.3);

  // Rusted hazard barrels clustered off sidewalks & alleys
  const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.34, 0.95, 10));
  const barrelSpots: [number, number][] = [
    [-7.1, 314.2],
    [-7.5, 314.9],
    [7.2, 260.5],
    [-7.1, 140.4],
    [7.1, 134.5],
    [27.5, 96.4],
    [-21.2, -39.5],
    [49.0, -14.0],
    [51.2, -40.5],
  ];
  const barrelIM = new THREE.InstancedMesh(barrelGeo, rustedIronMat, barrelSpots.length);
  barrelIM.castShadow = !isSoftwareGl;
  for (let i = 0; i < barrelSpots.length; i++) {
    const [bx, bz] = barrelSpots[i];
    _dummy.position.set(bx, 0.47, bz);
    _dummy.rotation.set((rng() - 0.5) * 0.12, rng() * Math.PI, (rng() - 0.5) * 0.14);
    _dummy.scale.setScalar(0.92 + rng() * 0.22);
    _dummy.updateMatrix();
    barrelIM.setMatrixAt(i, _dummy.matrix);
  }
  barrelIM.computeBoundingSphere();
  exportGroup.add(barrelIM);

  // Haunted campus cemetery plot: crooked headstones + rusted grave crosses in East Woods south clearing (Z=97..101) & North Grounds
  const stoneGeo = trackGeo(new THREE.BoxGeometry(0.55, 1.15, 0.22));
  const stoneSpots: [number, number, number][] = [
    [30.5, 97.6, 0.14],
    [33.8, 97.9, -0.18],
    [37.2, 97.4, 0.08],
    [31.8, 100.4, -0.11],
    [35.6, 100.6, 0.16],
    [-28.0, 12.0, -0.12],
    [30.5, -102.0, 0.1],
    [31.0, -105.5, -0.15],
    [33.5, -103.0, 0.09],
  ];
  const stoneIM = new THREE.InstancedMesh(stoneGeo, tombStoneMat, stoneSpots.length);
  stoneIM.castShadow = !isSoftwareGl;
  for (let i = 0; i < stoneSpots.length; i++) {
    const [sx, sz, tilt] = stoneSpots[i];
    _dummy.position.set(sx, 0.52, sz);
    _dummy.rotation.set((rng() - 0.5) * 0.12, rng() * 0.5, tilt);
    _dummy.scale.setScalar(0.9 + rng() * 0.35);
    _dummy.updateMatrix();
    stoneIM.setMatrixAt(i, _dummy.matrix);
  }
  stoneIM.computeBoundingSphere();
  exportGroup.add(stoneIM);

  const gravePostGeo = trackGeo(new THREE.BoxGeometry(0.08, 1.05, 0.08));
  const graveArmGeo = trackGeo(new THREE.BoxGeometry(0.52, 0.07, 0.07));
  for (const [gx, gz, tilt] of [
    [32.2, 98.4, -0.1],
    [38.6, 98.2, 0.12],
    [32.2, -102.2, 0.08],
    [3.8, 312.4, -0.09],
    [-3.7, 240.0, 0.07],
  ] as const) {
    const cg = new THREE.Group();
    cg.position.set(gx, 0, gz);
    cg.rotation.set(0.06, rng() * 0.6, tilt);
    exportGroup.add(cg);
    const vp = setShadow(new THREE.Mesh(gravePostGeo, rustedIronMat));
    vp.position.y = 0.52;
    cg.add(vp);
    const ha = setShadow(new THREE.Mesh(graveArmGeo, rustedIronMat));
    ha.position.y = 0.78;
    cg.add(ha);
  }

  // --- 10A. OVERGROWN WILD GRASS, DARK BUSHES, MOSSY BOULDERS, FALLEN LOGS & OUTDOOR BLOOD ---
  const isClearGroundForProp = (wx: number, wz: number, pad = 1.6): boolean => {
    // Keep clear of Main Gate & perimeter fence line
    if (Math.abs(wz - r.gateZ) <= 2.6 && Math.abs(wx) <= 26) return false;
    // Keep clear of River & Bridge (Z = 186..202)
    if (wz >= 186.0 - pad && wz <= 202.0 + pad) return false;
    // Keep clear of DEBESMSCAT Park (-53, 296), Guard House (+11.5, 317), Page 1 Inner Roads/Enclosures/Rice Field, Garden
    if (Math.hypot(wx - r.parkCenterX, wz - r.parkCenterZ) <= 13.0 + pad) return false;
    if (wx >= 8.0 - pad && wx <= 15.0 + pad && wz >= 312.0 - pad && wz <= 321.0 + pad) return false;
    if (wx >= -29.5 - pad && wx <= -6.0 + pad && wz >= 215.0 - pad && wz <= 321.0 + pad) return false;
    if (wx >= -20.5 - pad && wx <= -8.5 + pad && wz >= 203.0 - pad && wz <= 215.5 + pad) return false;
    // Keep clear of all road surfaces & Entrance sidewalks
    if (
      isOnCampusRoadSurface(wx, wz) ||
      isOnCampusRoadSurface(wx + pad, wz) ||
      isOnCampusRoadSurface(wx - pad, wz) ||
      isOnCampusRoadSurface(wx, wz + pad) ||
      isOnCampusRoadSurface(wx, wz - pad)
    ) {
      return false;
    }
    if (Math.abs(wx) <= 7.0 && wz >= 34 && wz <= 336) return false;
    // Keep clear of 3F House lot + East Woods Paved Road & gravel trail (Z = 81..95)
    if (wx >= 4 && wx <= 48 && wz >= 81.0 - pad && wz <= 95.0 + pad) return false;
    if (
      Math.abs(wx - CAMPUS_LOT_TRANSFORMS.house.x) <= 7.8 + pad &&
      Math.abs(wz - CAMPUS_LOT_TRANSFORMS.house.z) <= 9.2 + pad
    ) {
      return false;
    }
    // Keep clear of Plaza, 6 Stands, COE, OSAS
    if (Math.abs(wx) <= 22.0 && wz >= -15.0 && wz <= 21.0) return false;
    if (wx >= CAMPUS_LOT_TRANSFORMS.coe.x - 13.5 - pad && wx <= CAMPUS_LOT_TRANSFORMS.coe.x + 13.5 + pad && wz >= -133.0 && wz <= -118.0) return false;
    if (Math.abs(wx - CAMPUS_LOT_TRANSFORMS.osas.x) <= 5.5 + pad && Math.abs(wz - CAMPUS_LOT_TRANSFORMS.osas.z) <= 11.8 + pad) return false;
    // Keep clear of Athletic Field (-75) & CIT wavy path
    if (Math.abs(wx) <= 18.5 + pad && wz >= -86.0 - pad && wz <= -63.0 + pad) return false;
    if (wx >= 34.0 - pad && wx <= 50.0 + pad && wz >= -37.0 - pad && wz <= -22.0 + pad) return false;
    // Keep clear of every Extra Campus Building lot & apron
    for (const lot of EXTRA_CAMPUS_LOTS) {
      const dx = wx - lot.x;
      const dz = wz - lot.z;
      const c = Math.cos(-lot.rotY);
      const s = Math.sin(-lot.rotY);
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      if (Math.abs(lx) <= lot.width * 0.5 + pad + 0.8 && Math.abs(lz) <= lot.depth * 0.5 + pad + 2.4) {
        return false;
      }
    }
    return true;
  };

  // Multi-blade pointed 3D wild grass tuft geometry (6 tapered triangular blades fanning outward)
  const bladeCount = 6;
  const gPos: number[] = [];
  for (let b = 0; b < bladeCount; b++) {
    const ang = (b / bladeCount) * Math.PI * 2 + (b % 2) * 0.24;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const rx = -sa;
    const rz = ca;
    const baseOff = 0.045 + (b % 2) * 0.025;
    const halfW = 0.036;
    const h = 0.44 + (b % 3) * 0.11;
    const lean = 0.14 + (b % 2) * 0.08;

    const bx = ca * baseOff;
    const bz = sa * baseOff;
    gPos.push(
      bx - rx * halfW,
      0,
      bz - rz * halfW,
      bx + rx * halfW,
      0,
      bz + rz * halfW,
      ca * (baseOff + lean),
      h,
      sa * (baseOff + lean)
    );
  }
  const wildGrassGeo = trackGeo(new THREE.BufferGeometry());
  wildGrassGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
  wildGrassGeo.computeVertexNormals();

  const grassSpots: [number, number][] = [];
  for (let attempt = 0; attempt < 5600 && grassSpots.length < 1600; attempt++) {
    const gx = (rng() - 0.5) * 196;
    const gz = -146 + rng() * 490;
    if (isClearGroundForProp(gx, gz, 1.35)) {
      grassSpots.push([gx, gz]);
    }
  }
  const wildGrassIM = new THREE.InstancedMesh(wildGrassGeo, wildGrassMat, grassSpots.length);
  const grassShades = [0x1b2615, 0x222d19, 0x2c2b17, 0x151e12, 0x322a16];
  for (let i = 0; i < grassSpots.length; i++) {
    const [gx, gz] = grassSpots[i];
    const sc = 0.75 + rng() * 1.15;
    _dummy.position.set(gx, -0.02, gz);
    _dummy.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
    _dummy.scale.set(sc * 1.25, sc, sc * 1.25);
    _dummy.updateMatrix();
    wildGrassIM.setMatrixAt(i, _dummy.matrix);
    _color.setHex(grassShades[i % grassShades.length]);
    wildGrassIM.setColorAt(i, _color);
  }
  wildGrassIM.computeBoundingSphere();
  exportGroup.add(wildGrassIM);

  // Dark overgrown wild bushes
  const bushGeo = trackGeo(new THREE.DodecahedronGeometry(0.65, 1));
  const bushSpots: [number, number][] = [];
  for (let attempt = 0; attempt < 1100 && bushSpots.length < 110; attempt++) {
    const bx = (rng() - 0.5) * 188;
    const bz = -142 + rng() * 480;
    if (isClearGroundForProp(bx, bz, 1.85)) {
      bushSpots.push([bx, bz]);
    }
  }
  const bushIM = new THREE.InstancedMesh(bushGeo, bushMat, bushSpots.length);
  bushIM.castShadow = !isSoftwareGl;
  bushIM.receiveShadow = !isSoftwareGl;
  const bushShades = [0x141e12, 0x1a2415, 0x202113, 0x0e160e];
  for (let i = 0; i < bushSpots.length; i++) {
    const [bx, bz] = bushSpots[i];
    const sc = 0.85 + rng() * 1.1;
    _dummy.position.set(bx, 0.38 * sc, bz);
    _dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
    _dummy.scale.set(sc * 1.3, sc * 0.85, sc * 1.25);
    _dummy.updateMatrix();
    bushIM.setMatrixAt(i, _dummy.matrix);
    _color.setHex(bushShades[i % bushShades.length]);
    bushIM.setColorAt(i, _color);
  }
  bushIM.computeBoundingSphere();
  exportGroup.add(bushIM);

  // Mossy rocks & boulders
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(0.45, 0));
  const rockSpots: [number, number][] = [];
  for (let attempt = 0; attempt < 600 && rockSpots.length < 48; attempt++) {
    const rx = (rng() - 0.5) * 184;
    const rz = -140 + rng() * 474;
    if (isClearGroundForProp(rx, rz, 1.75)) {
      rockSpots.push([rx, rz]);
    }
  }
  const rockIM = new THREE.InstancedMesh(rockGeo, rockMat, rockSpots.length);
  const rockShades = [0x373b36, 0x2a2f29, 0x42433b, 0x252a23];
  for (let i = 0; i < rockSpots.length; i++) {
    const [rx, rz] = rockSpots[i];
    const sc = 0.75 + rng() * 1.15;
    _dummy.position.set(rx, 0.2 * sc, rz);
    _dummy.rotation.set(rng() * 1.5, rng() * Math.PI, rng() * 1.5);
    _dummy.scale.set(sc * 1.3, sc * 0.75, sc * 1.15);
    _dummy.updateMatrix();
    rockIM.setMatrixAt(i, _dummy.matrix);
    _color.setHex(rockShades[i % rockShades.length]);
    rockIM.setColorAt(i, _color);
  }
  rockIM.computeBoundingSphere();
  exportGroup.add(rockIM);

  // Rotted fallen dead logs in wooded clearings
  const logGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.23, 2.8, 7));
  logGeo.rotateZ(Math.PI * 0.5);
  const logSpots: [number, number][] = [];
  for (let attempt = 0; attempt < 500 && logSpots.length < 22; attempt++) {
    const lx = (rng() - 0.5) * 176;
    const lz = -138 + rng() * 466;
    if (Math.abs(lx) > 18 && isClearGroundForProp(lx, lz, 2.4)) {
      logSpots.push([lx, lz]);
    }
  }
  const logIM = new THREE.InstancedMesh(logGeo, barkMat, logSpots.length);
  for (let i = 0; i < logSpots.length; i++) {
    const [lx, lz] = logSpots[i];
    _dummy.position.set(lx, 0.16, lz);
    _dummy.rotation.set(0.04, rng() * Math.PI, (rng() - 0.5) * 0.08);
    _dummy.scale.set(0.9 + rng() * 0.4, 0.85 + rng() * 0.35, 0.9 + rng() * 0.4);
    _dummy.updateMatrix();
    logIM.setMatrixAt(i, _dummy.matrix);
    _color.setHex(barkPalette[i % barkPalette.length]);
    logIM.setColorAt(i, _color);
  }
  logIM.computeBoundingSphere();
  exportGroup.add(logIM);

  // Outdoor crimson blood puddles & drag splatters beside wrecked tricycles, graves & dark alleys
  const bloodPuddleGeo = trackGeo(new THREE.CircleGeometry(0.68, 12));
  bloodPuddleGeo.rotateX(-Math.PI * 0.5);
  const outdoorBloodCoords: [number, number, number][] = [
    [3.1, 314.0, 1.3],
    [-3.1, 282.0, 1.15],
    [3.1, 215.5, 1.2],
    [-8.6, 260.0, 1.0],
    [8.8, 135.0, 1.25],
    [29.8, 88.2, 1.05],
    [34.2, 94.4, 1.1],
    [45.8, 85.0, 0.95],
    [-19.5, -38.5, 1.15],
    [31.5, -101.5, 1.2],
    [54.5, -20.0, 1.3],
    [-54.5, -58.0, 1.25],
    [0.0, 32.0, 1.35],
    [-10.2, 110.5, 1.0],
    [10.4, 123.0, 0.95],
    [52.0, -54.0, 1.1],
    [-52.0, -85.0, 1.05],
    [18.2, -98.0, 1.1],
  ];
  const outdoorBloodIM = new THREE.InstancedMesh(bloodPuddleGeo, bloodPoolMat, outdoorBloodCoords.length);
  for (let i = 0; i < outdoorBloodCoords.length; i++) {
    const [bx, bz, bScale] = outdoorBloodCoords[i];
    _dummy.position.set(bx, 0.045, bz);
    _dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    _dummy.scale.set(bScale * 1.35, 1, bScale * 0.95);
    _dummy.updateMatrix();
    outdoorBloodIM.setMatrixAt(i, _dummy.matrix);
  }
  outdoorBloodIM.computeBoundingSphere();
  exportGroup.add(outdoorBloodIM);

  // --- 10B. SHADOW STALKER SILHOUETTES ("MULTO") IN DARK ALLEYS & WOODS ---
  const stalkerGroup = new THREE.Group();
  stalkerGroup.name = 'Haunted_Shadow_Entities';
  group.add(stalkerGroup);

  const stalkerTorsoGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.34, 1.55, 7));
  const stalkerHeadGeo = trackGeo(new THREE.SphereGeometry(0.16, 8, 8));
  const stalkerArmGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.03, 0.92, 5));
  const stalkerEyeGeo = trackGeo(new THREE.SphereGeometry(0.022, 6, 6));

  const stalkerPlacements: [number, number, number][] = [
    [-10.4, 274.5, Math.PI * 0.45],
    [10.4, 134.5, -Math.PI * 0.45],
    [33.5, 88.2, -Math.PI * 0.85],
    [40.5, 94.6, 0.95],
    [60.5, -35.5, -Math.PI * 0.55],
    [-60.5, -44.5, Math.PI * 0.55],
    [-20.8, -104.0, 0.45],
    [21.5, -99.5, -0.75],
    [14.2, 18.8, -0.8],
  ];
  const stalkers: THREE.Group[] = [];
  for (let i = 0; i < stalkerPlacements.length; i++) {
    const [sx, sz, syaw] = stalkerPlacements[i];
    const sg = new THREE.Group();
    sg.position.set(sx, 0, sz);
    sg.rotation.y = syaw;
    stalkerGroup.add(sg);

    const torso = new THREE.Mesh(stalkerTorsoGeo, shadowBodyMat);
    torso.position.y = 0.92;
    sg.add(torso);

    const head = new THREE.Mesh(stalkerHeadGeo, shadowBodyMat);
    head.position.set(0, 1.84, 0.03);
    head.rotation.z = i % 2 === 0 ? 0.24 : -0.22;
    sg.add(head);

    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(stalkerArmGeo, shadowBodyMat);
      arm.position.set(side * 0.24, 1.15, 0.04);
      arm.rotation.z = side * 0.16;
      sg.add(arm);

      const eye = new THREE.Mesh(stalkerEyeGeo, stalkerEyeMat);
      eye.position.set(side * 0.052, 1.86, 0.155);
      sg.add(eye);
    }
    stalkers.push(sg);
  }

  // --- 10C. FLICKERING VIGIL CANDLES ("UNDOY") BESIDE GRAVES & CRASHED TRICYCLES ---
  const candleGroup = new THREE.Group();
  candleGroup.name = 'Roadside_Vigil_Candles';
  group.add(candleGroup);
  const candleWaxGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.038, 0.18, 6));
  const candleFlameGeo = trackGeo(new THREE.ConeGeometry(0.028, 0.09, 5));
  const candleClusters: [number, number][] = [
    [28.5, 87.7],
    [32.0, 87.9],
    [34.0, 94.5],
    [30.5, -101.6],
    [3.35, 314.0],
    [-3.35, 215.9],
    [3.35, 53.5],
    [38.5, 95.2],
  ];
  const candleFlames: THREE.Mesh[] = [];
  for (const [cx, cz] of candleClusters) {
    for (let c = 0; c < 3; c++) {
      const ox = cx + (c - 1) * 0.16 + (rng() - 0.5) * 0.08;
      const oz = cz + (rng() - 0.5) * 0.16;
      const ch = 0.75 + rng() * 0.5;
      const wax = new THREE.Mesh(candleWaxGeo, candleWaxMat);
      wax.position.set(ox, 0.09 * ch, oz);
      wax.scale.y = ch;
      candleGroup.add(wax);

      const fl = new THREE.Mesh(candleFlameGeo, candleFlameMat);
      fl.position.set(ox, 0.18 * ch + 0.045, oz);
      candleGroup.add(fl);
      candleFlames.push(fl);
    }
  }

  // --- 10D. CIRCLING HIGH-ALTITUDE BLACK CROWS OVER COURTYARD & WOODS ---
  const skyCrowGroup = new THREE.Group();
  skyCrowGroup.name = 'Circling_Crows';
  group.add(skyCrowGroup);
  const skyCrowGeo = trackGeo(new THREE.ConeGeometry(0.22, 0.65, 5));
  skyCrowGeo.rotateX(Math.PI * 0.5);
  const skyCrowCount = 14;
  const skyCrowIM = new THREE.InstancedMesh(skyCrowGeo, crowMat, skyCrowCount);
  skyCrowIM.frustumCulled = false;
  skyCrowGroup.add(skyCrowIM);
  const skyCrowOrbits = Array.from({ length: skyCrowCount }, (_, i) => ({
    cx: i < 5 ? 0 : i < 10 ? 52 : 0,
    cz: i < 5 ? 194 : i < 10 ? 91 : -75,
    radius: 14 + (i % 4) * 5.5,
    height: 17 + (i % 5) * 2.2,
    speed: (0.28 + (i % 3) * 0.08) * (i % 2 === 0 ? 1 : -1),
    phase: (i / skyCrowCount) * Math.PI * 2,
  }));

  // --- 11. CREEPING LOW GROUND MIST ---
  const mistGroup = new THREE.Group();
  mistGroup.name = 'Haunted_Ground_Mist';
  group.add(mistGroup);
  const mistGeo = trackGeo(new THREE.PlaneGeometry(24, 24));
  mistGeo.rotateX(-Math.PI * 0.5);
  const mistCoords: [number, number, number, number][] = [
    [0, 0.45, 314, 1.3],
    [0, 0.45, 270, 1.35],
    [0, 0.5, 224, 1.3],
    [0, 0.55, 194, 1.65],
    [0, 0.5, 152, 1.3],
    [0, 0.45, 102, 1.3],
    [0, 0.55, 34, 1.55],
    [-22, 0.55, 22, 1.4],
    [22, 0.55, 22, 1.4],
    [0, 0.6, -75, 2.2],
    [18, 0.5, -97, 1.45],
    [-18, 0.5, -97, 1.45],
    [0, 0.5, -114, 1.45],
    [56, 0.55, -20, 1.45],
    [56, 0.5, -54, 1.35],
    [-56, 0.55, -58, 1.4],
    [-56, 0.5, -85, 1.35],
    [36, 0.55, 91, 1.6],
    [52, 0.65, 91, 1.35],
    [-53, 0.55, 296, 1.45],
    [-26, 0.5, -28, 1.3],
    [25, 0.5, -28, 1.3],
  ];
  const mistMeshes: THREE.Mesh[] = [];
  for (const [mx, my, mz, mScale] of mistCoords) {
    const mm = new THREE.Mesh(mistGeo, mistMat);
    mm.position.set(mx, my, mz);
    mm.scale.setScalar(mScale);
    mistGroup.add(mm);
    mistMeshes.push(mm);
  }

  // --- 12. FALLEN DEAD LEAVES & SWIRLING NIGHT WIND LEAVES ---
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.1);
  leafShape.quadraticCurveTo(0.06, -0.02, 0.035, 0.055);
  leafShape.lineTo(0, 0.11);
  leafShape.lineTo(-0.035, 0.055);
  leafShape.quadraticCurveTo(-0.06, -0.02, 0, -0.1);
  const singleLeafGeo = trackGeo(new THREE.ShapeGeometry(leafShape));
  singleLeafGeo.rotateX(-Math.PI * 0.5);

  const groundLeafCount = 620;
  const fallenIM = new THREE.InstancedMesh(singleLeafGeo, fallenLeafMat, groundLeafCount);
  const leafColors = [0x5a3a1e, 0x432b16, 0x694520, 0x2e2618, 0x3a2a19];
  for (let i = 0; i < groundLeafCount; i++) {
    let lx = 0;
    let lz = 0;
    if (i < 360) {
      lx = (rng() - 0.5) * 14.0;
      lz = 46.0 + rng() * 284.0;
    } else if (i < 480) {
      lx = (rng() - 0.5) * 42.0;
      lz = 6.0 + rng() * 38.0;
    } else {
      lx = (rng() - 0.5) * 90.0;
      lz = -114.0 + rng() * 104.0;
    }
    const sc = 1.4 + rng() * 1.8;
    _dummy.position.set(lx, 0.068 + rng() * 0.015, lz);
    _dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    _dummy.scale.set(sc, 1, sc);
    _dummy.updateMatrix();
    fallenIM.setMatrixAt(i, _dummy.matrix);
    _color.setHex(leafColors[i % leafColors.length]);
    fallenIM.setColorAt(i, _color);
  }
  fallenIM.computeBoundingSphere();
  exportGroup.add(fallenIM);

  interface DriftingLeaf {
    bx: number;
    by: number;
    bz: number;
    phase: number;
    speed: number;
    sway: number;
  }
  const driftingCount = 56;
  const driftingLeaves: DriftingLeaf[] = [];
  const driftingIM = new THREE.InstancedMesh(singleLeafGeo, fallenLeafMat, driftingCount);
  driftingIM.frustumCulled = false;
  for (let d = 0; d < driftingCount; d++) {
    driftingLeaves.push({
      bx: (rng() - 0.5) * 28.0,
      by: 0.6 + rng() * 6.5,
      bz: 32.0 + rng() * 296.0,
      phase: rng() * Math.PI * 2,
      speed: 0.35 + rng() * 0.45,
      sway: 1.0 + rng() * 1.8,
    });
    _color.setHex(leafColors[d % leafColors.length]);
    driftingIM.setColorAt(d, _color);
  }
  driftingIM.computeBoundingSphere();
  group.add(driftingIM);

  // Floating pale ash & spirit embers drifting slowly upward in night air
  const emberCount = 64;
  const emberGeo = trackGeo(new THREE.SphereGeometry(0.055, 5, 5));
  const emberIM = new THREE.InstancedMesh(emberGeo, emberMat, emberCount);
  emberIM.frustumCulled = false;
  group.add(emberIM);
  const emberSeeds = Array.from({ length: emberCount }, (_, i) => ({
    bx: i < 32 ? (rng() - 0.5) * 26 : i < 48 ? 28 + rng() * 28 : (rng() - 0.5) * 130,
    bz: i < 32 ? 35 + rng() * 295 : i < 48 ? 78 + rng() * 26 : -122 + rng() * 114,
    phase: rng() * Math.PI * 2,
    speed: 0.25 + rng() * 0.35,
  }));

  // --- 13. PARKED & OVERTURNED (NAKATUMBA) HAUNTED TRICYCLES ---
  const tricyclesRig = buildCampusTricycles(
    TRICYCLE_PLACEMENTS,
    maxAnisotropy,
    isSoftwareGl
  );
  exportGroup.add(tricyclesRig.group);

  // Batch static campus roads, curbs, crosswalks, fences, poles & signs (skip all animated nodes)
  const skipStatic = new Set<THREE.Object3D>([
    moonGroup,
    mistGroup,
    stalkerGroup,
    candleGroup,
    emberIM,
    driftingIM,
    tricyclesRig.group,
    ...gateLeafPivots.map((l) => l.pivot),
    ...danglePivots,
    ...sparkFlashes,
    ...lampCones,
  ]);
  mergeStaticMeshesByMaterial(exportGroup, skipStatic, trackGeo);

  let triangleCount = 0;
  exportGroup.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) {
      const g = obj.geometry;
      const base = g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
      const inst = obj instanceof THREE.InstancedMesh ? obj.count : 1;
      triangleCount += Math.round(base * inst);
    }
  });

  return {
    group,
    exportGroup,
    triangleCount,
    setGateUnlocked: (unlocked: boolean) => {
      gateUnlockedTarget = unlocked;
      gateLockStatusMat.color.setHex(unlocked ? 0x34d399 : 0xf87171);
      gateLockStatusMat.emissive.setHex(unlocked ? 0x10b981 : 0xef4444);
      gateLockStatusMat.emissiveIntensity = unlocked ? 2.4 : 3.0;
    },
    update: (elapsed: number, isNightLighting: boolean, flicker = true) => {
      const targetProgress = gateUnlockedTarget ? 1 : 0;
      gateOpenProgress += (targetProgress - gateOpenProgress) * 0.12;
      for (const leaf of gateLeafPivots) {
        leaf.pivot.rotation.y = leaf.dir * gateOpenProgress * 1.24;
      }
      moonGroup.visible = isNightLighting;
      mistGroup.visible = isNightLighting;
      stalkerGroup.visible = isNightLighting;
      candleGroup.visible = isNightLighting;
      emberIM.visible = isNightLighting;
      for (let c = 0; c < lampCones.length; c++) {
        lampCones[c].visible = isNightLighting;
      }

      if (isNightLighting) {
        moonCloud.position.x = Math.sin(elapsed * 0.08) * 14.0;
        moonHaloMat.opacity = 0.42 + Math.sin(elapsed * 0.9) * 0.08;
      }

      if (isNightLighting && flicker) {
        const wave = Math.sin(elapsed * 26.0) * 0.45 + Math.cos(elapsed * 41.0) * 0.38;
        lampBulbMat.emissiveIntensity = wave < -0.35 ? 0.24 : 3.2;
        lampConeMat.opacity = wave < -0.35 ? 0.015 : 0.085;
        redBeaconMat.emissiveIntensity = 1.8 + Math.abs(Math.sin(elapsed * 3.6)) * 2.8;

        // Occasional electrical transformer spark flash
        const sparkWave = Math.sin(elapsed * 13.7) * Math.sin(elapsed * 37.3);
        sparkMat.opacity = sparkWave > 0.82 ? 0.96 : 0.0;
        for (let s = 0; s < sparkFlashes.length; s++) {
          sparkFlashes[s].visible = (s + Math.floor(elapsed * 6)) % 3 === 0 && sparkMat.opacity > 0.1;
        }
      } else {
        lampBulbMat.emissiveIntensity = isNightLighting ? 2.6 : 0.35;
        lampConeMat.opacity = isNightLighting ? 0.065 : 0.0;
        redBeaconMat.emissiveIntensity = isNightLighting ? 2.6 : 0.25;
        sparkMat.opacity = 0.0;
      }

      // Snapped power lines sway slowly in night wind
      for (let i = 0; i < danglePivots.length; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        danglePivots[i].rotation.z = Math.sin(elapsed * 1.4 + i) * 0.09 * dir;
        danglePivots[i].rotation.x = Math.cos(elapsed * 1.05 + i) * 0.04;
      }

      // Eerie subtle sway on Shadow Stalkers & vigil candle flames
      if (isNightLighting) {
        for (let i = 0; i < stalkers.length; i++) {
          stalkers[i].rotation.z = Math.sin(elapsed * 0.85 + i * 1.7) * 0.045;
        }
        for (let f = 0; f < candleFlames.length; f++) {
          const sc = 0.85 + Math.sin(elapsed * 14.0 + f * 1.9) * 0.25;
          candleFlames[f].scale.set(1, sc, 1);
        }
        for (let e = 0; e < emberSeeds.length; e++) {
          const em = emberSeeds[e];
          const cy = ((elapsed * em.speed + em.phase) % 6.0) / 6.0;
          _dummy.position.set(
            em.bx + Math.sin(elapsed * 0.9 + em.phase) * 0.85,
            0.35 + cy * 5.8,
            em.bz + Math.cos(elapsed * 0.75 + em.phase) * 0.85
          );
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(0.8 + Math.sin(elapsed * 3.0 + em.phase) * 0.35);
          _dummy.updateMatrix();
          emberIM.setMatrixAt(e, _dummy.matrix);
        }
        emberIM.instanceMatrix.needsUpdate = true;
      }

      // Circling high-altitude dark crows
      for (let i = 0; i < skyCrowOrbits.length; i++) {
        const orb = skyCrowOrbits[i];
        const ang = elapsed * orb.speed + orb.phase;
        _dummy.position.set(
          orb.cx + Math.cos(ang) * orb.radius,
          orb.height + Math.sin(elapsed * 1.6 + orb.phase) * 1.2,
          orb.cz + Math.sin(ang) * orb.radius
        );
        _dummy.rotation.set(0.12, -ang + (orb.speed > 0 ? 0 : Math.PI), 0.18);
        _dummy.scale.setScalar(1.0 + (i % 3) * 0.14);
        _dummy.updateMatrix();
        skyCrowIM.setMatrixAt(i, _dummy.matrix);
      }
      skyCrowIM.instanceMatrix.needsUpdate = true;

      // Subtle drifting ground mist
      for (let m = 0; m < mistMeshes.length; m++) {
        mistMeshes[m].rotation.y = elapsed * (m % 2 === 0 ? 0.045 : -0.04) + m;
      }

      // Swirling wind-blown dead leaves
      for (let i = 0; i < driftingLeaves.length; i++) {
        const lf = driftingLeaves[i];
        const cycle = (elapsed * lf.speed + lf.phase) % 7.0;
        const frac = cycle / 7.0;
        _dummy.position.set(
          lf.bx + Math.sin(elapsed * 1.15 + lf.phase) * lf.sway,
          lf.by * (1.0 - frac) + 0.15,
          lf.bz + Math.cos(elapsed * 0.9 + lf.phase) * lf.sway
        );
        _dummy.rotation.set(
          Math.sin(elapsed * 2.3 + lf.phase) * 0.7,
          elapsed * 2.0 + lf.phase,
          Math.cos(elapsed * 1.9 + lf.phase) * 0.6
        );
        _dummy.scale.set(2.2, 2.2, 2.2);
        _dummy.updateMatrix();
        driftingIM.setMatrixAt(i, _dummy.matrix);
      }
      driftingIM.instanceMatrix.needsUpdate = true;
      tricyclesRig.update(elapsed, isNightLighting, flicker);
    },
    dispose: () => {
      tricyclesRig.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
