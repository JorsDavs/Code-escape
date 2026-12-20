import * as THREE from 'three';
import { createSeededRng } from '../character/dna';
import { HouseMaterialLibrary } from './materials';

export interface ExteriorEnvironmentRig {
  group: THREE.Group;
  setOuterWoodsVisible: (visible: boolean) => void;
  update: (elapsed: number, flicker: boolean) => void;
}

interface DriftingLeaf {
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
  swayRadius: number;
  rotSpeed: number;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Builds a single crossed 3-card leaf-frond spray geometry (realistic organic leaf clusters, never boxy blobs).
 */
function createCrossedLeafSprayGeometry(): THREE.BufferGeometry {
  const planes: THREE.BufferGeometry[] = [];
  const angles = [0, Math.PI / 3, (2 * Math.PI) / 3];
  for (let i = 0; i < angles.length; i++) {
    const g = new THREE.PlaneGeometry(0.95, 0.72, 2, 2);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const px = pos.getX(v);
      const py = pos.getY(v);
      // Slight droop & natural leaf cup curvature
      const edgeDrop = Math.abs(px) * 0.18;
      pos.setY(v, py - edgeDrop);
      pos.setZ(v, Math.sin(px * 3.1 + i) * 0.08);
    }
    g.rotateY(angles[i]);
    g.rotateX((i - 1) * 0.24);
    g.computeVertexNormals();
    planes.push(g);
  }

  // Merge the 3 crossed planes cleanly into one BufferGeometry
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

export function buildExteriorEnvironment(
  mats: HouseMaterialLibrary,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  setShadow: (mesh: THREE.Mesh, cast?: boolean, receive?: boolean) => THREE.Mesh
): ExteriorEnvironmentRig {
  const group = new THREE.Group();
  group.name = 'ExteriorHorrorGrounds';

  const GROUND_Y = -0.16;
  const rng = createSeededRng(4049);

  // --- 1. DIRT / MUDDY GRAVEL APPROACH PATH + CROOKED PICKET FENCE ---
  const pathPoints = [
    new THREE.Vector3(0.0, GROUND_Y + 0.014, 8.3),
    new THREE.Vector3(-0.22, GROUND_Y + 0.014, 10.6),
    new THREE.Vector3(0.24, GROUND_Y + 0.014, 13.0),
    new THREE.Vector3(0.0, GROUND_Y + 0.014, 15.4),
  ];
  const pathCurve = new THREE.CatmullRomCurve3(pathPoints);
  const pathSampleCount = 26;
  const pathSteppingGeo = trackGeo(new THREE.CylinderGeometry(0.95, 1.08, 0.03, 9));
  for (let i = 0; i <= pathSampleCount; i++) {
    const pt = pathCurve.getPoint(i / pathSampleCount);
    const pad = new THREE.Mesh(pathSteppingGeo, mats.dirtPathMat);
    pad.position.set(pt.x, GROUND_Y + 0.012, pt.z);
    pad.scale.set(0.88 + rng() * 0.28, 1, 0.72 + rng() * 0.2);
    pad.rotation.y = rng() * Math.PI;
    pad.receiveShadow = true;
    group.add(pad);
  }

  // Weathered crooked picket fence framing the front yard (Z = 10.4, center open for path)
  const postGeo = trackGeo(new THREE.BoxGeometry(0.11, 1.05, 0.11));
  const railGeo = trackGeo(new THREE.BoxGeometry(2.2, 0.06, 0.05));
  const picketGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.86, 0.03));

  for (const [startX, endX] of [
    [-8.6, -2.0],
    [2.0, 8.6],
  ]) {
    const spans = 3;
    const step = (endX - startX) / spans;
    for (let s = 0; s <= spans; s++) {
      const px = startX + s * step;
      const post = setShadow(new THREE.Mesh(postGeo, mats.oakWoodMat));
      post.position.set(px, GROUND_Y + 0.5, 10.4);
      post.rotation.z = (rng() - 0.5) * 0.16;
      post.rotation.x = (rng() - 0.5) * 0.08;
      group.add(post);

      if (s < spans) {
        const midX = px + step * 0.5;
        for (const ry of [0.34, 0.74]) {
          const rail = setShadow(new THREE.Mesh(railGeo, mats.oakWoodMat));
          rail.position.set(midX, GROUND_Y + ry, 10.4);
          rail.rotation.z = (rng() - 0.5) * 0.05;
          group.add(rail);
        }
        for (let k = 1; k <= 5; k++) {
          if (rng() < 0.24) continue;
          const pMesh = setShadow(new THREE.Mesh(picketGeo, mats.oakWoodMat));
          pMesh.position.set(px + (step * k) / 6, GROUND_Y + 0.44 + (rng() - 0.5) * 0.07, 10.44);
          pMesh.rotation.z = (rng() - 0.5) * 0.22;
          group.add(pMesh);
        }
      }
    }
  }

  // --- 2. CREEPY WOODS / KAKAHOYAN (GNARLED HORROR OAKS + HAUNTED DARK PINES) ---
  interface OakTreeSpec {
    x: number;
    z: number;
    height: number;
    radius: number;
    leanX: number;
    leanZ: number;
    yaw: number;
    bare: boolean;
  }

  interface PineTreeSpec {
    x: number;
    z: number;
    height: number;
    radius: number;
    leanX: number;
    leanZ: number;
    yaw: number;
  }

  const oakTrees: OakTreeSpec[] = [
    // Flanking the front yard wide enough so porch, fence, poles & wires remain 100% unobstructed
    { x: -6.9, z: 8.4, height: 6.1, radius: 0.25, leanX: 0.09, leanZ: 0.04, yaw: 0.4, bare: false },
    { x: 7.4, z: 8.6, height: 5.9, radius: 0.24, leanX: -0.08, leanZ: 0.03, yaw: 2.1, bare: true },
    { x: -8.3, z: -3.2, height: 6.8, radius: 0.28, leanX: 0.06, leanZ: -0.04, yaw: 0.9, bare: false },
    { x: 8.5, z: -2.2, height: 7.0, radius: 0.29, leanX: -0.05, leanZ: 0.04, yaw: 2.3, bare: false },
    { x: -8.8, z: 3.4, height: 6.4, radius: 0.26, leanX: 0.07, leanZ: 0.05, yaw: 4.1, bare: true },
    { x: 9.0, z: 4.3, height: 6.5, radius: 0.26, leanX: -0.06, leanZ: -0.04, yaw: 3.1, bare: false },
    { x: -7.4, z: -8.6, height: 7.6, radius: 0.32, leanX: 0.04, leanZ: 0.06, yaw: 5.0, bare: false },
    { x: 7.4, z: -8.4, height: 7.4, radius: 0.3, leanX: -0.05, leanZ: 0.05, yaw: 1.2, bare: true },
  ];

  const pineTrees: PineTreeSpec[] = [
    { x: -0.6, z: -9.8, height: 8.4, radius: 0.22, leanX: 0.03, leanZ: 0.02, yaw: 0.8 },
    { x: -11.6, z: -6.8, height: 8.8, radius: 0.24, leanX: -0.04, leanZ: 0.02, yaw: 1.7 },
    { x: 11.4, z: -6.2, height: 8.6, radius: 0.23, leanX: 0.03, leanZ: -0.03, yaw: 2.9 },
    { x: -15.5, z: 2.2, height: 8.4, radius: 0.22, leanX: 0.04, leanZ: -0.02, yaw: 4.2 },
    { x: 11.8, z: 10.4, height: 8.9, radius: 0.24, leanX: -0.03, leanZ: 0.04, yaw: 0.5 },
  ];

  let attempts = 0;
  while (oakTrees.length + pineTrees.length < 44 && attempts < 300) {
    attempts++;
    const angle = rng() * Math.PI * 2;
    const dist = 11.5 + rng() * 14.0;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;

    // Keep front approach road, South Sidewalk & Campus Road boundary clear
    if (tz > 14.0) continue;
    if (Math.abs(tx) < 6.4 && tz > 6.5) continue;
    // Keep both front-right and front-left overview camera sightlines clear
    if (tx > 6.5 && tz > 7.0 && tx < 16.5 && tz < 17.0) continue;
    if (tx < -6.5 && tz > 7.0 && tx > -17.0 && tz < 17.0) continue;
    // Avoid colliding with existing trees or poles
    const tooClose =
      oakTrees.some((t) => Math.hypot(t.x - tx, t.z - tz) < 2.8) ||
      pineTrees.some((t) => Math.hypot(t.x - tx, t.z - tz) < 2.8);
    if (tooClose) continue;

    if (rng() < 0.48) {
      oakTrees.push({
        x: tx,
        z: tz,
        height: 5.8 + rng() * 3.0,
        radius: 0.2 + rng() * 0.12,
        leanX: (rng() - 0.5) * 0.14,
        leanZ: (rng() - 0.5) * 0.14,
        yaw: rng() * Math.PI * 2,
        bare: rng() < 0.35,
      });
    } else {
      pineTrees.push({
        x: tx,
        z: tz,
        height: 7.4 + rng() * 3.2,
        radius: 0.18 + rng() * 0.08,
        leanX: (rng() - 0.5) * 0.08,
        leanZ: (rng() - 0.5) * 0.08,
        yaw: rng() * Math.PI * 2,
      });
    }
  }

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.38, 1.0, 1.0, 8));
  const rootGeo = trackGeo(new THREE.CylinderGeometry(0.24, 1.0, 1.0, 6));
  const branchGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.72, 1.0, 6));
  const leafSprayGeo = trackGeo(createCrossedLeafSprayGeometry());
  const pineTierGeo = trackGeo(new THREE.ConeGeometry(1.0, 1.0, 8, 1, false));

  const barkPalette = [0x3d332c, 0x2e2722, 0x473a30, 0x272321];
  const leafPalette = [0x1c2818, 0x28301c, 0x3b2817, 0x162018, 0x452d1a];
  const pinePalette = [0x101c13, 0x162317, 0x192519, 0x0e1812];

  const isInsideCompactLot = (tx: number, tz: number) =>
    tx >= -10.5 && tx <= 7.6 && tz >= -7.5 && tz <= 13.5;

  const innerOakTrees = oakTrees.filter((t) => isInsideCompactLot(t.x, t.z));
  const outerOakTrees = oakTrees.filter((t) => !isInsideCompactLot(t.x, t.z));
  const innerPineTrees = pineTrees.filter((p) => isInsideCompactLot(p.x, p.z));
  const outerPineTrees = pineTrees.filter((p) => !isInsideCompactLot(p.x, p.z));

  const outerWoodsGroup = new THREE.Group();
  outerWoodsGroup.name = 'HouseOuterWoodsPerimeter';
  group.add(outerWoodsGroup);

  const buildOakBatch = (batch: OakTreeSpec[], targetParent: THREE.Object3D) => {
    const oakCount = batch.length;
    if (oakCount === 0) return;
    const oakTrunkIM = new THREE.InstancedMesh(trunkGeo, mats.barkMat, oakCount);
    const oakRootIM = new THREE.InstancedMesh(rootGeo, mats.barkMat, oakCount * 3);
    const oakBranchIM = new THREE.InstancedMesh(branchGeo, mats.barkMat, oakCount * 4);
    const oakTwigIM = new THREE.InstancedMesh(branchGeo, mats.barkMat, oakCount * 8);
    const oakSprayIM = new THREE.InstancedMesh(leafSprayGeo, mats.leafSprayMat, oakCount * 8);

    oakTrunkIM.castShadow = oakTrunkIM.receiveShadow = true;
    oakBranchIM.castShadow = true;
    oakSprayIM.castShadow = oakSprayIM.receiveShadow = true;

    let rIdx = 0;
    let bIdx = 0;
    let twIdx = 0;
    let spIdx = 0;

    for (let i = 0; i < batch.length; i++) {
      const t = batch[i];
      _dummy.position.set(t.x, GROUND_Y + t.height * 0.45 - 0.05, t.z);
      _dummy.rotation.set(t.leanZ, t.yaw, t.leanX);
      _dummy.scale.set(t.radius, t.height * 0.9, t.radius);
      _dummy.updateMatrix();
      oakTrunkIM.setMatrixAt(i, _dummy.matrix);
      _color.setHex(barkPalette[i % barkPalette.length]);
      oakTrunkIM.setColorAt(i, _color);

      for (let r = 0; r < 3; r++) {
        const rAng = t.yaw + (r * Math.PI * 2) / 3 + rng() * 0.5;
        _dummy.position.set(
          t.x + Math.cos(rAng) * t.radius * 0.85,
          GROUND_Y + 0.34,
          t.z + Math.sin(rAng) * t.radius * 0.85
        );
        _dummy.rotation.set(Math.sin(rAng) * 0.55, rAng, -Math.cos(rAng) * 0.55);
        _dummy.scale.set(t.radius * 0.62, 0.95, t.radius * 0.62);
        _dummy.updateMatrix();
        oakRootIM.setMatrixAt(rIdx, _dummy.matrix);
        oakRootIM.setColorAt(rIdx, _color);
        rIdx++;
      }

      for (let b = 0; b < 4; b++) {
        const bAng = t.yaw + (b * Math.PI * 2) / 4 + (rng() - 0.5) * 0.45;
        const bFrac = 0.5 + (b / 4) * 0.36;
        const bLen = t.height * (0.34 + rng() * 0.14);
        const bY = GROUND_Y + t.height * bFrac;
        const tilt = 0.65 + rng() * 0.35;
        const dirX = Math.cos(bAng);
        const dirZ = Math.sin(bAng);

        _dummy.position.set(t.x + dirX * (bLen * 0.42), bY + bLen * 0.22, t.z + dirZ * (bLen * 0.42));
        _dummy.rotation.set(0, -bAng, 0);
        _dummy.rotateZ(-tilt);
        _dummy.scale.set(t.radius * 0.42, bLen, t.radius * 0.42);
        _dummy.updateMatrix();
        oakBranchIM.setMatrixAt(bIdx, _dummy.matrix);
        oakBranchIM.setColorAt(bIdx, _color);
        bIdx++;

        for (let tw = 0; tw < 2; tw++) {
          const twAng = bAng + (tw === 0 ? 0.55 : -0.58) + (rng() - 0.5) * 0.25;
          const twLen = bLen * (0.55 + rng() * 0.22);
          const startDist = bLen * (0.58 + tw * 0.2);
          const sx = t.x + dirX * startDist;
          const sz = t.z + dirZ * startDist;
          const sy = bY + bLen * 0.42;

          _dummy.position.set(
            sx + Math.cos(twAng) * twLen * 0.4,
            sy + twLen * 0.24,
            sz + Math.sin(twAng) * twLen * 0.4
          );
          _dummy.rotation.set(0, -twAng, 0);
          _dummy.rotateZ(-(0.48 + rng() * 0.45));
          _dummy.scale.set(t.radius * 0.2, twLen, t.radius * 0.2);
          _dummy.updateMatrix();
          oakTwigIM.setMatrixAt(twIdx, _dummy.matrix);
          oakTwigIM.setColorAt(twIdx, _color);
          twIdx++;

          const showSpray = !t.bare || tw === 0;
          const sc = showSpray ? (t.bare ? 0.42 + rng() * 0.25 : 0.9 + rng() * 0.6) : 0.001;
          _dummy.position.set(
            sx + Math.cos(twAng) * twLen * 0.78,
            sy + twLen * 0.42,
            sz + Math.sin(twAng) * twLen * 0.78
          );
          _dummy.rotation.set((rng() - 0.5) * 0.5, rng() * Math.PI * 2, (rng() - 0.5) * 0.5);
          _dummy.scale.set(sc * 1.1, sc, sc * 1.1);
          _dummy.updateMatrix();
          oakSprayIM.setMatrixAt(spIdx, _dummy.matrix);
          _color.setHex(leafPalette[(spIdx + i) % leafPalette.length]);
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
    targetParent.add(oakTrunkIM, oakRootIM, oakBranchIM, oakTwigIM, oakSprayIM);
  };

  buildOakBatch(innerOakTrees, group);
  buildOakBatch(outerOakTrees, outerWoodsGroup);

  const buildPineBatch = (batch: PineTreeSpec[], targetParent: THREE.Object3D) => {
    const pineCount = batch.length;
    if (pineCount === 0) return;
    const pineTrunkIM = new THREE.InstancedMesh(trunkGeo, mats.barkMat, pineCount);
    const pineTierIM = new THREE.InstancedMesh(pineTierGeo, mats.foliageMat, pineCount * 4);
    pineTrunkIM.castShadow = pineTrunkIM.receiveShadow = true;
    pineTierIM.castShadow = pineTierIM.receiveShadow = true;

    let ptIdx = 0;
    for (let i = 0; i < batch.length; i++) {
      const p = batch[i];
      _dummy.position.set(p.x, GROUND_Y + p.height * 0.45, p.z);
      _dummy.rotation.set(p.leanZ, p.yaw, p.leanX);
      _dummy.scale.set(p.radius, p.height * 0.9, p.radius);
      _dummy.updateMatrix();
      pineTrunkIM.setMatrixAt(i, _dummy.matrix);
      _color.setHex(barkPalette[(i + 1) % barkPalette.length]);
      pineTrunkIM.setColorAt(i, _color);

      for (let tier = 0; tier < 4; tier++) {
        const frac = tier / 3;
        const tierY = GROUND_Y + p.height * (0.34 + frac * 0.52);
        const tierRad = (1.65 - frac * 0.92) * (0.88 + rng() * 0.24);
        const tierH = p.height * (0.3 - frac * 0.08);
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
    targetParent.add(pineTrunkIM, pineTierIM);
  };

  buildPineBatch(innerPineTrees, group);
  buildPineBatch(outerPineTrees, outerWoodsGroup);

  // --- 3. UTILITY / POWER POLES (POSTE NG KURYENTE) + SAGGING WIRES ---
  interface PoleConfig {
    name: string;
    x: number;
    z: number;
    rotY: number;
    leanX: number;
    leanZ: number;
    hasTransformer?: boolean;
    hasStreetLamp?: boolean;
  }

  const poles: PoleConfig[] = [
    {
      name: 'Pole_SW_Road',
      x: -4.8,
      z: 11.4,
      rotY: 0.08,
      leanX: 0.035,
      leanZ: -0.02,
      hasTransformer: true,
      hasStreetLamp: true,
    },
    {
      name: 'Pole_SE_Road',
      x: 4.8,
      z: 11.4,
      rotY: -0.06,
      leanX: -0.03,
      leanZ: 0.02,
      hasStreetLamp: true,
    },
    {
      name: 'Pole_East_Woods',
      x: 10.2,
      z: 1.8,
      rotY: Math.PI * 0.48,
      leanX: 0.04,
      leanZ: 0.03,
      hasTransformer: true,
    },
    {
      name: 'Pole_West_Woods',
      x: -10.2,
      z: 1.8,
      rotY: -Math.PI * 0.48,
      leanX: -0.04,
      leanZ: -0.025,
    },
    {
      name: 'Pole_North_Back',
      x: -8.2,
      z: -9.8,
      rotY: 0.35,
      leanX: 0.05,
      leanZ: 0.03,
    },
  ];

  const poleHeight = 7.9;
  const poleShaftGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.16, poleHeight, 10));
  const poleMoundGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.38, 0.22, 9));
  const crossArmGeo = trackGeo(new THREE.BoxGeometry(1.92, 0.11, 0.11));
  const braceGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.72, 0.04));
  const stepPegGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 6));
  const insulatorBaseGeo = trackGeo(new THREE.CylinderGeometry(0.038, 0.052, 0.14, 8));
  const insulatorRibGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.062, 0.03, 8));
  const xformerDrumGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.66, 10));
  const streetLampBulbs: THREE.Mesh[] = [];
  const insulatorWorldAnchors: THREE.Vector3[][] = [];

  for (let pIdx = 0; pIdx < poles.length; pIdx++) {
    const spec = poles[pIdx];
    const poleGroup = new THREE.Group();
    poleGroup.name = spec.name;
    poleGroup.position.set(spec.x, GROUND_Y, spec.z);
    poleGroup.rotation.set(spec.leanZ, spec.rotY, spec.leanX);
    group.add(poleGroup);

    const mound = setShadow(new THREE.Mesh(poleMoundGeo, mats.dirtPathMat), false, true);
    mound.position.set(0, 0.11, 0);
    poleGroup.add(mound);

    const shaft = setShadow(new THREE.Mesh(poleShaftGeo, mats.utilityPoleMat));
    shaft.position.set(0, poleHeight * 0.5, 0);
    poleGroup.add(shaft);

    for (let s = 0; s < 7; s++) {
      const side = s % 2 === 0 ? 1 : -1;
      const peg = new THREE.Mesh(stepPegGeo, mats.rustedIronMat);
      peg.rotation.z = Math.PI * 0.5;
      peg.position.set(side * 0.17, 2.1 + s * 0.62, 0);
      poleGroup.add(peg);
    }

    const armY = poleHeight - 0.55;
    const arm = setShadow(new THREE.Mesh(crossArmGeo, mats.utilityPoleMat));
    arm.position.set(0, armY, 0.08);
    poleGroup.add(arm);

    for (const bx of [-0.36, 0.36]) {
      const brace = new THREE.Mesh(braceGeo, mats.rustedIronMat);
      brace.position.set(bx, armY - 0.25, 0.08);
      brace.rotation.z = bx < 0 ? -0.78 : 0.78;
      poleGroup.add(brace);
    }

    poleGroup.updateMatrixWorld(true);
    const anchors: THREE.Vector3[] = [];
    for (const ix of [-0.78, 0, 0.78]) {
      const ins = new THREE.Mesh(insulatorBaseGeo, mats.ceramicInsulatorMat);
      ins.position.set(ix, armY + 0.12, 0.08);
      poleGroup.add(ins);

      const rib = new THREE.Mesh(insulatorRibGeo, mats.ceramicInsulatorMat);
      rib.position.set(ix, armY + 0.13, 0.08);
      poleGroup.add(rib);

      const worldAnchor = new THREE.Vector3(ix, armY + 0.19, 0.08).applyMatrix4(poleGroup.matrixWorld);
      anchors.push(worldAnchor);
    }
    insulatorWorldAnchors.push(anchors);

    if (spec.hasTransformer) {
      const drum = setShadow(new THREE.Mesh(xformerDrumGeo, mats.rustedIronMat));
      drum.position.set(-0.34, armY - 1.15, -0.02);
      poleGroup.add(drum);
      const bracket = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.08, 0.14)),
        mats.darkSteelMat
      );
      bracket.position.set(-0.16, armY - 1.15, 0);
      poleGroup.add(bracket);
      for (const bx of [-0.42, -0.26]) {
        const bush = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.03, 0.035, 0.16, 6)),
          mats.ceramicInsulatorMat
        );
        bush.position.set(bx, armY - 0.76, -0.02);
        poleGroup.add(bush);
      }
    }

    if (spec.hasStreetLamp) {
      // Point lamp arm back toward yard & walkway (-Z / center)
      const inwardDir = spec.x < 0 ? 1 : -1;
      const lampCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, armY - 1.75, 0),
        new THREE.Vector3(inwardDir * 0.28, armY - 1.48, -0.45),
        new THREE.Vector3(inwardDir * 0.52, armY - 1.42, -1.05),
        new THREE.Vector3(inwardDir * 0.58, armY - 1.56, -1.25),
      ]);
      const armTube = setShadow(
        new THREE.Mesh(trackGeo(new THREE.TubeGeometry(lampCurve, 10, 0.032, 6, false)), mats.rustedIronMat)
      );
      poleGroup.add(armTube);

      const hood = setShadow(
        new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.24, 0.14, 10, 1, true)), mats.darkSteelMat)
      );
      hood.position.set(inwardDir * 0.58, armY - 1.6, -1.25);
      poleGroup.add(hood);

      const bulb = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.075, 8, 6)),
        mats.streetLampBulbMat
      );
      bulb.position.set(inwardDir * 0.58, armY - 1.66, -1.25);
      poleGroup.add(bulb);
      streetLampBulbs.push(bulb);
    }
  }

  const addSaggingWire = (a: THREE.Vector3, b: THREE.Vector3, sag: number, radius = 0.018) => {
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const tube = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(curve, 14, radius, 5, false)),
      mats.cableMat
    );
    group.add(tube);
  };

  const wireSpans: [number, number, number][] = [
    [3, 0, 0.85], // West -> SW Road
    [0, 1, 0.92], // SW Road -> SE Road
    [1, 2, 0.88], // SE Road -> East Woods
    [3, 4, 1.05], // West -> North Back
  ];

  for (const [pA, pB, sag] of wireSpans) {
    for (let w = 0; w < 3; w++) {
      addSaggingWire(insulatorWorldAnchors[pA][w], insulatorWorldAnchors[pB][w], sag + w * 0.06);
    }
  }

  // Service drop cable running from Pole_SE_Road up to house SE corner eave weatherhead
  const houseWeatherhead = new THREE.Vector3(6.05, 5.75, 5.55);
  const weatherheadPipe = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.48, 6)),
    mats.darkSteelMat
  );
  weatherheadPipe.position.set(6.05, 5.62, 5.55);
  weatherheadPipe.rotation.z = -0.35;
  group.add(weatherheadPipe);
  addSaggingWire(insulatorWorldAnchors[1][0], houseWeatherhead, 0.62, 0.015);
  addSaggingWire(
    insulatorWorldAnchors[1][1],
    houseWeatherhead.clone().add(new THREE.Vector3(0, -0.06, -0.08)),
    0.68,
    0.014
  );

  // Snapped dangling power line hanging from Pole_East_Woods swaying gently in the night wind
  const danglePivot = new THREE.Group();
  danglePivot.position.copy(insulatorWorldAnchors[2][2]);
  group.add(danglePivot);
  const snappedCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.35, -1.8, 0.45),
    new THREE.Vector3(-0.55, -4.1, 0.25),
    new THREE.Vector3(-0.42, -5.85, 0.55),
  ]);
  const snappedCable = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(snappedCurve, 12, 0.015, 5, false)),
    mats.cableMat
  );
  danglePivot.add(snappedCable);

  // --- 4. CREEPING VINES ON HOUSE COLUMNS/CORNERS + LEAFY YARD BUSHES + FALLEN LEAVES ---
  const vineStemGeoPaths: THREE.Vector3[][] = [
    [
      new THREE.Vector3(-2.02, GROUND_Y + 0.05, 7.88),
      new THREE.Vector3(-1.88, 0.8, 7.76),
      new THREE.Vector3(-2.03, 1.75, 7.89),
      new THREE.Vector3(-1.89, 2.7, 7.78),
    ],
    [
      new THREE.Vector3(2.02, GROUND_Y + 0.05, 7.88),
      new THREE.Vector3(1.88, 1.0, 7.75),
      new THREE.Vector3(2.01, 2.05, 7.9),
      new THREE.Vector3(1.9, 2.8, 7.78),
    ],
    [
      new THREE.Vector3(-6.12, GROUND_Y + 0.05, 5.74),
      new THREE.Vector3(-6.14, 1.4, 5.55),
      new THREE.Vector3(-6.04, 2.9, 5.74),
      new THREE.Vector3(-6.14, 4.4, 5.62),
    ],
    [
      new THREE.Vector3(6.12, GROUND_Y + 0.05, 5.74),
      new THREE.Vector3(6.02, 1.2, 5.74),
      new THREE.Vector3(6.14, 2.6, 5.52),
      new THREE.Vector3(6.06, 4.1, 5.74),
    ],
  ];

  const vineLeafSpots: THREE.Vector3[] = [];
  for (const pts of vineStemGeoPaths) {
    const vCurve = new THREE.CatmullRomCurve3(pts);
    const vineMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(vCurve, 16, 0.022, 5, false)),
      mats.barkMat
    );
    group.add(vineMesh);
    for (let k = 1; k <= 14; k++) {
      vineLeafSpots.push(vCurve.getPoint(k / 15));
    }
  }

  // Leaf-spray bushes & climbing vine foliage
  const bushTufts = 76;
  const totalFoliageCount = bushTufts + vineLeafSpots.length;
  const bushIM = new THREE.InstancedMesh(leafSprayGeo, mats.leafSprayMat, totalFoliageCount);
  bushIM.castShadow = true;
  bushIM.receiveShadow = true;

  let fIdx = 0;
  for (let b = 0; b < bushTufts; b++) {
    let bx = 0;
    let bz = 0;
    if (b < 20) {
      const side = b % 4;
      if (side === 0) {
        bx = -5.8 + rng() * 3.4;
        bz = 5.95 + rng() * 0.45;
      } else if (side === 1) {
        bx = 2.4 + rng() * 3.4;
        bz = 5.95 + rng() * 0.45;
      } else if (side === 2) {
        bx = -6.35 - rng() * 0.55;
        bz = -5.2 + rng() * 10.4;
      } else {
        bx = 6.35 + rng() * 0.55;
        bz = -5.2 + rng() * 10.4;
      }
    } else {
      const ang = rng() * Math.PI * 2;
      const dist = 7.2 + rng() * 5.8;
      bx = Math.max(-12.0, Math.min(7.2, Math.cos(ang) * dist));
      bz = Math.max(-7.2, Math.min(13.6, Math.sin(ang) * dist));
      if (Math.abs(bx) < 2.2 && bz > 5.5) bx += bx < 0 ? -2.4 : 2.4;
    }
    const sc = 0.72 + rng() * 0.95;
    _dummy.position.set(bx, GROUND_Y + sc * 0.28, bz);
    _dummy.rotation.set(rng() * 0.35, rng() * Math.PI * 2, rng() * 0.35);
    _dummy.scale.set(sc * 1.15, sc * 0.85, sc * 1.15);
    _dummy.updateMatrix();
    bushIM.setMatrixAt(fIdx, _dummy.matrix);
    _color.setHex(leafPalette[b % leafPalette.length]);
    bushIM.setColorAt(fIdx, _color);
    fIdx++;
  }

  for (let v = 0; v < vineLeafSpots.length; v++) {
    const vp = vineLeafSpots[v];
    _dummy.position.set(
      vp.x + (rng() - 0.5) * 0.14,
      vp.y + (rng() - 0.5) * 0.08,
      vp.z + (rng() - 0.5) * 0.14
    );
    _dummy.rotation.set(rng() * 1.4, rng() * Math.PI * 2, rng() * 1.4);
    const sc = 0.26 + rng() * 0.16;
    _dummy.scale.set(sc, sc * 0.8, sc);
    _dummy.updateMatrix();
    bushIM.setMatrixAt(fIdx, _dummy.matrix);
    _color.setHex(leafPalette[(v + 1) % leafPalette.length]);
    bushIM.setColorAt(fIdx, _color);
    fIdx++;
  }
  bushIM.computeBoundingSphere();
  group.add(bushIM);

  // Scattered Fallen Dry Leaves across yard earth & porch concrete (420 leaves)
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.09);
  leafShape.quadraticCurveTo(0.055, -0.02, 0.032, 0.05);
  leafShape.lineTo(0, 0.1);
  leafShape.lineTo(-0.032, 0.05);
  leafShape.quadraticCurveTo(-0.055, -0.02, 0, -0.09);
  const singleLeafGeo = trackGeo(new THREE.ShapeGeometry(leafShape));
  singleLeafGeo.rotateX(-Math.PI * 0.5);

  const groundLeafCount = 420;
  const fallenLeafIM = new THREE.InstancedMesh(singleLeafGeo, mats.fallenLeafMat, groundLeafCount);
  fallenLeafIM.receiveShadow = true;

  const deadLeafPalette = [0x6e4726, 0x54381f, 0x7a4e26, 0x3b3320, 0x855a2c, 0x2f251b];
  for (let l = 0; l < groundLeafCount; l++) {
    let lx = 0;
    let lz = 0;
    let ly = GROUND_Y + 0.028 + rng() * 0.015;

    if (l < 42) {
      lx = (rng() - 0.5) * 4.0;
      lz = 5.75 + rng() * 2.1;
      ly = 0.022 + rng() * 0.008;
    } else if (l < 150) {
      // Concentrated front yard & fence/pole litter so it pops in exterior shots
      lx = (rng() - 0.5) * 14.0;
      lz = 6.2 + rng() * 7.6;
    } else {
      const ang = rng() * Math.PI * 2;
      const dist = 6.2 + rng() * 6.5;
      lx = Math.max(-12.5, Math.min(7.4, Math.cos(ang) * dist));
      lz = Math.max(-7.4, Math.min(13.8, Math.sin(ang) * dist));
      if (Math.abs(lx) < 6.1 && Math.abs(lz) < 5.7) {
        lz = lz < 0 ? -6.3 - rng() * 1.1 : 6.1 + rng() * 4.5;
      }
    }

    const sc = 1.05 + rng() * 1.25;
    _dummy.position.set(lx, ly, lz);
    _dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
    _dummy.scale.set(sc, 1, sc);
    _dummy.updateMatrix();
    fallenLeafIM.setMatrixAt(l, _dummy.matrix);
    _color.setHex(deadLeafPalette[l % deadLeafPalette.length]);
    fallenLeafIM.setColorAt(l, _color);
  }
  fallenLeafIM.computeBoundingSphere();
  group.add(fallenLeafIM);

  // Drifting night leaves gently swirling in the wind around porch & yard
  const driftingCount = 28;
  const driftingLeaves: DriftingLeaf[] = [];
  const driftingIM = new THREE.InstancedMesh(singleLeafGeo, mats.fallenLeafMat, driftingCount);
  driftingIM.frustumCulled = false;

  for (let d = 0; d < driftingCount; d++) {
    const leaf: DriftingLeaf = {
      baseX: (rng() - 0.5) * 18,
      baseY: 0.4 + rng() * 4.8,
      baseZ: 6.2 + rng() * 7.2,
      phase: rng() * Math.PI * 2,
      speed: 0.35 + rng() * 0.45,
      swayRadius: 0.6 + rng() * 1.2,
      rotSpeed: (rng() - 0.5) * 2.6,
    };
    if (d % 3 === 0) {
      leaf.baseZ = -7.5 - rng() * 5.0;
    }
    driftingLeaves.push(leaf);
    _color.setHex(deadLeafPalette[d % deadLeafPalette.length]);
    driftingIM.setColorAt(d, _color);
  }
  driftingIM.computeBoundingSphere();
  group.add(driftingIM);

  return {
    group,
    setOuterWoodsVisible: (visible: boolean) => {
      outerWoodsGroup.visible = visible;
    },
    update: (elapsed: number, flicker: boolean) => {
      danglePivot.rotation.z = Math.sin(elapsed * 1.35) * 0.08 + Math.cos(elapsed * 2.2) * 0.03;
      danglePivot.rotation.x = Math.cos(elapsed * 1.05) * 0.04;

      if (flicker && streetLampBulbs.length > 0) {
        const wave = Math.sin(elapsed * 29.0) * 0.45 + Math.cos(elapsed * 43.0) * 0.4;
        mats.streetLampBulbMat.emissiveIntensity = wave < -0.25 ? 0.25 : 2.8;
      } else {
        mats.streetLampBulbMat.emissiveIntensity = 2.5;
      }

      for (let i = 0; i < driftingLeaves.length; i++) {
        const lf = driftingLeaves[i];
        const cycle = (elapsed * lf.speed + lf.phase) % 6.0;
        const fallFrac = cycle / 6.0;
        const y = lf.baseY * (1.0 - fallFrac) + 0.12;
        const x = lf.baseX + Math.sin(elapsed * 1.2 + lf.phase) * lf.swayRadius;
        const z = lf.baseZ + Math.cos(elapsed * 0.9 + lf.phase) * (lf.swayRadius * 0.7);
        _dummy.position.set(x, y, z);
        _dummy.rotation.set(
          Math.sin(elapsed * 2.4 + lf.phase) * 0.8,
          elapsed * lf.rotSpeed,
          Math.cos(elapsed * 2.1 + lf.phase) * 0.7
        );
        _dummy.scale.set(1.35, 1.35, 1.35);
        _dummy.updateMatrix();
        driftingIM.setMatrixAt(i, _dummy.matrix);
      }
      driftingIM.instanceMatrix.needsUpdate = true;
    },
  };
}
