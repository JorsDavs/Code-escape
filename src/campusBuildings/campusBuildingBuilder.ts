import * as THREE from 'three';
import { mergeStaticMeshesByMaterial } from '../utils/meshBatcher';
import {
  COMPUTER_LAB_LAYOUT,
  EXTRA_CAMPUS_LOTS,
  ExtraCampusLotSpec,
  FIVE_ROOM_BUILDING_PLANS,
  FiveRoomBuildingPlan,
  FiveRoomExtraKey,
  getSchoolCabinetsForLot,
  getTwoStoryStairSpec,
  GYMNASIUM_LAYOUT,
  RoomZoneSpec,
  SchoolCabinetLocalSpec,
  TwoStoryStairSpec,
} from './campusBuildingLayout';
import { CampusBuildingMaterials, createCampusBuildingMaterials } from './campusBuildingMaterials';
import { evaluateFlickerChannel } from '../lighting/flickerPattern';

export interface ExtraCampusBuildingsRig {
  group: THREE.Group;
  exportGroup: THREE.Group;
  triangleCount: number;
  setCutaway: (cutaway: boolean) => void;
  update: (
    elapsed: number,
    flicker: boolean,
    isNight?: boolean,
    focusX?: number,
    focusZ?: number
  ) => void;
  dispose: () => void;
}

function countTriangles(root: THREE.Object3D): number {
  let tris = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) {
      const g = obj.geometry;
      const base = g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
      const inst = obj instanceof THREE.InstancedMesh ? obj.count : 1;
      tris += Math.round(base * inst);
    }
  });
  return tris;
}

export function buildExtraCampusBuildings(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): ExtraCampusBuildingsRig {
  const mats: CampusBuildingMaterials = createCampusBuildingMaterials(maxAnisotropy, isSoftwareGl);
  const geometries: THREE.BufferGeometry[] = [];
  const roofGroups: THREE.Group[] = [];
  const interiorLightNodes: { worldX: number; worldY: number; worldZ: number; channel: number }[] = [];
  const registerCeilingLight = (
    lot: ExtraCampusLotSpec,
    lx: number,
    ly: number,
    lz: number,
    channel: number
  ) => {
    const cosY = Math.cos(lot.rotY);
    const sinY = Math.sin(lot.rotY);
    interiorLightNodes.push({
      worldX: lot.x + lx * cosY + lz * sinY,
      worldY: ly,
      worldZ: lot.z - lx * sinY + lz * cosY,
      channel: ((channel % 4) + 4) % 4,
    });
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const makeRoofGroup = (parent: THREE.Object3D): THREE.Group => {
    const rg = new THREE.Group();
    rg.name = `${parent.name || 'Building'}_CutawayCap`;
    parent.add(rg);
    roofGroups.push(rg);
    return rg;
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

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    cast = true
  ) => {
    const m = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat), cast, true);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  const addWindowGrid = (
    parent: THREE.Object3D,
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    cols: number,
    rows: number,
    frameMat: THREE.Material
  ) => {
    const glass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mats.glassMat);
    glass.position.set(cx, cy, cz);
    parent.add(glass);

    for (let r = 0; r <= rows; r++) {
      const py = cy - h * 0.5 + (h * r) / rows;
      addBox(parent, w, 0.06, 0.08, cx, py, cz + 0.01, frameMat, false);
    }
    for (let c = 0; c <= cols; c++) {
      const px = cx - w * 0.5 + (w * c) / cols;
      addBox(parent, 0.06, h, 0.08, px, cy, cz + 0.01, frameMat, false);
    }
  };

  const addRearWindowGrid = (
    parent: THREE.Object3D,
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    cols: number,
    rows: number,
    frameMat: THREE.Material
  ) => {
    const rearwg = new THREE.Group();
    rearwg.position.set(cx, cy, cz);
    rearwg.rotation.y = Math.PI;
    parent.add(rearwg);
    addWindowGrid(rearwg, 0, 0, 0, w, h, cols, rows, frameMat);
  };

  const sharedVineLeafGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.14, 0.06));
  const sharedBarrelGeo = trackGeo(new THREE.CylinderGeometry(0.27, 0.28, 0.78, 10));
  const sharedBloodDiscGeo = trackGeo(new THREE.CircleGeometry(1, 14));

  const addInteriorBloodPuddle = (
    parent: THREE.Object3D,
    x: number,
    baseY: number,
    z: number,
    rx: number,
    rz: number,
    yaw = 0
  ) => {
    const bg = new THREE.Group();
    bg.position.set(x, baseY + 0.048, z);
    bg.rotation.y = yaw;
    parent.add(bg);

    const main = new THREE.Mesh(sharedBloodDiscGeo, mats.bloodPuddleMat);
    main.rotation.x = -Math.PI / 2;
    main.scale.set(rx, rz, 1);
    bg.add(main);

    const drip1 = new THREE.Mesh(sharedBloodDiscGeo, mats.bloodPuddleMat);
    drip1.position.set(rx * 0.85, 0.001, rz * 0.45);
    drip1.rotation.x = -Math.PI / 2;
    drip1.scale.set(rx * 0.34, rz * 0.28, 1);
    bg.add(drip1);

    const drip2 = new THREE.Mesh(sharedBloodDiscGeo, mats.bloodPuddleMat);
    drip2.position.set(-rx * 0.68, 0.001, -rz * 0.62);
    drip2.rotation.x = -Math.PI / 2;
    drip2.scale.set(rx * 0.24, rz * 0.22, 1);
    bg.add(drip2);
  };

  const addSchoolHideCabinet = (
    parent: THREE.Object3D,
    cab: SchoolCabinetLocalSpec,
    cyBase: number
  ) => {
    const cg = new THREE.Group();
    cg.position.set(cab.lx, cyBase, cab.lz);
    cg.rotation.y = cab.faceDirX === -1 ? Math.PI : 0;
    parent.add(cg);

    const bodyMat = cab.steel ? mats.cabinetSteelMat : mats.cabinetWoodMat;
    const trimMat = cab.steel ? mats.darkSteelMat : mats.darkBrownMat;

    // Hollow interior shell so player hiding inside at center can peer out front peek slit
    addBox(cg, 0.05, 2.02, 0.88, -0.245, 1.01, 0, bodyMat); // Back
    addBox(cg, 0.5, 2.02, 0.05, -0.02, 1.01, -0.415, bodyMat); // Left side
    addBox(cg, 0.5, 2.02, 0.05, -0.02, 1.01, 0.415, bodyMat); // Right side
    addBox(cg, 0.54, 0.06, 0.88, 0, 0.03, 0, trimMat, false); // Base plinth
    addBox(cg, 0.54, 0.06, 0.88, 0, 1.99, 0, trimMat, false); // Top crown

    // Front double doors leaving a narrow vertical horror peek slit around z=0, y=1.12..1.72
    addBox(cg, 0.05, 0.22, 0.88, 0.245, 1.88, 0, trimMat, false);
    addBox(cg, 0.05, 0.26, 0.88, 0.245, 0.16, 0, trimMat, false);
    addBox(cg, 0.045, 1.52, 0.35, 0.245, 1.02, -0.22, bodyMat);
    addBox(cg, 0.045, 1.52, 0.35, 0.245, 1.02, 0.22, bodyMat);

    // Louver vent slats + rusted handles on both cabinet doors
    for (const zDoor of [-0.22, 0.22]) {
      for (const vy of [1.56, 1.65]) {
        addBox(cg, 0.055, 0.028, 0.24, 0.25, vy, zDoor, trimMat, false);
      }
      addBox(
        cg,
        0.04,
        0.18,
        0.03,
        0.275,
        1.02,
        zDoor < 0 ? -0.08 : 0.08,
        mats.flagPoleMat,
        false
      );
    }
  };

  const addSideTableWithChair = (
    parent: THREE.Object3D,
    x: number,
    baseY: number,
    z: number,
    sideSign: 1 | -1,
    tippedChair = false
  ) => {
    // Narrow wooden study/faculty table (0.56w x 0.74h x 1.12d) tucked beside partition wall
    addBox(parent, 0.58, 0.06, 1.12, x, baseY + 0.72, z, mats.deskWoodMat);
    for (const lz of [-0.46, 0.46]) {
      addBox(parent, 0.5, 0.7, 0.055, x, baseY + 0.35, z + lz, mats.darkBrownMat);
    }
    // Scattered dusty book/paper sheet on top
    addBox(parent, 0.24, 0.035, 0.3, x - sideSign * 0.06, baseY + 0.77, z - 0.18, mats.bedLinenMat, false);

    // Matching student/faculty chair tucked alongside (some knocked over for horror vibe)
    const cg = new THREE.Group();
    cg.position.set(x + sideSign * 0.46, baseY, z + (tippedChair ? 0.16 : 0));
    if (tippedChair) {
      cg.rotation.z = sideSign * 1.18;
      cg.rotation.y = 0.42;
      cg.position.y = baseY + 0.2;
    }
    parent.add(cg);
    addBox(cg, 0.38, 0.05, 0.38, 0, 0.42, 0, mats.chairTealMat, false);
    addBox(cg, 0.05, 0.38, 0.36, sideSign * 0.17, 0.62, 0, mats.chairTealMat, false);
    addBox(cg, 0.34, 0.4, 0.05, 0, 0.2, -0.15, mats.darkSteelMat, false);
    addBox(cg, 0.34, 0.4, 0.05, 0, 0.2, 0.15, mats.darkSteelMat, false);
  };

  const addBoardedPlanks = (
    parent: THREE.Object3D,
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    rotY = 0
  ) => {
    const bg = new THREE.Group();
    bg.position.set(cx, cy, cz);
    bg.rotation.y = rotY;
    parent.add(bg);
    const plankLen = Math.min(w + 0.18, 3.2);
    const angles = [0.22, -0.18, 0.09];
    const yOffs = [h * 0.24, -h * 0.04, -h * 0.28];
    for (let i = 0; i < 3; i++) {
      const p = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(plankLen, 0.15, 0.045)), mats.boardedPlankMat),
        true,
        false
      );
      p.position.set((i % 2 === 0 ? 1 : -1) * 0.04, yOffs[i], 0.065 + (i % 2) * 0.03);
      p.rotation.z = angles[i];
      bg.add(p);
    }
  };

  const addEerieWindowPane = (
    parent: THREE.Object3D,
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    rotY = 0
  ) => {
    const pane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w * 0.92, h * 0.9)), mats.eerieGlowWindowMat);
    pane.position.set(cx, cy, cz);
    pane.rotation.y = rotY;
    parent.add(pane);
  };

  const addCreepingVines = (
    parent: THREE.Object3D,
    x: number,
    baseY: number,
    z: number,
    height: number,
    spreadDir = 1
  ) => {
    const vg = new THREE.Group();
    vg.position.set(x, baseY, z);
    parent.add(vg);
    const segs = 4;
    const segH = height / segs;
    for (let s = 0; s < segs; s++) {
      const stem = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.065, segH * 1.1, 0.065)),
        mats.vineMat
      );
      stem.position.set(spreadDir * Math.sin(s * 1.1) * 0.14, segH * (s + 0.5), 0.03);
      stem.rotation.z = spreadDir * (s % 2 === 0 ? 0.18 : -0.14);
      vg.add(stem);

      for (let l = 0; l < 2; l++) {
        const leaf = new THREE.Mesh(sharedVineLeafGeo, mats.vineMat);
        leaf.position.set(
          stem.position.x + (l === 0 ? -0.14 : 0.14),
          segH * (s + 0.35 + l * 0.4),
          0.05
        );
        leaf.rotation.z = l === 0 ? 0.4 : -0.4;
        vg.add(leaf);
      }
    }
  };

  const addRustedSideBarrel = (parent: THREE.Object3D, x: number, z: number, tilt = 0) => {
    const b = setShadow(new THREE.Mesh(sharedBarrelGeo, mats.rustedBarrelMat));
    b.position.set(x, 0.39, z);
    b.rotation.z = tilt;
    parent.add(b);
  };

  const addFrontPicketFence = (
    parent: THREE.Object3D,
    width: number,
    zPos: number,
    gateGap = 2.6,
    gateCenterX = 0
  ) => {
    const hw = width * 0.5;
    const gateMin = gateCenterX - gateGap * 0.5;
    const gateMax = gateCenterX + gateGap * 0.5;
    const leftSegW = Math.max(0.4, gateMin + hw);
    const rightSegW = Math.max(0.4, hw - gateMax);
    const leftCx = -hw + leftSegW * 0.5;
    const rightCx = gateMax + rightSegW * 0.5;

    // Left & right low concrete curb walls + brick piers
    addBox(parent, leftSegW, 0.55, 0.18, leftCx, 0.275, zPos, mats.creamWallMat);
    addBox(parent, rightSegW, 0.55, 0.18, rightCx, 0.275, zPos, mats.creamWallMat);

    // Top & mid white metal fence rails
    for (const ry of [0.68, 1.15]) {
      addBox(parent, leftSegW, 0.035, 0.035, leftCx, ry, zPos, mats.whiteTrimMat, false);
      addBox(parent, rightSegW, 0.035, 0.035, rightCx, ry, zPos, mats.whiteTrimMat, false);
    }

    // Instanced pickets
    const picketXs: number[] = [];
    for (let x = -hw + 0.35; x <= gateMin - 0.25; x += 0.38) picketXs.push(x);
    for (let x = gateMax + 0.25; x <= hw - 0.35; x += 0.38) picketXs.push(x);
    const picketGeo = trackGeo(new THREE.BoxGeometry(0.035, 0.68, 0.035));
    const inst = new THREE.InstancedMesh(picketGeo, mats.whiteTrimMat, picketXs.length);
    const dummy = new THREE.Object3D();
    picketXs.forEach((px, i) => {
      dummy.position.set(px, 0.89, zPos);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    parent.add(inst);

    // Brown masonry pillars along fence
    const pillarXs = Array.from(
      new Set([-hw, (-hw + gateMin) * 0.5, gateMin, gateMax, (gateMax + hw) * 0.5, hw])
    );
    for (const px of pillarXs) {
      addBox(parent, 0.34, 1.32, 0.34, px, 0.66, zPos, mats.darkBrownMat);
      addBox(parent, 0.4, 0.09, 0.4, px, 1.35, zPos, mats.tanPierMat, false);
    }
  };

  const addClosedDoorUnit = (
    parent: THREE.Object3D,
    x: number,
    baseY: number,
    z: number,
    w = 1.0,
    h = 2.15,
    frameMat: THREE.Material = mats.darkBrownMat
  ) => {
    // Outer doorway frame jambs & header + dark wood leaf + glass vision lite + silver handle
    addBox(parent, w + 0.14, h + 0.08, 0.16, x, baseY + h * 0.5 + 0.04, z, frameMat);
    addBox(parent, w - 0.08, h - 0.06, 0.12, x, baseY + h * 0.5, z + 0.03, mats.stonePierMat);
    addBox(parent, w * 0.44, h * 0.28, 0.04, x, baseY + h * 0.68, z + 0.085, mats.glassMat, false);
    addBox(parent, 0.05, 0.22, 0.06, x + w * 0.3, baseY + 1.02, z + 0.1, mats.flagPoleMat, false);
  };

  const addEntranceDoorPortal = (
    parent: THREE.Object3D,
    doorX: number,
    baseY: number,
    frontZ: number,
    doorW = 2.4,
    doorH = 2.35,
    frameMat: THREE.Material = mats.darkBrownMat,
    style: 'glass' | 'wood' = 'glass'
  ) => {
    // Outer frame jambs, header lintel, & threshold sill
    addBox(parent, 0.14, doorH, 0.34, doorX - doorW * 0.5 - 0.04, baseY + doorH * 0.5, frontZ, frameMat);
    addBox(parent, 0.14, doorH, 0.34, doorX + doorW * 0.5 + 0.04, baseY + doorH * 0.5, frontZ, frameMat);
    addBox(parent, doorW + 0.22, 0.14, 0.36, doorX, baseY + doorH + 0.07, frontZ, frameMat);
    addBox(parent, doorW + 0.45, 0.06, 0.52, doorX, baseY + 0.03, frontZ + 0.14, mats.concreteMat, false);

    // Twin ajar open entrance doors swung inward so the portal looks visibly open & walkable!
    const leafW = doorW * 0.44;
    const leafH = doorH - 0.08;
    for (const dir of [-1, 1] as const) {
      const hinge = new THREE.Group();
      hinge.position.set(doorX + dir * (doorW * 0.5 - 0.02), baseY, frontZ);
      hinge.rotation.y = dir * 1.08; // ~62 deg open inward
      parent.add(hinge);

      const leafCx = -dir * leafW * 0.5;
      if (style === 'glass') {
        addBox(hinge, leafW, 0.12, 0.08, leafCx, 0.06, 0, frameMat, false);
        addBox(hinge, leafW, 0.12, 0.08, leafCx, leafH - 0.06, 0, frameMat, false);
        addBox(hinge, 0.09, leafH, 0.08, -dir * (leafW - 0.045), leafH * 0.5, 0, frameMat, false);
        addBox(hinge, 0.09, leafH, 0.08, -dir * 0.045, leafH * 0.5, 0, frameMat, false);
        const glassPane = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(leafW - 0.18, leafH - 0.24, 0.03)),
          mats.glassMat
        );
        glassPane.position.set(leafCx, leafH * 0.5, 0);
        hinge.add(glassPane);
      } else {
        addBox(hinge, leafW, leafH, 0.08, leafCx, leafH * 0.5, 0, frameMat, false);
        const lite = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(leafW * 0.52, leafH * 0.34, 0.09)),
          mats.glassMat
        );
        lite.position.set(leafCx, leafH * 0.66, 0);
        hinge.add(lite);
      }

      // Metallic silver push-bar handle on both sides of door leaf
      addBox(
        hinge,
        0.045,
        0.48,
        0.13,
        -dir * (leafW - 0.14),
        1.05,
        0,
        mats.flagPoleMat,
        false
      );
    }
  };

  const addHollowHall = (
    parent: THREE.Object3D,
    opts: {
      w: number;
      h: number;
      d: number;
      cx: number;
      cyBase: number;
      cz: number;
      wallMat: THREE.Material;
      doorX?: number;
      doorW?: number;
      doorH?: number;
      openFront?: boolean;
      openWest?: boolean;
      openEast?: boolean;
      ceilingMat?: THREE.Material;
      ceilingParent?: THREE.Object3D;
      skipDefaultDesk?: boolean;
      skipCeiling?: boolean;
      skipFloor?: boolean;
    }
  ) => {
    const {
      w,
      h,
      d,
      cx,
      cyBase,
      cz,
      wallMat,
      doorX = cx,
      doorW = 2.4,
      doorH = 2.35,
      openFront = true,
      openWest = false,
      openEast = false,
      ceilingMat,
      ceilingParent,
      skipDefaultDesk = false,
      skipCeiling = false,
      skipFloor = false,
    } = opts;
    const thick = 0.28;
    const midY = cyBase + h * 0.5;

    // Interior concrete floor & ceiling deck
    if (!skipFloor) {
      addBox(parent, w - 0.12, 0.04, d - 0.12, cx, cyBase + 0.02, cz, mats.concreteMat, false);
    }
    if (!skipCeiling) {
      addBox(ceilingParent ?? parent, w, 0.22, d, cx, cyBase + h - 0.11, cz, ceilingMat ?? wallMat);
    }

    // Back wall
    addBox(parent, w, h, thick, cx, midY, cz - d * 0.5 + thick * 0.5, wallMat);

    // West & East walls (optionally open to connect multi-wing halls)
    if (!openWest) {
      addBox(parent, thick, h, d, cx - w * 0.5 + thick * 0.5, midY, cz, wallMat);
    }
    if (!openEast) {
      addBox(parent, thick, h, d, cx + w * 0.5 - thick * 0.5, midY, cz, wallMat);
    }

    // Front wall split cleanly around open doorway + header above doorway
    const frontZ = cz + d * 0.5 - thick * 0.5;
    if (!openFront) {
      addBox(parent, w, h, thick, cx, midY, frontZ, wallMat);
    } else {
      const minX = cx - w * 0.5;
      const maxX = cx + w * 0.5;
      const gapL = Math.max(minX, doorX - doorW * 0.5);
      const gapR = Math.min(maxX, doorX + doorW * 0.5);

      if (gapL - minX > 0.1) {
        addBox(parent, gapL - minX, h, thick, (minX + gapL) * 0.5, midY, frontZ, wallMat);
      }
      if (maxX - gapR > 0.1) {
        addBox(parent, maxX - gapR, h, thick, (gapR + maxX) * 0.5, midY, frontZ, wallMat);
      }
      if (h - doorH > 0.1 && gapR - gapL > 0.1) {
        addBox(
          parent,
          gapR - gapL,
          h - doorH,
          thick,
          (gapL + gapR) * 0.5,
          cyBase + doorH + (h - doorH) * 0.5,
          frontZ,
          wallMat
        );
      }
    }

    if (!skipDefaultDesk) {
      // Simple interior desk/counter near back wall so interior looks furnished when walking inside
      addBox(parent, Math.min(4.2, w * 0.34), 0.85, 0.8, cx, cyBase + 0.425, cz - d * 0.24, mats.darkBrownMat);
      addBox(
        parent,
        Math.min(4.2, w * 0.34) + 0.12,
        0.08,
        0.9,
        cx,
        cyBase + 0.88,
        cz - d * 0.24,
        mats.tanPierMat,
        false
      );
    }

    return frontZ;
  };

  const buildFiveRoomInterior = (
    parent: THREE.Object3D,
    lot: ExtraCampusLotSpec,
    plan: FiveRoomBuildingPlan,
    roofGroup: THREE.Object3D,
    cyBase: number,
    wallH: number,
    wallMat: THREE.Material,
    floor: 0 | 1 = 0,
    stairSpec: TwoStoryStairSpec | null = null
  ) => {
    const partThick = 0.18;
    const doorH = 2.24;
    const midY = cyBase + wallH * 0.5;

    const addSegmentedWall = (
      z: number,
      openings: { cx: number; w: number; plaqueTitle: string; plaqueSub: string }[],
      plaqueFace: 'south' | 'north'
    ) => {
      const sorted = [...openings].sort((a, b) => a.cx - b.cx);
      let cursor = plan.minX + 0.24;
      const limitX = plan.maxX - 0.24;
      for (const op of sorted) {
        const gL = op.cx - op.w * 0.5;
        const gR = op.cx + op.w * 0.5;
        if (gL > cursor + 0.06) {
          addBox(parent, gL - cursor, wallH, partThick, (cursor + gL) * 0.5, midY, z, wallMat);
        }
        if (wallH - doorH > 0.1) {
          addBox(
            parent,
            op.w,
            wallH - doorH,
            partThick,
            op.cx,
            cyBase + doorH + (wallH - doorH) * 0.5,
            z,
            wallMat
          );
        }
        // Dark-brown doorway trim & jambs
        addBox(parent, 0.09, doorH, 0.24, gL + 0.04, cyBase + doorH * 0.5, z, mats.darkBrownMat, false);
        addBox(parent, 0.09, doorH, 0.24, gR - 0.04, cyBase + doorH * 0.5, z, mats.darkBrownMat, false);
        addBox(parent, op.w + 0.1, 0.09, 0.24, op.cx, cyBase + doorH + 0.04, z, mats.darkBrownMat, false);

        // Room nameplate plaque visible from the hallway & inside room
        const pMat = mats.getRoomPlaqueMat(op.plaqueTitle, op.plaqueSub);
        const pFront = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.06, 0.38)), pMat);
        pFront.position.set(op.cx, cyBase + Math.min(wallH - 0.34, 2.52), z + (plaqueFace === 'south' ? 0.11 : -0.11));
        pFront.rotation.y = plaqueFace === 'south' ? 0 : Math.PI;
        parent.add(pFront);

        const pBack = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.06, 0.38)), pMat);
        pBack.position.set(op.cx, cyBase + Math.min(wallH - 0.34, 2.52), z + (plaqueFace === 'south' ? -0.11 : 0.11));
        pBack.rotation.y = plaqueFace === 'south' ? Math.PI : 0;
        parent.add(pBack);

        cursor = Math.max(cursor, gR);
      }
      if (limitX > cursor + 0.06) {
        addBox(parent, limitX - cursor, wallH, partThick, (cursor + limitX) * 0.5, midY, z, wallMat);
      }
    };

    addSegmentedWall(
      plan.hallFrontZ,
      plan.rooms.slice(0, 3).map((r) => ({
        cx: r.doorX,
        w: r.doorW,
        plaqueTitle: r.plaqueTitle,
        plaqueSub: r.plaqueSub,
      })),
      'north'
    );
    addSegmentedWall(
      plan.hallBackZ,
      plan.rooms.slice(3, 5).map((r) => ({
        cx: r.doorX,
        w: r.doorW,
        plaqueTitle: r.plaqueTitle,
        plaqueSub: r.plaqueSub,
      })),
      'south'
    );

    // Cross dividers between front 3 rooms & back 2 rooms
    const frontRowD = plan.frontZ - plan.hallFrontZ;
    const frontRowCz = (plan.hallFrontZ + plan.frontZ) * 0.5;
    for (const dx of plan.frontDividersX) {
      addBox(parent, partThick, wallH, frontRowD, dx, midY, frontRowCz, wallMat);
    }
    const backRowD = plan.hallBackZ - plan.backZ;
    const backRowCz = (plan.backZ + plan.hallBackZ) * 0.5;
    addBox(parent, partThick, wallH, backRowD, plan.backDividerX, midY, backRowCz, wallMat);

    // Ceiling fluorescent light panels inside roofGroup (so Cutaway reveals clean interiors) with staggered patay-sindi channels
    const hallMidZ = (plan.hallBackZ + plan.hallFrontZ) * 0.5;
    const hallSpan = plan.maxX - plan.minX;
    const lotSeed = Math.abs(Math.round(lot.x * 3 + lot.z * 5)) + floor * 2;
    [plan.minX + hallSpan * 0.28, plan.maxX - hallSpan * 0.28].forEach((hx, idx) => {
      const ch = (lotSeed + idx) % 4;
      addBox(roofGroup, 1.8, 0.05, 0.36, hx, cyBase + wallH - 0.24, hallMidZ, mats.ceilingStripMats[ch], false);
    });
    // Room ceiling fluorescent bars + pooled PointLight nodes (front center + outer wing rooms)
    plan.rooms.forEach((rm, rIdx) => {
      const rx = (rm.minX + rm.maxX) * 0.5;
      const rz = (rm.minZ + rm.maxZ) * 0.5;
      const ch = (lotSeed + rIdx + 1) % 4;
      addBox(roofGroup, 1.5, 0.05, 0.32, rx, cyBase + wallH - 0.24, rz, mats.ceilingStripMats[ch], false);
      if (rIdx === 0 || rIdx === 1 || rIdx === 2 || rIdx === 3) {
        registerCeilingLight(lot, rx, cyBase + wallH - 0.45, rz, ch);
      }
    });

    // Small helper to furnish a compact bay without crossing collider bounds
    const furnishBay = (room: RoomZoneSpec, cx: number, cz: number, bw: number, faceDirZ: 1 | -1) => {
      if (room.kind === 'library') {
        // Tall mahogany bookcase with colored book rows
        addBox(parent, bw, 1.75, 0.44, cx, cyBase + 0.875, cz, mats.darkBrownMat);
        for (const sy of [0.42, 0.88, 1.34]) {
          addBox(parent, bw - 0.18, 0.26, 0.32, cx, cyBase + sy, cz + faceDirZ * 0.08, mats.bookSpineMat, false);
        }
      } else if (room.kind === 'clinic' || room.kind === 'dorm') {
        // Bed / examination table with crisp linen & pillow
        addBox(parent, bw * 0.9, 0.42, 0.62, cx, cyBase + 0.21, cz, mats.darkBrownMat);
        addBox(parent, bw * 0.86, 0.14, 0.58, cx, cyBase + 0.48, cz, mats.bedLinenMat);
        addBox(parent, 0.42, 0.1, 0.36, cx - bw * 0.26, cyBase + 0.58, cz, mats.whiteTrimMat, false);
      } else if (room.kind === 'kitchen') {
        // Stainless steel culinary counter + prep shelf
        addBox(parent, bw, 0.84, 0.56, cx, cyBase + 0.42, cz, mats.stainlessMat);
        addBox(parent, bw + 0.06, 0.06, 0.62, cx, cyBase + 0.87, cz, mats.darkSteelMat);
      } else if (room.kind === 'storage') {
        // Industrial steel shelving + archive boxes
        addBox(parent, bw, 1.75, 0.5, cx, cyBase + 0.875, cz, mats.darkSteelMat);
        for (const bx of [-bw * 0.25, bw * 0.25]) {
          addBox(parent, 0.36, 0.28, 0.34, cx + bx, cyBase + 0.95, cz + faceDirZ * 0.08, mats.tanPierMat, false);
          addBox(parent, 0.34, 0.26, 0.32, cx + bx, cyBase + 1.45, cz + faceDirZ * 0.08, mats.creamWallMat, false);
        }
      } else if (room.kind === 'lab') {
        // Technical workbench + dual monitors & towers
        addBox(parent, bw, 0.06, 0.58, cx, cyBase + 0.74, cz, mats.deskWoodMat);
        addBox(parent, bw - 0.12, 0.7, 0.08, cx, cyBase + 0.35, cz - faceDirZ * 0.2, mats.darkSteelMat);
        const count = bw >= 1.7 ? 2 : 1;
        for (let m = 0; m < count; m++) {
          const mx = count === 1 ? cx : cx + (m === 0 ? -bw * 0.24 : bw * 0.24);
          addBox(parent, 0.46, 0.3, 0.04, mx, cyBase + 0.98, cz, mats.pcTowerMat, false);
          const scr = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.4, 0.24)), mats.monitorScreenMat);
          scr.position.set(mx, cyBase + 0.98, cz + faceDirZ * 0.025);
          if (faceDirZ < 0) scr.rotation.y = Math.PI;
          parent.add(scr);
        }
      } else if (room.kind === 'stage') {
        // Low banquet stage platform & speaking podium
        addBox(parent, bw, 0.28, 0.62, cx, cyBase + 0.14, cz, mats.darkBrownMat);
        addBox(parent, 0.62, 0.82, 0.45, cx, cyBase + 0.69, cz + faceDirZ * 0.06, mats.tanPierMat);
      } else if (room.kind === 'classroom') {
        // Student study desk & chair
        addBox(parent, bw * 0.92, 0.06, 0.52, cx, cyBase + 0.72, cz, mats.deskWoodMat);
        addBox(parent, bw * 0.86, 0.68, 0.06, cx, cyBase + 0.34, cz - faceDirZ * 0.18, mats.darkSteelMat);
        addBox(parent, 0.44, 0.42, 0.42, cx, cyBase + 0.21, cz + faceDirZ * 0.24, mats.chairTealMat);
      } else {
        // Office desk + monitor + cabinet
        addBox(parent, bw * 0.92, 0.07, 0.56, cx, cyBase + 0.74, cz, mats.deskWoodMat);
        addBox(parent, bw * 0.86, 0.7, 0.08, cx, cyBase + 0.35, cz - faceDirZ * 0.2, mats.darkBrownMat);
        addBox(parent, 0.44, 0.28, 0.04, cx, cyBase + 0.96, cz, mats.pcTowerMat, false);
      }
    };

    // Furnish every single one of the 5 rooms inside the building
    for (const r of plan.rooms) {
      const rw = r.maxX - r.minX;
      const rcx = (r.minX + r.maxX) * 0.5;
      const rcz = (r.minZ + r.maxZ) * 0.5;

      // Ceiling light bar in roofGroup
      addBox(roofGroup, Math.min(1.8, rw * 0.45), 0.05, 0.36, rcx, cyBase + wallH - 0.24, rcz, mats.ceilingStripMat, false);

      if (r.wallEdge === 'front-entry') {
        const deskW = Math.min(1.4, Math.max(0.95, rw * 0.28));
        const dcx = r.minX + 0.35 + deskW * 0.5;
        const dcz = r.minZ + 1.0;
        addBox(parent, deskW, 0.82, 0.64, dcx, cyBase + 0.41, dcz, mats.darkBrownMat);
        addBox(parent, deskW + 0.08, 0.06, 0.7, dcx, cyBase + 0.85, dcz, mats.deskWoodMat);
        addBox(parent, 0.42, 0.28, 0.04, dcx, cyBase + 1.05, dcz, mats.pcTowerMat, false);
        // Side wall notice board
        addBox(parent, 0.06, 0.85, 1.2, r.minX + 0.14, cyBase + 1.58, rcz, mats.boardCorkMat, false);
        addInteriorBloodPuddle(parent, rcx + 0.42, cyBase, rcz - 0.18, 0.62, 0.46, 0.35);
      } else if (r.wallEdge === 'front-to-hall') {
        const itemW = Math.min(2.6, rw * 0.44);
        furnishBay(r, rcx, r.maxZ - 0.58, itemW, -1);
        // Extra wooden table + chair tucked against inner side wall (away from doorway & cabinet)
        const tableOnEast = r.id === 'r1';
        const tx = tableOnEast ? r.maxX - 0.44 : r.minX + 0.44;
        addSideTableWithChair(parent, tx, cyBase, rcz - 0.15, tableOnEast ? -1 : 1, r.id === 'r3');
        addInteriorBloodPuddle(
          parent,
          rcx + (r.id === 'r1' ? 0.35 : -0.35),
          cyBase,
          rcz - 0.22,
          0.56,
          0.42,
          r.id === 'r1' ? -0.4 : 0.6
        );
        // Wall whiteboard on side divider (never blocking front windows)
        const boardWallX = r.maxX < lot.doorX ? r.maxX - 0.14 : r.minX + 0.14;
        addBox(parent, 0.06, 0.9, 1.35, boardWallX, cyBase + 1.6, rcz, mats.boardWhiteMat, false);
      } else {
        const wingW = Math.min(2.4, rw * 0.28);
        const isStairRoom = Boolean(stairSpec && r.id === 'r5');
        if (!isStairRoom) {
          furnishBay(r, r.minX + 0.45 + wingW * 0.5, r.minZ + 0.6, wingW, 1);
        }
        furnishBay(r, r.maxX - 0.45 - wingW * 0.5, r.minZ + 0.6, wingW, 1);
        // Extra classroom/study table + chair on opposite wall from hideable locker cabinet
        if (!isStairRoom) {
          const tableOnEast = r.id === 'r4';
          const tx = tableOnEast ? r.maxX - 0.46 : r.minX + 0.46;
          addSideTableWithChair(parent, tx, cyBase, rcz + 0.22, tableOnEast ? -1 : 1, r.id === 'r4');
        }
        addInteriorBloodPuddle(
          parent,
          r.doorX + (r.id === 'r4' ? -0.65 : 0.72),
          cyBase,
          isStairRoom ? rcz + 0.36 : rcz + 0.08,
          0.66,
          0.48,
          r.id === 'r4' ? 0.5 : -0.7
        );
        // Wide rear wall whiteboard / board (offset East in stair rooms so stair stays clear)
        addBox(
          parent,
          isStairRoom ? Math.min(1.9, rw * 0.25) : Math.min(3.0, rw * 0.38),
          0.95,
          0.06,
          isStairRoom ? rcx + rw * 0.22 : rcx,
          cyBase + 1.62,
          r.minZ + 0.28,
          r.kind === 'office' ? mats.boardCorkMat : mats.boardWhiteMat,
          false
        );
      }
    }

    // Hallway blood trails + tall hideable school locker cabinets for this floor
    addInteriorBloodPuddle(parent, plan.minX + 2.3, cyBase, hallMidZ, 0.72, 0.44, 0.25);
    addInteriorBloodPuddle(parent, plan.maxX - 2.4, cyBase, hallMidZ + 0.12, 0.58, 0.38, -0.5);
    for (const cab of getSchoolCabinetsForLot(lot)) {
      if (cab.floor === floor) {
        addSchoolHideCabinet(parent, cab, cyBase);
      }
    }
  };

  const buildTwoStoryUpperLevel = (
    parent: THREE.Object3D,
    lot: ExtraCampusLotSpec,
    plan: FiveRoomBuildingPlan,
    roofGroup: THREE.Object3D,
    exteriorWallMat: THREE.Material,
    interiorWallMat: THREE.Material
  ) => {
    const stairSpec = getTwoStoryStairSpec(lot);
    if (!stairSpec) return;

    const { cyBase1, cyBase2, wallH2, stairMinX, stairMaxX, stairMinZ, stairMaxZ } = stairSpec;
    const totalW = plan.maxX - plan.minX;
    const totalD = plan.frontZ - plan.backZ;
    const cx = (plan.minX + plan.maxX) * 0.5;
    const cz = (plan.backZ + plan.frontZ) * 0.5;

    // 1F Ceiling / 2F Floor Deck split cleanly into 4 slabs around the open stairwell cutout
    const slabH = 0.22;
    const slabY = cyBase2 - slabH * 0.5;
    const northD = stairMinZ - plan.backZ;
    if (northD > 0.02) {
      addBox(parent, totalW, slabH, northD, cx, slabY, (plan.backZ + stairMinZ) * 0.5, interiorWallMat);
    }
    const southD = plan.frontZ - stairMaxZ;
    if (southD > 0.02) {
      addBox(parent, totalW, slabH, southD, cx, slabY, (stairMaxZ + plan.frontZ) * 0.5, interiorWallMat);
    }
    const stairD = stairMaxZ - stairMinZ;
    const stairCz = (stairMinZ + stairMaxZ) * 0.5;
    const westW = stairMinX - plan.minX;
    if (westW > 0.02) {
      addBox(parent, westW, slabH, stairD, (plan.minX + stairMinX) * 0.5, slabY, stairCz, interiorWallMat);
    }
    const eastW = plan.maxX - stairMaxX;
    if (eastW > 0.02) {
      addBox(parent, eastW, slabH, stairD, (stairMaxX + plan.maxX) * 0.5, slabY, stairCz, interiorWallMat);
    }

    // 12-Step Interior Wooden Staircase ascending West (1F) -> East (2F)
    const steps = 12;
    const stairRun = stairMaxX - stairMinX;
    const riseTotal = cyBase2 - cyBase1;
    const stepW = stairRun / steps;
    const stepRise = riseTotal / steps;
    for (let i = 0; i < steps; i++) {
      const h = (i + 1) * stepRise;
      const sx = stairMinX + (i + 0.5) * stepW;
      addBox(parent, stepW + 0.01, h, stairD - 0.04, sx, cyBase1 + h * 0.5, stairCz, mats.darkBrownMat);
      addBox(parent, stepW + 0.03, 0.04, stairD, sx, cyBase1 + h - 0.01, stairCz, mats.deskWoodMat, false);
    }
    // Under-stair solid backing curb at East end + 1F sloped South handrail
    addBox(parent, 0.14, riseTotal - 0.24, stairD, stairMaxX - 0.05, cyBase1 + (riseTotal - 0.24) * 0.5, stairCz, interiorWallMat);
    const railLen = Math.hypot(stairRun, riseTotal);
    const rail = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(railLen, 0.06, 0.07)), mats.deskWoodMat));
    rail.position.set((stairMinX + stairMaxX) * 0.5, cyBase1 + riseTotal * 0.5 + 0.88, stairMaxZ - 0.04);
    rail.rotation.z = Math.atan2(riseTotal, stairRun);
    parent.add(rail);
    for (let p = 0; p <= 3; p++) {
      const t = p / 3;
      const px = stairMinX + t * stairRun;
      const py = cyBase1 + t * riseTotal;
      addBox(parent, 0.055, 0.88, 0.055, px, py + 0.44, stairMaxZ - 0.04, mats.darkSteelMat, false);
    }

    // 2F Protective Guardrails along South & West edges of the stairwell cutout (East landing stays open!)
    const guardH = 0.94;
    addBox(parent, stairRun + 0.14, 0.06, 0.07, (stairMinX + stairMaxX) * 0.5, cyBase2 + guardH, stairMaxZ + 0.04, mats.deskWoodMat, false);
    addBox(parent, 0.07, 0.06, stairD + 0.08, stairMinX - 0.04, cyBase2 + guardH, stairCz + 0.02, mats.deskWoodMat, false);
    for (let bx = stairMinX; bx <= stairMaxX + 0.02; bx += 0.46) {
      addBox(parent, 0.045, guardH, 0.045, Math.min(stairMaxX, bx), cyBase2 + guardH * 0.5, stairMaxZ + 0.04, mats.darkSteelMat, false);
    }
    for (let bz = stairMinZ + 0.12; bz <= stairMaxZ; bz += 0.36) {
      addBox(parent, 0.045, guardH, 0.045, stairMinX - 0.04, cyBase2 + guardH * 0.5, bz, mats.darkSteelMat, false);
    }

    // Hollow 2F Outer Walls with REAL Punched See-Through Windows + 2F Ceiling (roofGroup) + 5-Room 2F Interior
    addBox(roofGroup, totalW, 0.22, totalD, cx, cyBase2 + wallH2 - 0.11, cz, interiorWallMat);

    const thick = 0.28;
    const midY2 = cyBase2 + wallH2 * 0.5;
    const sillH = 0.84;
    const winH = Math.min(1.56, Math.max(1.15, wallH2 - 1.24));
    const headH = Math.max(0.2, wallH2 - (sillH + winH));
    const winCy = cyBase2 + sillH + winH * 0.5;
    const sillCy = cyBase2 + sillH * 0.5;
    const headCy = cyBase2 + sillH + winH + headH * 0.5;

    const addWindowBayFrame = (
      wCx: number,
      wCz: number,
      winW: number,
      axis: 'x' | 'z'
    ) => {
      const cols = winW >= 2.6 ? 3 : 2;
      if (axis === 'x') {
        const glass = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(winW - 0.06, winH - 0.06)),
          mats.glassMat
        );
        glass.position.set(wCx, winCy, wCz);
        parent.add(glass);

        // Sill, lintel, jambs & glazing bars flush inside the wall depth
        addBox(parent, winW + 0.12, 0.07, thick + 0.08, wCx, cyBase2 + sillH + 0.02, wCz, mats.darkBrownMat, false);
        addBox(parent, winW + 0.12, 0.07, thick + 0.06, wCx, cyBase2 + sillH + winH - 0.02, wCz, mats.darkBrownMat, false);
        addBox(parent, winW - 0.04, 0.045, 0.08, wCx, winCy + 0.12, wCz, mats.darkBrownMat, false);
        for (let c = 0; c <= cols; c++) {
          const mx = wCx - winW * 0.5 + (winW * c) / cols;
          addBox(parent, 0.055, winH, 0.09, mx, winCy, wCz, mats.darkBrownMat, false);
        }
      } else {
        const glass = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(winW - 0.06, winH - 0.06)),
          mats.glassMat
        );
        glass.rotation.y = Math.PI * 0.5;
        glass.position.set(wCx, winCy, wCz);
        parent.add(glass);

        addBox(parent, thick + 0.08, 0.07, winW + 0.12, wCx, cyBase2 + sillH + 0.02, wCz, mats.darkBrownMat, false);
        addBox(parent, thick + 0.06, 0.07, winW + 0.12, wCx, cyBase2 + sillH + winH - 0.02, wCz, mats.darkBrownMat, false);
        addBox(parent, 0.08, 0.045, winW - 0.04, wCx, winCy + 0.12, wCz, mats.darkBrownMat, false);
        for (let c = 0; c <= cols; c++) {
          const mz = wCz - winW * 0.5 + (winW * c) / cols;
          addBox(parent, 0.09, winH, 0.055, wCx, winCy, mz, mats.darkBrownMat, false);
        }
      }
    };

    const buildWindowedWallX = (wallZ: number, windows: { cx: number; w: number }[]) => {
      const sorted = [...windows].sort((a, b) => a.cx - b.cx);
      let cursor = plan.minX;
      for (const win of sorted) {
        const gL = Math.max(cursor + 0.15, win.cx - win.w * 0.5);
        const gR = Math.min(plan.maxX - 0.15, win.cx + win.w * 0.5);
        if (gR - gL < 0.7) continue;
        if (gL > cursor + 0.04) {
          addBox(parent, gL - cursor, wallH2, thick, (cursor + gL) * 0.5, midY2, wallZ, exteriorWallMat);
        }
        const actualW = gR - gL;
        const actualCx = (gL + gR) * 0.5;
        addBox(parent, actualW, sillH, thick, actualCx, sillCy, wallZ, exteriorWallMat);
        addBox(parent, actualW, headH, thick, actualCx, headCy, wallZ, exteriorWallMat);
        addWindowBayFrame(actualCx, wallZ, actualW, 'x');
        cursor = gR;
      }
      if (plan.maxX > cursor + 0.04) {
        addBox(parent, plan.maxX - cursor, wallH2, thick, (cursor + plan.maxX) * 0.5, midY2, wallZ, exteriorWallMat);
      }
    };

    const buildWindowedWallZ = (wallX: number, windows: { cz: number; w: number }[]) => {
      const sorted = [...windows].sort((a, b) => a.cz - b.cz);
      let cursor = plan.backZ;
      for (const win of sorted) {
        const gL = Math.max(cursor + 0.15, win.cz - win.w * 0.5);
        const gR = Math.min(plan.frontZ - 0.15, win.cz + win.w * 0.5);
        if (gR - gL < 0.7) continue;
        if (gL > cursor + 0.04) {
          addBox(parent, thick, wallH2, gL - cursor, wallX, midY2, (cursor + gL) * 0.5, exteriorWallMat);
        }
        const actualW = gR - gL;
        const actualCz = (gL + gR) * 0.5;
        addBox(parent, thick, sillH, actualW, wallX, sillCy, actualCz, exteriorWallMat);
        addBox(parent, thick, headH, actualW, wallX, headCy, actualCz, exteriorWallMat);
        addWindowBayFrame(wallX, actualCz, actualW, 'z');
        cursor = gR;
      }
      if (plan.frontZ > cursor + 0.04) {
        addBox(parent, thick, wallH2, plan.frontZ - cursor, wallX, midY2, (cursor + plan.frontZ) * 0.5, exteriorWallMat);
      }
    };

    // Front 2F windows (aligned cleanly inside rooms r1, r2, r3 and clear of facade columns on CIT / Blue Bldg)
    const frontWins =
      lot.key === 'cit'
        ? [
            { cx: -7.9, w: 2.3 },
            { cx: -4.0, w: 2.3 },
            { cx: 0, w: 2.4 },
            { cx: 4.0, w: 2.3 },
            { cx: 7.9, w: 2.3 },
          ]
        : lot.key === 'blue-bldg'
          ? [
              { cx: -7.8, w: 2.3 },
              { cx: -3.9, w: 2.3 },
              { cx: 0, w: 2.4 },
              { cx: 3.9, w: 2.3 },
              { cx: 7.8, w: 2.3 },
            ]
          : plan.rooms.slice(0, 3).map((r) => ({
              cx: (r.minX + r.maxX) * 0.5,
              w: Math.min(3.1, Math.max(1.2, r.maxX - r.minX - 1.1)),
            }));
    buildWindowedWallX(plan.frontZ - thick * 0.5, frontWins);

    // Rear 2F windows (r4 + r5 East of staircase landing)
    const backWins: { cx: number; w: number }[] = [];
    const r4 = plan.rooms[3];
    if (r4) {
      backWins.push({
        cx: (r4.minX + r4.maxX) * 0.5,
        w: Math.min(3.5, Math.max(1.3, r4.maxX - r4.minX - 1.3)),
      });
    }
    const r5 = plan.rooms[4];
    if (r5) {
      const r5WinMin = Math.max(r5.minX + 0.4, stairMaxX + 0.55);
      const r5WinMax = r5.maxX - 0.55;
      if (r5WinMax - r5WinMin >= 1.15) {
        backWins.push({
          cx: (r5WinMin + r5WinMax) * 0.5,
          w: Math.min(3.2, r5WinMax - r5WinMin),
        });
      }
    }
    buildWindowedWallX(plan.backZ + thick * 0.5, backWins);

    // Side 2F windows in corner rooms (West always open; East open except CCIT where tower attaches)
    const sideWins: { cz: number; w: number }[] = [
      {
        cz: (plan.backZ + plan.hallBackZ) * 0.5,
        w: Math.min(1.65, Math.max(0.95, plan.hallBackZ - plan.backZ - 0.9)),
      },
      {
        cz: (plan.hallFrontZ + plan.frontZ) * 0.5,
        w: Math.min(1.75, Math.max(0.95, plan.frontZ - plan.hallFrontZ - 0.9)),
      },
    ];
    buildWindowedWallZ(plan.minX + thick * 0.5, sideWins);
    if (lot.key === 'ccit') {
      addBox(parent, thick, wallH2, totalD, plan.maxX - thick * 0.5, midY2, cz, exteriorWallMat);
    } else {
      buildWindowedWallZ(plan.maxX - thick * 0.5, sideWins);
    }

    buildFiveRoomInterior(parent, lot, plan, roofGroup, cyBase2, wallH2, interiorWallMat, 1, stairSpec);
  };

  const addShrubRow = (
    parent: THREE.Object3D,
    coords: [number, number, number][],
    withRedFlowers = false
  ) => {
    const sGeo = trackGeo(new THREE.IcosahedronGeometry(0.38, 1));
    const inst = new THREE.InstancedMesh(sGeo, mats.shrubGreenMat, coords.length);
    const dummy = new THREE.Object3D();
    coords.forEach(([x, z, sc], i) => {
      dummy.position.set(x, 0.34 * sc, z);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.set(sc * 1.15, sc * 0.85, sc);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    parent.add(inst);

    if (withRedFlowers) {
      const fGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.1, 0.11));
      const fInst = new THREE.InstancedMesh(fGeo, mats.flowerRedMat, coords.length * 2);
      coords.forEach(([x, z, sc], i) => {
        for (let k = 0; k < 2; k++) {
          dummy.position.set(x + (k ? 0.16 : -0.14), 0.52 * sc, z + (k ? 0.12 : -0.08));
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          fInst.setMatrixAt(i * 2 + k, dummy.matrix);
        }
      });
      fInst.instanceMatrix.needsUpdate = true;
      fInst.computeBoundingSphere();
      parent.add(fInst);
    }
  };

  const addGableRoof = (
    parent: THREE.Object3D,
    w: number,
    d: number,
    eaveY: number,
    rise: number,
    roofMat: THREE.Material,
    gableMat: THREE.Material
  ) => {
    const halfRun = d * 0.5 + 0.35;
    const ang = Math.atan2(rise, halfRun);
    const slopeLen = Math.hypot(rise, halfRun) + 0.12;
    const midY = eaveY + rise * 0.5 + 0.05;

    const frontSlope = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.6, 0.1, slopeLen)), roofMat)
    );
    frontSlope.position.set(0, midY, halfRun * 0.5);
    frontSlope.rotation.x = ang;
    parent.add(frontSlope);

    const rearSlope = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.6, 0.1, slopeLen)), roofMat)
    );
    rearSlope.position.set(0, midY, -halfRun * 0.5);
    rearSlope.rotation.x = -ang;
    parent.add(rearSlope);

    addBox(parent, w + 0.64, 0.14, 0.32, 0, eaveY + rise + 0.04, 0, roofMat, false);

    // Triangular gable end walls
    const gShape = new THREE.Shape();
    gShape.moveTo(-d * 0.5, 0);
    gShape.lineTo(d * 0.5, 0);
    gShape.lineTo(0, rise);
    gShape.closePath();
    const gGeo = trackGeo(new THREE.ExtrudeGeometry(gShape, { depth: 0.24, bevelEnabled: false }));
    for (const gx of [-w * 0.5, w * 0.5 - 0.24]) {
      const gMesh = setShadow(new THREE.Mesh(gGeo, gableMat));
      gMesh.rotation.y = Math.PI * 0.5;
      gMesh.position.set(gx, eaveY, 0);
      parent.add(gMesh);
    }
  };

  // --- 1. CCIT BUILDING (Photo 1: 2-story tan/cream + tall right sign tower + emblem + open center-left glass entrance + 5 1F rooms) ---
  const buildCCIT = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_CCIT';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width + 0.8, 0.22, lot.depth + 0.8, 0, 0.11, 0, mats.concreteMat, false);
    addBox(g, 3.0, 0.06, 3.6, lot.doorX, 0.03, lot.depth * 0.5 + 1.5, mats.concreteMat, false);

    // 1F Hollow Main Hall (walkable through center-left bay X = -2.5) + 5 interior rooms
    const stairSpec = getTwoStoryStairSpec(lot);
    const frontZ1 = addHollowHall(g, {
      w: 13.4,
      h: 2.95,
      d: 7.6,
      cx: -2.5,
      cyBase: 0.22,
      cz: -0.4,
      wallMat: mats.tanPierMat,
      doorX: lot.doorX,
      doorW: 2.5,
      doorH: 2.4,
      ceilingMat: mats.creamWallMat,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
      skipCeiling: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.ccit, roofGroup, 0.22, 2.95, mats.creamWallMat, 0, stairSpec);

    // 2F Hollow Upper Level (staircase + 5 rooms + tables + blood + hiding cabinets) + roof cornice in roofGroup
    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS.ccit, roofGroup, mats.tanPierMat, mats.creamWallMat);
    addBox(roofGroup, 14.0, 0.72, 8.2, -2.5, 6.26, -0.35, mats.creamWallMat);
    addBox(roofGroup, 13.8, 0.16, 8.26, -2.5, 5.92, -0.35, mats.darkBrownMat, false);
    addBox(roofGroup, 14.1, 0.14, 8.3, -2.5, 6.66, -0.35, mats.darkBrownMat, false);

    // Open double glass entrance doors at X = -2.5 + flanking 1F windows (2F has real punched windows!)
    addEntranceDoorPortal(g, lot.doorX, 0.22, frontZ1 + 0.12, 2.5, 2.4, mats.darkBrownMat, 'glass');
    addBox(g, 12.8, 0.48, 0.3, -2.5, 3.18, 3.45, mats.creamWallMat);
    for (const wx of [-6.4, -2.5, 1.4]) {
      if (Math.abs(wx - lot.doorX) > 0.2) {
        addWindowGrid(g, wx, 1.7, 3.43, 3.3, 2.35, 3, 2, mats.darkBrownMat);
      }
      addRearWindowGrid(g, wx, 1.7, -4.23, 3.0, 1.85, 3, 2, mats.darkBrownMat);
      addBox(g, 3.45, 0.12, 0.65, wx, 2.86, 3.65, mats.darkBrownMat);
    }

    // Iconic Tall Projecting Right Tower (X: +4.2 .. +9.0, height = 7.35m)
    addBox(g, 4.9, 3.0, 8.6, 6.65, 1.72, 0.15, mats.tanPierMat);
    addBox(roofGroup, 4.9, 4.2, 8.6, 6.65, 5.32, 0.15, mats.tanPierMat);
    addBox(roofGroup, 5.05, 0.16, 8.75, 6.65, 5.92, 0.15, mats.darkBrownMat, false);

    const crest = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.68, 22)), mats.crestDiscMat);
    crest.position.set(6.65, 4.92, 4.48);
    roofGroup.add(crest);

    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 1.45)), mats.ccitSignMat);
    sign.position.set(6.65, 3.35, 4.48);
    roofGroup.add(sign);

    // Right side recessed glass bays facing +X + horizontal mullions + AC boxes
    for (const fy of [1.7, 4.65]) {
      const target = fy < 3 ? g : roofGroup;
      addBox(target, 0.08, 2.05, 4.4, 9.12, fy, -1.4, mats.glassMat, false);
      addBox(target, 0.12, 0.14, 4.5, 9.14, fy, -1.4, mats.darkBrownMat, false);
      for (const mz of [-3.55, -2.15, -0.7, 0.75]) {
        addBox(target, 0.12, 2.1, 0.1, 9.14, fy, mz, mats.darkBrownMat, false);
      }
      addBox(target, 0.35, 0.45, 0.72, 9.25, fy - 0.4, -0.8, mats.whiteTrimMat);
    }

    addFrontPicketFence(g, lot.width + 0.6, lot.depth * 0.5 + 1.15, 2.8, lot.doorX);
    addBoardedPlanks(g, -6.4, 1.7, 3.44, 3.1, 2.2);
    addCreepingVines(g, -9.1, 0.22, 3.44, 4.8, 1);
    addCreepingVines(g, 4.2, 0.22, 4.46, 5.4, -1);
    addRustedSideBarrel(g, -9.05, 3.9, 0.08);
    return g;
  };

  // --- 2. FOODTECH BUILDING ("FOOD SERVICE BLDG" - Photo 2: cream + dark brown piers + medallion + 5 culinary/office rooms) ---
  const buildFoodtech = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_Foodtech';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.24, lot.depth, 0, 0.12, 0, mats.concreteMat, false);

    // Hollow main dining & service hall (entrance at X = +7.65) + 5 interior rooms + left covered veranda wing
    const frontZ = addHollowHall(g, {
      w: 15.8,
      h: 3.6,
      d: 7.6,
      cx: 2.4,
      cyBase: 0.24,
      cz: -0.4,
      wallMat: mats.creamWallMat,
      doorX: lot.doorX,
      doorW: 2.5,
      doorH: 2.35,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.foodtech, roofGroup, 0.24, 3.6, mats.creamWallMat);
    addBox(g, 4.8, 3.6, 5.2, -7.8, 2.04, -1.6, mats.creamWallMat);
    addBox(roofGroup, 20.8, 0.18, 8.0, 0, 3.92, -0.35, mats.tealRoofMat, false);
    addBox(roofGroup, 21.0, 0.14, 8.15, 0, 4.05, -0.35, mats.darkBrownMat, false);

    // Left Covered Veranda canopy + steel posts, pipe rails & real veranda wood door
    addBox(g, 5.1, 0.12, 3.4, -7.8, 3.18, 2.4, mats.darkSteelMat);
    for (const px of [-10.15, -7.8, -5.45]) {
      addBox(g, 0.1, 2.95, 0.1, px, 1.72, 3.85, mats.darkSteelMat);
    }
    for (const ry of [0.65, 1.05]) {
      addBox(g, 4.9, 0.04, 0.04, -7.8, ry, 3.85, mats.darkSteelMat, false);
    }
    addClosedDoorUnit(g, -7.8, 0.24, 1.02, 1.05, 2.18, mats.darkBrownMat);

    // 3 Bold Dark-Brown Vertical Portal Piers with cantilevered arms
    for (const px of [-5.25, 2.45, 9.65]) {
      addBox(g, 0.72, 4.15, 0.9, px, 2.15, 3.72, mats.darkBrownMat);
      addBox(g, 1.15, 0.52, 0.92, px - 0.22, 4.0, 3.72, mats.darkBrownMat);
    }

    // Signature Giant Circular "FOOD SERVICE BLDG" Emblem
    const ringBacking = setShadow(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.05, 2.05, 0.24, 28)), mats.creamWallMat)
    );
    ringBacking.rotation.x = Math.PI * 0.5;
    ringBacking.position.set(4.5, 2.55, 3.55);
    g.add(ringBacking);

    const medFace = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(2.02, 28)), mats.foodMedallionMat);
    medFace.position.set(4.5, 2.55, 3.69);
    g.add(medFace);

    // Horizontal louver slot + front & rear window bays & open double glass entrance at right
    for (let i = 0; i < 6; i++) {
      addBox(g, 0.9, 0.12, 0.24, -2.8, 0.9 + i * 0.34, 3.45, mats.creamWallMat, false);
    }
    addWindowGrid(g, -0.3, 2.35, 3.45, 2.5, 1.1, 4, 2, mats.darkBrownMat);
    for (const rwx of [-2.8, 2.4, 7.2]) {
      addRearWindowGrid(g, rwx, 2.0, -4.23, 2.6, 1.35, 3, 2, mats.darkBrownMat);
    }
    addEntranceDoorPortal(g, lot.doorX, 0.24, frontZ + 0.1, 2.5, 2.35, mats.darkBrownMat, 'glass');
    addBoardedPlanks(g, -0.3, 2.35, 3.46, 2.4, 1.05);
    addEerieWindowPane(g, -2.8, 2.0, -4.24, 2.4, 1.2, Math.PI);
    addCreepingVines(g, -5.25, 0.24, 4.18, 3.9, 1);
    addCreepingVines(g, 9.65, 0.24, 4.18, 3.7, -1);
    addRustedSideBarrel(g, -10.1, 2.2, -0.06);
    return g;
  };

  // --- 3. FUNCTION HALL (2F Cream & Maroon Auditorium Pavilion + Portico + Open Double Doors + 5 Interior 1F+2F Rooms) ---
  const buildFunctionHall = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_FunctionHall';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.24, lot.depth, 0, 0.12, 0, mats.concreteMat, false);

    const stairSpec = getTwoStoryStairSpec(lot);
    const frontZ = addHollowHall(g, {
      w: 17.4,
      h: 3.2,
      d: 7.2,
      cx: 0,
      cyBase: 0.24,
      cz: -0.35,
      wallMat: mats.creamWallMat,
      doorX: lot.doorX,
      doorW: 2.5,
      doorH: 2.4,
      ceilingMat: mats.whiteTrimMat,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
      skipCeiling: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS['function-hall'], roofGroup, 0.24, 3.2, mats.creamWallMat, 0, stairSpec);
    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS['function-hall'], roofGroup, mats.creamWallMat, mats.creamWallMat);
    addGableRoof(roofGroup, 18.2, 8.4, 6.42, 1.45, mats.redRoofMat, mats.creamWallMat);

    // Maroon-brown entrance portico & signboard
    addBox(g, 6.2, 0.78, 2.3, 0, 3.42, 3.6, mats.darkBrownMat);
    for (const px of [-2.4, 2.4]) {
      addBox(g, 0.48, 3.15, 0.48, px, 1.75, 4.15, mats.whiteTrimMat);
      addBox(g, 0.62, 0.45, 0.62, px, 0.42, 4.15, mats.darkBrownMat);
    }
    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.6, 0.68)), mats.functionHallSignMat);
    sign.position.set(0, 3.42, 4.78);
    g.add(sign);

    // Open double glass entrance doors + flanking pilasters & wide front/rear auditorium windows
    addEntranceDoorPortal(g, 0, 0.24, frontZ + 0.12, 2.5, 2.4, mats.darkBrownMat, 'glass');
    for (const px of [-8.2, -4.6, 4.6, 8.2]) {
      addBox(g, 0.44, 6.0, 0.34, px, 3.24, 3.26, mats.terracottaBandMat);
    }
    for (const wx of [-6.4, -3.5, 3.5, 6.4]) {
      addWindowGrid(g, wx, 1.78, 3.26, 2.1, 1.75, 3, 2, mats.darkBrownMat);
      addRearWindowGrid(g, wx, 1.78, -3.98, 2.1, 1.55, 3, 2, mats.darkBrownMat);
    }

    addShrubRow(
      g,
      [
        [-7.2, 4.1, 0.92],
        [-5.2, 4.1, 0.98],
        [-3.4, 4.1, 0.88],
        [3.4, 4.1, 0.88],
        [5.2, 4.1, 0.98],
        [7.2, 4.1, 0.92],
      ],
      true
    );
    addBoardedPlanks(g, -6.4, 1.78, 3.27, 2.0, 1.65);
    addBoardedPlanks(g, 6.4, 1.78, 3.27, 2.0, 1.65);
    addEerieWindowPane(g, -3.5, 1.78, 3.24, 2.0, 1.65);
    addCreepingVines(g, -8.2, 0.24, 3.44, 5.4, 1);
    addCreepingVines(g, 8.2, 0.24, 3.44, 5.4, -1);
    return g;
  };

  // --- 4. COLLEGE OF ENGINEERING (Photo 4: maroon frieze + 4 gallery posters + 9 vertical fins + 5 interior rooms) ---
  const buildEngineering = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_Engineering';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.22, lot.depth, 0, 0.11, 0, mats.concreteMat, false);

    const frontZ = addHollowHall(g, {
      w: 21.6,
      h: 2.95,
      d: 7.6,
      cx: 0,
      cyBase: 0.22,
      cz: -0.35,
      wallMat: mats.yellowWallMat,
      doorX: lot.doorX,
      doorW: 2.4,
      doorH: 2.35,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.engineering, roofGroup, 0.22, 2.95, mats.creamWallMat);
    addBox(roofGroup, 21.8, 1.05, 7.8, 0, 3.65, -0.25, mats.darkBrownMat);
    addBox(roofGroup, 22.0, 0.14, 7.95, 0, 4.22, -0.25, mats.whiteTrimMat, false);

    const engSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(6.2, 0.86)), mats.engSignMat);
    engSign.position.set(6.4, 3.68, 3.68);
    roofGroup.add(engSign);

    // 4 signature framed showcase posters along maroon frieze (matching real campus photo)
    for (let i = 0; i < 4; i++) {
      const px = -0.3 + i * 1.15;
      addBox(roofGroup, 0.96, 0.72, 0.06, px, 3.66, 3.66, mats.whiteTrimMat, false);
      addBox(roofGroup, 0.84, 0.6, 0.07, px, 3.66, 3.67, i % 2 === 0 ? mats.tealRoofMat : mats.tanPierMat, false);
    }

    addBox(g, 11.4, 0.12, 1.15, 5.2, 2.98, 3.85, mats.whiteTrimMat);

    for (let f = 0; f < 9; f++) {
      addBox(g, 0.2, 2.85, 0.42, 0.2 + f * 0.54, 1.65, 3.88, mats.creamWallMat);
    }

    addBox(g, 0.95, 3.9, 1.15, -0.75, 2.15, 3.72, mats.yellowWallMat);

    for (const bx of [-8.6, -5.8, -3.0]) {
      addBox(g, 0.36, 3.15, 0.85, bx - 1.1, 1.8, 3.7, mats.yellowWallMat);
      addBox(g, 0.36, 3.15, 0.85, bx + 1.1, 1.8, 3.7, mats.yellowWallMat);
      addBox(g, 2.55, 0.42, 0.9, bx, 3.22, 3.7, mats.yellowWallMat);
      if (bx === -5.8) {
        addClosedDoorUnit(g, bx, 0.22, 3.45, 1.05, 2.18, mats.darkBrownMat);
      } else {
        addWindowGrid(g, bx, 1.45, 3.48, 1.85, 2.15, 2, 2, mats.darkBrownMat);
      }
      addRearWindowGrid(g, bx, 1.55, -4.18, 2.2, 1.45, 3, 2, mats.darkBrownMat);
    }
    addRearWindowGrid(g, 5.5, 1.55, -4.18, 2.8, 1.45, 3, 2, mats.darkBrownMat);

    // Real open double glass entrance doors at X = +6.2
    addEntranceDoorPortal(g, lot.doorX, 0.22, frontZ + 0.1, 2.4, 2.35, mats.darkBrownMat, 'glass');
    addWindowGrid(g, 9.2, 1.48, 3.48, 2.4, 1.9, 3, 2, mats.darkBrownMat);

    addBox(g, 0.45, 0.35, 0.45, 10.2, 0.18, 4.5, mats.concreteMat);
    const pole = setShadow(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.055, 6.2, 8)), mats.flagPoleMat)
    );
    pole.position.set(10.2, 3.45, 4.5);
    pole.rotation.z = 0.06;
    g.add(pole);
    addBoardedPlanks(g, -8.6, 1.45, 3.49, 1.8, 2.0);
    addBoardedPlanks(g, 9.2, 1.48, 3.49, 2.2, 1.8);
    addEerieWindowPane(g, -3.0, 1.45, 3.46, 1.7, 2.0);
    addCreepingVines(g, -0.75, 0.22, 4.3, 3.7, -1);
    addCreepingVines(g, -10.5, 0.22, 3.52, 3.4, 1);
    return g;
  };

  // --- 5. GENERAL LIBRARY (Photo 5: "GENERAL LIBRARY" + louvered transom + escalating L-rib fins + 5 library rooms) ---
  const buildGeneralLibrary = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_GeneralLibrary';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.24, lot.depth, 0, 0.12, 0, mats.concreteMat, false);

    // Main hollow library hall + center stepped entrance portico with real open doorway
    addHollowHall(g, {
      w: 22.4,
      h: 3.35,
      d: 7.8,
      cx: 0,
      cyBase: 0.24,
      cz: -0.45,
      wallMat: mats.yellowWallMat,
      doorX: lot.doorX,
      doorW: 2.8,
      doorH: 2.45,
      ceilingMat: mats.whiteTrimMat,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.library, roofGroup, 0.24, 3.35, mats.creamWallMat);

    // Center projecting white portico columns & clean louvered upper transom header
    addBox(g, 2.45, 3.75, 0.65, -2.65, 2.12, 3.6, mats.whiteTrimMat);
    addBox(g, 2.45, 3.75, 0.65, 2.65, 2.12, 3.6, mats.whiteTrimMat);
    addBox(g, 7.8, 1.25, 0.65, 0, 3.38, 3.6, mats.whiteTrimMat);
    addBox(roofGroup, 22.8, 0.55, 8.4, 0, 3.92, -0.3, mats.whiteTrimMat);

    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.2, 0.92)), mats.libSignMat);
    sign.position.set(0, 4.02, 3.94);
    g.add(sign);
    // Clean recessed architectural horizontal louver grille under GENERAL LIBRARY
    for (let l = 0; l < 4; l++) {
      addBox(g, 4.6, 0.06, 0.08, 0, 3.16 + l * 0.1, 3.94, mats.darkBrownMat, false);
    }
    // Welcome vertical pillar plaque beside front door (visible in real photo)
    addBox(g, 0.42, 1.9, 0.12, -1.62, 1.35, 3.96, mats.darkBrownMat, false);

    // Stepped white entrance apron & open double glass doors
    addBox(g, 6.4, 0.16, 1.5, 0, 0.08, 4.35, mats.whiteTrimMat, false);
    addBox(g, 5.8, 0.16, 1.0, 0, 0.24, 3.95, mats.whiteTrimMat, false);
    addEntranceDoorPortal(g, 0, 0.24, 3.68, 2.6, 2.4, mats.darkBrownMat, 'glass');

    addWindowGrid(g, -7.2, 1.68, 3.48, 6.2, 2.45, 5, 3, mats.darkBrownMat);
    addWindowGrid(g, 7.2, 1.68, 3.48, 6.2, 2.45, 5, 3, mats.darkBrownMat);
    for (const rwx of [-7.0, 0, 7.0]) {
      addRearWindowGrid(g, rwx, 1.75, -4.38, 4.4, 1.65, 4, 2, mats.darkBrownMat);
    }

    for (let i = 0; i < 6; i++) {
      const lx = -4.2 - i * 1.15;
      const rx = 4.2 + i * 1.15;
      const h = 3.15 + i * 0.24;
      const zProj = 0.65 + i * 0.18;

      for (const px of [lx, rx]) {
        const vPost = setShadow(
          new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, h, 0.28)), mats.darkBrownMat)
        );
        vPost.position.set(px, h * 0.5, 3.45 + zProj);
        g.add(vPost);

        addBox(g, 0.24, 0.28, zProj + 0.5, px, h - 0.12, 3.45 + zProj * 0.5 - 0.1, mats.darkBrownMat);
      }
    }
    addBoardedPlanks(g, -7.2, 1.68, 3.49, 3.0, 2.2);
    addBoardedPlanks(g, 7.2, 1.68, 3.49, 3.0, 2.2);
    addEerieWindowPane(g, 6.4, 1.68, 3.46, 3.0, 2.2);
    addCreepingVines(g, -10.8, 0.24, 3.48, 3.6, 1);
    addCreepingVines(g, 10.8, 0.24, 3.48, 3.6, -1);
    return g;
  };

  // --- 6. OLD LIBRARY (2-story Heritage A-frame columns + sloped teal canopy + "OLD LIBRARY" sign + 5 1F+2F study/archive rooms) ---
  const buildOldLibrary = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_OldLibrary';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.22, lot.depth, 0, 0.11, 0, mats.concreteMat, false);

    const stairSpec = getTwoStoryStairSpec(lot);
    const frontZ = addHollowHall(g, {
      w: 18.6,
      h: 3.1,
      d: 7.2,
      cx: 0,
      cyBase: 0.22,
      cz: -0.45,
      wallMat: mats.creamWallMat,
      doorX: lot.doorX,
      doorW: 2.5,
      doorH: 2.35,
      ceilingMat: mats.whiteTrimMat,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
      skipCeiling: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS['old-library'], roofGroup, 0.22, 3.1, mats.creamWallMat, 0, stairSpec);
    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS['old-library'], roofGroup, mats.creamWallMat, mats.creamWallMat);
    addBox(roofGroup, 19.2, 0.35, 8.0, 0, 6.26, -0.3, mats.whiteTrimMat);
    addGableRoof(roofGroup, 19.4, 8.0, 6.45, 1.15, mats.tealRoofMat, mats.whiteTrimMat);

    // Sloped teal entry canopy + crisp "OLD LIBRARY" signboard + signature A-frame white struts
    const canopy = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.16, 2.8)), mats.tealRoofMat)
    );
    canopy.position.set(0, 2.95, 3.45);
    canopy.rotation.x = 0.14;
    g.add(canopy);
    addBox(g, 5.4, 0.62, 0.14, 0, 3.24, 4.78, mats.darkBrownMat);
    const oldSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.2, 0.56)), mats.oldLibSignMat);
    oldSign.position.set(0, 3.24, 4.86);
    g.add(oldSign);

    for (const dir of [-1, 1]) {
      const aStrut = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 3.25, 0.4)), mats.whiteTrimMat)
      );
      aStrut.position.set(dir * 2.15, 1.56, 3.9);
      aStrut.rotation.z = dir * 0.36;
      g.add(aStrut);
    }

    addBox(g, 3.6, 0.14, 1.4, 0, 0.14, 3.9, mats.whiteTrimMat, false);
    addEntranceDoorPortal(g, 0, 0.22, frontZ + 0.12, 2.5, 2.35, mats.darkBrownMat, 'glass');

    for (const sx of [-5.8, 5.8]) {
      addWindowGrid(g, sx, 1.75, 3.25, 4.6, 2.35, 5, 4, mats.darkBrownMat);
      addRearWindowGrid(g, sx, 1.75, -4.08, 4.2, 1.7, 4, 2, mats.darkBrownMat);
      addBox(g, 4.2, 0.62, 1.15, sx, 0.31, 3.9, mats.whiteTrimMat);
      addShrubRow(
        g,
        [
          [sx - 1.3, 3.9, 0.72],
          [sx, 3.9, 0.78],
          [sx + 1.3, 3.9, 0.72],
        ],
        true
      );
    }
    addBoardedPlanks(g, -5.8, 1.75, 3.26, 3.2, 2.1);
    addEerieWindowPane(g, 5.8, 1.75, 3.23, 4.2, 2.1);
    addCreepingVines(g, -9.1, 0.22, 3.18, 5.6, 1);
    addCreepingVines(g, 9.1, 0.22, 3.18, 5.6, -1);
    return g;
  };

  // --- 7. YELLOW BUILDING (Photo 7: 2-story pale yellow + continuous dark brown balcony + "YELLOW BUILDING" sign + 5 1F rooms) ---
  const buildYellowBuilding = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_Yellow';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.22, lot.depth, 0, 0.11, 0, mats.concreteMat, false);

    // 1F Hollow Classroom Corridor (walkable at doorX = 1.25) + 5 interior classrooms/offices
    const stairSpec = getTwoStoryStairSpec(lot);
    const frontZ1 = addHollowHall(g, {
      w: 20.6,
      h: 3.0,
      d: 6.8,
      cx: 0,
      cyBase: 0.22,
      cz: -0.5,
      wallMat: mats.yellowWallMat,
      doorX: lot.doorX,
      doorW: 2.1,
      doorH: 2.3,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
      skipCeiling: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS['yellow-bldg'], roofGroup, 0.22, 3.0, mats.creamWallMat, 0, stairSpec);

    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS['yellow-bldg'], roofGroup, mats.yellowWallMat, mats.creamWallMat);
    addBox(roofGroup, 21.2, 0.34, 8.2, 0, 6.38, 0.15, mats.darkBrownMat);

    // 2F Balcony slab & slatted parapet + building signboard
    addBox(g, 20.8, 0.22, 1.6, 0, 3.22, 3.35, mats.darkBrownMat);
    addBox(g, 20.8, 0.88, 0.18, 0, 3.72, 4.05, mats.darkBrownMat);
    addBox(g, 20.8, 0.12, 0.18, 0, 4.3, 4.05, mats.darkBrownMat, false);
    for (let x = -10.0; x <= 10.0; x += 1.0) {
      addBox(g, 0.18, 0.18, 0.18, x, 4.18, 4.05, mats.darkBrownMat, false);
    }
    const ySign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.8, 0.72)), mats.yellowBldgSignMat);
    ySign.position.set(0, 3.72, 4.16);
    g.add(ySign);

    // 1F framed doors & windows (2F uses real see-through punched windows!)
    for (const bx of [-7.5, -2.5, 2.5, 7.5]) {
      const doorPosX = bx - 1.25;
      if (Math.abs(doorPosX - lot.doorX) < 0.2) {
        addEntranceDoorPortal(g, lot.doorX, 0.22, frontZ1 + 0.1, 2.1, 2.28, mats.darkBrownMat, 'wood');
      } else {
        addClosedDoorUnit(g, doorPosX, 0.22, 2.94, 0.96, 2.15, mats.darkBrownMat);
      }
      addWindowGrid(g, bx + 0.55, 1.55, 2.94, 2.0, 1.35, 3, 2, mats.darkBrownMat);
      addRearWindowGrid(g, bx, 1.55, -3.93, 2.4, 1.35, 3, 2, mats.darkBrownMat);
    }
    addBox(g, 1.1, 1.05, 0.08, -5.0, 1.45, 2.96, mats.boardWhiteMat, false);
    addBox(g, 1.35, 1.05, 0.08, 4.75, 1.45, 2.96, mats.boardCorkMat, false);
    addBoardedPlanks(g, -6.95, 1.55, 2.95, 1.9, 1.3);
    addCreepingVines(g, -10.1, 0.22, 2.95, 5.4, 1);
    return g;
  };

  // --- 8. CIT BUILDING (Photo 8: 2-story cream/tan + brick 2F balcony + "CIT BUILDING" sign + 5 1F+2F rooms) ---
  const buildCIT = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_CIT';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.22, lot.depth, 0, 0.11, 0, mats.concreteMat, false);

    // 1F Hollow Hall (open center entrance at X = 0) + 5 interior rooms
    const stairSpec = getTwoStoryStairSpec(lot);
    const frontZ1 = addHollowHall(g, {
      w: 19.6,
      h: 3.0,
      d: 7.4,
      cx: 0,
      cyBase: 0.22,
      cz: -0.35,
      wallMat: mats.tanPierMat,
      doorX: lot.doorX,
      doorW: 2.5,
      doorH: 2.38,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
      skipCeiling: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.cit, roofGroup, 0.22, 3.0, mats.creamWallMat, 0, stairSpec);

    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS.cit, roofGroup, mats.tanPierMat, mats.creamWallMat);
    addBox(roofGroup, 20.6, 0.34, 8.8, 0, 6.4, 0.15, mats.whiteTrimMat);

    addBox(g, 12.8, 1.08, 0.9, 0, 3.55, 3.72, mats.brickBandMat);
    addBox(g, 12.9, 0.16, 0.96, 0, 4.12, 3.72, mats.creamWallMat, false);
    addBox(g, 12.9, 0.18, 0.96, 0, 2.96, 3.72, mats.creamWallMat, false);

    const citSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.8, 0.72)), mats.citSignMat);
    citSign.position.set(0, 3.56, 4.22);
    g.add(citSign);

    for (const px of [-6.0, -2.0, 2.0, 6.0]) {
      addBox(g, 0.44, 3.0, 0.48, px, 1.72, 3.76, mats.creamWallMat);
      addBox(g, 0.44, 3.0, 0.48, px, 4.72, 3.76, mats.creamWallMat);
    }

    // Center open double glass doors + 1F windows (2F uses real see-through punched windows!)
    addEntranceDoorPortal(g, 0, 0.22, frontZ1 + 0.12, 2.5, 2.38, mats.darkBrownMat, 'glass');
    for (const wx of [-4.0, 4.0]) {
      addWindowGrid(g, wx, 1.6, 3.38, 2.9, 2.0, 3, 2, mats.darkBrownMat);
      addRearWindowGrid(g, wx, 1.6, -4.08, 3.0, 1.65, 3, 2, mats.darkBrownMat);
    }

    for (const sx of [-8.0, 8.0]) {
      addBox(g, 3.4, 3.2, 0.5, sx, 1.8, 3.78, mats.darkBrownMat);
      addBox(g, 3.45, 0.12, 0.54, sx, 1.35, 3.78, mats.whiteTrimMat, false);
      addBox(g, 3.45, 0.12, 0.54, sx, 2.25, 3.78, mats.whiteTrimMat, false);
    }

    addFrontPicketFence(g, lot.width - 0.1, lot.depth * 0.5 + 1.0, 2.6, 0);
    addBoardedPlanks(g, -4.0, 1.6, 3.39, 2.7, 1.85);
    addCreepingVines(g, -9.6, 0.22, 3.75, 5.6, 1);
    addCreepingVines(g, 9.6, 0.22, 3.75, 5.6, -1);
    return g;
  };

  // --- 9. SCIENCE LAB (Photo 9: 2F yellow/cream + "SCIENCE LABORATORY" + side staircases + 5 1F+2F lab/stock rooms) ---
  const buildScienceLab = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_ScienceLab';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.22, lot.depth, 0, 0.11, 0, mats.concreteMat, false);

    // 1F Hollow Lab Hall (open entrance at X = 0) + 5 interior labs & stockroom
    const stairSpec = getTwoStoryStairSpec(lot);
    const frontZ1 = addHollowHall(g, {
      w: 16.4,
      h: 3.0,
      d: 7.2,
      cx: 0,
      cyBase: 0.22,
      cz: -0.45,
      wallMat: mats.yellowWallMat,
      doorX: lot.doorX,
      doorW: 2.5,
      doorH: 2.38,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
      skipCeiling: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.sciencelab, roofGroup, 0.22, 3.0, mats.creamWallMat, 0, stairSpec);

    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS.sciencelab, roofGroup, mats.yellowWallMat, mats.creamWallMat);
    addGableRoof(roofGroup, 19.8, 8.2, 6.24, 1.55, mats.slateRoofMat, mats.creamWallMat);

    addBox(g, 16.6, 0.92, 0.22, 0, 3.78, 3.88, mats.creamWallMat);
    addBox(g, 16.8, 0.56, 0.92, 0, 3.05, 3.55, mats.darkBrownMat);
    const sciSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.6, 0.5)), mats.sciSignMat);
    sciSign.position.set(0, 3.05, 4.02);
    g.add(sciSign);

    // Open double glass doors at center X = 0 + 1F windows (2F uses real see-through punched windows!)
    addEntranceDoorPortal(g, 0, 0.22, frontZ1 + 0.12, 2.5, 2.38, mats.darkBrownMat, 'glass');
    for (const wx of [-5.2, 5.2]) {
      addWindowGrid(g, wx, 1.55, 3.18, 3.4, 1.85, 4, 2, mats.darkBrownMat);
      addRearWindowGrid(g, wx, 1.55, -4.08, 3.4, 1.65, 4, 2, mats.darkBrownMat);
    }

    for (const dir of [-1, 1]) {
      const stairX = dir * 9.05;
      addBox(g, 1.7, 3.3, 1.65, stairX, 1.65, 3.18, mats.yellowWallMat);
      const ramp = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.35, 1.2)), mats.creamWallMat)
      );
      ramp.position.set(dir * 9.0, 1.65, 3.3);
      ramp.rotation.z = dir * -0.82;
      g.add(ramp);
    }

    // Twin planters cleanly flanking the entrance walkway (leaving X = 0 open!)
    for (const px of [-2.85, 2.85]) {
      const planter = setShadow(
        new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75, 0.85, 0.42, 14)), mats.darkBrownMat)
      );
      planter.position.set(px, 0.21, 4.15);
      g.add(planter);
    }
    addFrontPicketFence(g, lot.width + 0.6, lot.depth * 0.5 + 1.05, 2.8, 0);
    addBoardedPlanks(g, -5.2, 1.55, 3.19, 3.1, 1.75);
    addCreepingVines(g, -8.1, 0.22, 3.25, 5.4, 1);
    addRustedSideBarrel(g, 8.2, 4.3, 0.07);
    return g;
  };

  // --- 10. REGISTRATION OFFICE (Photo 10: Long cream + red roof + "REGISTRATION OFFICE" sign + crest + 5 service rooms) ---
  const buildRegistrar = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_Registrar';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.2, lot.depth, 0, 0.1, 0, mats.concreteMat, false);

    const frontZ = addHollowHall(g, {
      w: 23.6,
      h: 3.1,
      d: 7.0,
      cx: 0,
      cyBase: 0.2,
      cz: -0.5,
      wallMat: mats.yellowWallMat,
      doorX: lot.doorX,
      doorW: 2.5,
      doorH: 2.35,
      ceilingMat: mats.creamWallMat,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.registrar, roofGroup, 0.2, 3.1, mats.creamWallMat);
    addGableRoof(roofGroup, 24.0, 8.6, 3.3, 1.25, mats.redRoofMat, mats.creamWallMat);

    addBox(g, 5.4, 0.84, 1.9, 0, 3.24, 3.45, mats.creamWallMat);
    for (const px of [-2.05, 2.05]) {
      addBox(g, 0.56, 1.35, 0.56, px, 0.78, 3.9, mats.darkBrownMat);
      addBox(g, 0.46, 1.5, 0.46, px, 2.2, 3.9, mats.creamWallMat);
    }
    const regSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.9, 0.66)), mats.registrarSignMat);
    regSign.position.set(0, 3.24, 4.42);
    g.add(regSign);
    const crest = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.42, 20)), mats.crestDiscMat);
    crest.position.set(0, 4.02, 4.42);
    roofGroup.add(crest);

    addEntranceDoorPortal(g, 0, 0.2, frontZ + 0.12, 2.5, 2.35, mats.darkBrownMat, 'glass');

    addBox(g, 9.2, 0.1, 1.7, -7.2, 2.95, 3.55, mats.darkSteelMat);
    addBox(g, 9.2, 0.1, 1.7, 7.2, 2.95, 3.55, mats.darkSteelMat);
    for (const vx of [-11.4, -7.2, 7.2, 11.4]) {
      addBox(g, 0.1, 2.8, 0.1, vx, 1.5, 4.25, mats.darkSteelMat);
    }
    addWindowGrid(g, -7.2, 1.55, 3.04, 5.4, 1.45, 5, 2, mats.darkBrownMat);
    addWindowGrid(g, 7.2, 1.55, 3.04, 5.4, 1.45, 5, 2, mats.darkBrownMat);
    for (const rwx of [-7.2, 0, 7.2]) {
      addRearWindowGrid(g, rwx, 1.65, -4.03, 4.6, 1.4, 4, 2, mats.darkBrownMat);
    }

    const chairXs: number[] = [];
    for (let x = -11.0; x <= -3.6; x += 0.75) chairXs.push(x);
    for (let x = 3.6; x <= 11.0; x += 0.75) chairXs.push(x);
    const chairGeo = trackGeo(new THREE.BoxGeometry(0.48, 0.52, 0.45));
    const chairInst = new THREE.InstancedMesh(chairGeo, mats.chairTealMat, chairXs.length);
    const dummy = new THREE.Object3D();
    chairXs.forEach((cx, i) => {
      dummy.position.set(cx, 0.48, 3.58);
      dummy.updateMatrix();
      chairInst.setMatrixAt(i, dummy.matrix);
    });
    chairInst.instanceMatrix.needsUpdate = true;
    chairInst.computeBoundingSphere();
    g.add(chairInst);
    addBoardedPlanks(g, -7.2, 1.55, 3.05, 3.2, 1.4);
    addEerieWindowPane(g, 7.2, 1.55, 3.02, 4.8, 1.35);
    addCreepingVines(g, -11.4, 0.2, 4.25, 2.9, 1);
    addCreepingVines(g, 11.4, 0.2, 4.25, 2.9, -1);
    return g;
  };

  // --- 11. BLUE BUILDING (Photo 11: 2F cream + teal gable roof & canopy + "BLUE BUILDING" sign + 5 1F rooms) ---
  const buildBlueBuilding = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_Blue';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.24, lot.depth, 0, 0.12, 0, mats.concreteMat, false);

    // 1F Hollow Academic Hall (open entrance at X = 0) + 5 classrooms/offices
    const stairSpec = getTwoStoryStairSpec(lot);
    const frontZ1 = addHollowHall(g, {
      w: 20.6,
      h: 2.95,
      d: 7.2,
      cx: 0,
      cyBase: 0.24,
      cz: -0.45,
      wallMat: mats.creamWallMat,
      doorX: lot.doorX,
      doorW: 2.5,
      doorH: 2.38,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
      skipCeiling: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS['blue-bldg'], roofGroup, 0.24, 2.95, mats.creamWallMat, 0, stairSpec);

    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS['blue-bldg'], roofGroup, mats.creamWallMat, mats.creamWallMat);
    addGableRoof(roofGroup, 21.0, 8.6, 6.15, 1.45, mats.tealRoofMat, mats.creamWallMat);

    addBox(g, 20.7, 0.78, 0.7, 0, 3.12, 3.45, mats.terracottaBandMat);
    addBox(g, 20.7, 0.24, 0.75, 0, 3.62, 3.45, mats.creamWallMat);

    const canopy = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.14, 2.3)), mats.tealRoofMat)
    );
    canopy.position.set(0, 2.88, 4.15);
    canopy.rotation.x = 0.22;
    g.add(canopy);
    addBox(g, 6.8, 0.35, 1.3, 0, 3.05, 3.85, mats.darkBrownMat);
    const blueSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.2, 0.62)), mats.blueBldgSignMat);
    blueSign.position.set(0, 3.12, 4.52);
    g.add(blueSign);

    const spandrelGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.45, 0.28));
    for (const bx of [-7.8, -3.9, 0, 3.9, 7.8]) {
      addBox(g, 0.56, 2.95, 0.58, bx - 1.9, 1.7, 3.55, mats.creamWallMat);
      addBox(g, 0.56, 2.95, 0.58, bx - 1.9, 4.66, 3.55, mats.creamWallMat);
      if (bx === 0) {
        addEntranceDoorPortal(g, 0, 0.24, frontZ1 + 0.12, 2.5, 2.38, mats.darkBrownMat, 'glass');
      } else {
        addWindowGrid(g, bx, 1.55, 3.18, 2.8, 1.9, 3, 2, mats.darkBrownMat);
        addRearWindowGrid(g, bx, 1.55, -4.08, 2.6, 1.65, 3, 2, mats.darkBrownMat);
      }

      const archL = setShadow(new THREE.Mesh(spandrelGeo, mats.creamWallMat));
      archL.position.set(bx - 1.25, 5.82, 3.55);
      archL.rotation.z = 0.42;
      g.add(archL);

      const archR = setShadow(new THREE.Mesh(spandrelGeo, mats.creamWallMat));
      archR.position.set(bx + 1.25, 5.82, 3.55);
      archR.rotation.z = -0.42;
      g.add(archR);
    }
    addBox(g, 0.56, 2.95, 0.58, 9.7, 1.7, 3.55, mats.creamWallMat);
    addBox(g, 0.56, 2.95, 0.58, 9.7, 4.66, 3.55, mats.creamWallMat);

    addBox(g, 2.8, 0.06, 2.4, 0, 0.03, 5.1, mats.concreteMat, false);
    addFrontPicketFence(g, lot.width - 0.1, lot.depth * 0.5 + 1.1, 2.8, 0);
    addBoardedPlanks(g, -7.8, 1.55, 3.19, 2.6, 1.75);
    addCreepingVines(g, -9.7, 0.24, 3.85, 5.5, 1);
    addCreepingVines(g, 9.7, 0.24, 3.85, 5.5, -1);
    return g;
  };

  // --- 12. ANNEX BUILDING (Long roadside warm-yellow & dark-brown colonnade + stepped grey wing + 5 interior lecture/faculty rooms) ---
  const buildAnnex = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_Annex';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.24, lot.depth, 0, 0.12, 0, mats.concreteMat, false);

    // Hollow main yellow lecture hall (open doorway at Lecture Rm 2: X = +2.05)
    const frontZ = addHollowHall(g, {
      w: 15.0,
      h: 3.65,
      d: 6.6,
      cx: 3.6,
      cyBase: 0.24,
      cz: -0.8,
      wallMat: mats.yellowWallMat,
      doorX: lot.doorX,
      doorW: 2.2,
      doorH: 2.35,
      openWest: true,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
    });
    // Left Stepped Grey-Cream Annex Wing (hollow inside, connected cleanly to east wing!)
    addHollowHall(g, {
      w: 7.4,
      h: 3.95,
      d: 7.0,
      cx: -7.6,
      cyBase: 0.24,
      cz: -0.6,
      wallMat: mats.creamWallMat,
      openFront: false,
      openEast: true,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.annex, roofGroup, 0.24, 3.45, mats.creamWallMat);

    // Veranda overhang roof + bold maroon-brown horizontal beam + yellow upper parapet
    addBox(roofGroup, 15.2, 0.2, 1.9, 3.6, 3.22, 3.15, mats.yellowWallMat);
    addBox(g, 15.3, 0.36, 0.42, 3.6, 3.14, 3.92, mats.darkBrownMat);
    addBox(g, 15.3, 0.56, 0.38, 3.6, 3.6, 3.9, mats.yellowWallMat);
    addBox(g, 15.36, 0.1, 0.44, 3.6, 3.92, 3.9, mats.darkBrownMat, false);

    for (const cx of [-3.5, -0.05, 3.4, 6.85, 10.4]) {
      addBox(g, 0.36, 3.02, 0.36, cx, 1.62, 3.85, mats.darkBrownMat);
    }

    // 3 Lecture Room Doors (Center Rm 2 at X = 2.05 is wide-open walkable entrance!) + plaques + front/rear windows
    addEntranceDoorPortal(g, lot.doorX, 0.24, frontZ + 0.12, 2.2, 2.35, mats.darkBrownMat, 'wood');
    addBox(g, 0.34, 0.16, 0.04, lot.doorX + 1.32, 1.65, 2.54, mats.whiteTrimMat, false);
    for (const dx of [-1.75, 5.85]) {
      addClosedDoorUnit(g, dx, 0.24, 2.52, 1.04, 2.15, mats.darkBrownMat);
      addBox(g, 0.34, 0.16, 0.04, dx + 0.72, 1.55, 2.54, mats.whiteTrimMat, false);
    }
    for (const wx of [-0.15, 4.15, 8.35]) {
      addWindowGrid(g, wx, 1.72, 2.53, 1.85, 1.15, 4, 2, mats.darkSteelMat);
      addRearWindowGrid(g, wx, 1.8, -4.13, 2.4, 1.25, 3, 2, mats.darkBrownMat);
    }
    addRearWindowGrid(g, -7.6, 1.8, -4.13, 2.8, 1.25, 3, 2, mats.darkBrownMat);

    // Raised high-contrast signboard plaque mounted proud of the yellow parapet
    addBox(g, 5.2, 0.72, 0.14, 3.4, 3.6, 4.1, mats.darkBrownMat, false);
    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.92, 0.62)), mats.annexSignMat);
    sign.position.set(3.4, 3.6, 4.185);
    g.add(sign);

    addBox(roofGroup, 7.6, 0.65, 7.2, -7.6, 4.18, -0.6, mats.slateRoofMat);
    addBox(roofGroup, 4.1, 0.16, 1.75, -9.2, 2.88, 3.55, mats.darkBrownMat);
    addBox(roofGroup, 3.2, 0.16, 1.55, -5.5, 3.05, 3.5, mats.creamWallMat);
    for (const lx of [-10.95, -9.15, -7.35, -5.5]) {
      addBox(g, 0.32, 2.8, 0.32, lx, 1.52, 4.08, mats.darkBrownMat);
    }
    addClosedDoorUnit(g, -9.2, 0.24, 2.92, 1.04, 2.15, mats.darkBrownMat);
    addBox(g, 1.85, 1.5, 0.55, -5.6, 1.65, 3.05, mats.whiteTrimMat);
    addWindowGrid(g, -5.6, 1.65, 3.34, 1.68, 1.28, 4, 1, mats.whiteTrimMat);

    // Front concrete road curb split cleanly at Annex entrance (X = +2.05) + garden berm shrubs
    addBox(g, 11.8, 0.22, 0.45, -5.9, 0.11, lot.depth * 0.5 + 0.35, mats.concreteMat, false);
    addBox(g, 7.6, 0.22, 0.45, 7.9, 0.11, lot.depth * 0.5 + 0.35, mats.concreteMat, false);
    addShrubRow(
      g,
      [
        [-9.2, 4.25, 0.85],
        [-7.6, 4.3, 0.9],
        [-2.8, 4.28, 1.05],
        [-1.6, 4.32, 0.92],
        [-0.3, 4.3, 0.95],
        [4.5, 4.32, 0.95],
        [6.0, 4.3, 1.0],
        [7.4, 4.32, 0.92],
        [8.8, 4.3, 1.02],
        [10.2, 4.28, 0.98],
      ],
      true
    );
    addBoardedPlanks(g, -0.15, 1.72, 2.54, 1.8, 1.1);
    addBoardedPlanks(g, 8.35, 1.72, 2.54, 1.8, 1.1);
    addEerieWindowPane(g, 4.15, 1.72, 2.51, 1.7, 1.05);
    addCreepingVines(g, -10.95, 0.24, 4.24, 2.8, 1);
    addCreepingVines(g, 10.4, 0.24, 4.02, 3.1, -1);
    return g;
  };

  // --- 13. STUDENT CENTER (Emerald-Cream Student Council & Activities Pavilion behind Rice Field + 5 interior rooms) ---
  const buildStudentCenter = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_StudentCenter';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.24, lot.depth, 0, 0.12, 0, mats.concreteMat, false);

    const frontZ = addHollowHall(g, {
      w: 17.2,
      h: 3.35,
      d: 7.0,
      cx: 0,
      cyBase: 0.24,
      cz: -0.45,
      wallMat: mats.creamWallMat,
      doorX: lot.doorX,
      doorW: 2.5,
      doorH: 2.38,
      ceilingMat: mats.whiteTrimMat,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS['student-center'], roofGroup, 0.24, 3.35, mats.creamWallMat);
    addGableRoof(roofGroup, 18.2, 8.2, 3.65, 1.35, mats.tealRoofMat, mats.creamWallMat);

    // Emerald-Brown Covered Entry Portico & Signboard
    addBox(g, 6.0, 0.68, 2.1, 0, 3.2, 3.55, mats.darkBrownMat);
    for (const px of [-2.3, 2.3]) {
      addBox(g, 0.42, 3.05, 0.42, px, 1.72, 4.1, mats.whiteTrimMat);
    }
    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.2, 0.68)), mats.studentCenterSignMat);
    sign.position.set(0, 3.2, 4.62);
    g.add(sign);

    addEntranceDoorPortal(g, 0, 0.24, frontZ + 0.12, 2.5, 2.38, mats.darkBrownMat, 'glass');
    for (const wx of [-5.8, -3.2, 3.2, 5.8]) {
      addWindowGrid(g, wx, 1.68, frontZ + 0.16, 2.1, 1.65, 3, 2, mats.darkBrownMat);
      addRearWindowGrid(g, wx, 1.68, -4.0, 2.1, 1.5, 3, 2, mats.darkBrownMat);
    }
    addShrubRow(
      g,
      [
        [-6.6, 4.0, 0.9],
        [-4.5, 4.0, 0.88],
        [4.5, 4.0, 0.88],
        [6.6, 4.0, 0.9],
      ],
      true
    );
    addBoardedPlanks(g, -5.8, 1.68, frontZ + 0.17, 2.0, 1.55);
    addEerieWindowPane(g, 5.8, 1.68, frontZ + 0.14, 2.0, 1.55);
    addCreepingVines(g, -8.4, 0.24, 3.2, 3.2, 1);
    return g;
  };

  // --- 14. ABE BUILDING (2-story Agricultural & Biosystems Engineering - cream + emerald fascia + 5 1F+2F rooms) ---
  const buildABE = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_ABE';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.24, lot.depth, 0, 0.12, 0, mats.concreteMat, false);

    const stairSpec = getTwoStoryStairSpec(lot);
    const frontZ = addHollowHall(g, {
      w: 18.6,
      h: 3.2,
      d: 7.0,
      cx: 0,
      cyBase: 0.24,
      cz: -0.45,
      wallMat: mats.creamWallMat,
      doorX: lot.doorX,
      doorW: 2.5,
      doorH: 2.38,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
      skipCeiling: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.abe, roofGroup, 0.24, 3.2, mats.creamWallMat, 0, stairSpec);
    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS.abe, roofGroup, mats.creamWallMat, mats.creamWallMat);
    addGableRoof(roofGroup, 19.0, 8.2, 6.4, 1.45, mats.tealRoofMat, mats.creamWallMat);
    addBox(g, 18.8, 0.56, 1.45, 0, 3.22, 3.45, mats.darkBrownMat);
    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.8, 0.85)), mats.abeSignMat);
    sign.position.set(0, 3.6, 4.18);
    g.add(sign);

    for (const px of [-8.6, -4.4, -1.8, 1.8, 4.4, 8.6]) {
      addBox(g, 0.36, 3.15, 0.36, px, 1.72, 3.85, mats.tanPierMat);
      addBox(g, 0.36, 2.85, 0.36, px, 4.85, 3.85, mats.tanPierMat);
    }
    addEntranceDoorPortal(g, 0, 0.24, frontZ + 0.12, 2.5, 2.38, mats.darkBrownMat, 'glass');
    for (const wx of [-6.4, -3.1, 3.1, 6.4]) {
      addWindowGrid(g, wx, 1.68, frontZ + 0.16, 2.2, 1.65, 3, 2, mats.darkBrownMat);
      addRearWindowGrid(g, wx, 1.68, -3.98, 2.2, 1.5, 3, 2, mats.darkBrownMat);
    }
    addShrubRow(
      g,
      [
        [-7.2, 4.15, 0.9],
        [-5.2, 4.15, 0.88],
        [5.2, 4.15, 0.88],
        [7.2, 4.15, 0.9],
      ],
      true
    );
    addBoardedPlanks(g, -6.4, 1.68, frontZ + 0.17, 2.1, 1.55);
    addEerieWindowPane(g, 6.4, 1.68, frontZ + 0.14, 2.1, 1.55);
    addCreepingVines(g, -8.6, 0.24, 4.03, 5.4, 1);
    addCreepingVines(g, 8.6, 0.24, 4.03, 5.4, -1);
    return g;
  };

  // --- 15. COMPUTER LAB (V-Truss Yellow & Dark-Brown Facade from comlab screenshot + 5 Interior Rooms: Front Office + 4 Computer Labs) ---
  const buildComputerLab = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_ComputerLab';
    const roofGroup = makeRoofGroup(g);
    const cl = COMPUTER_LAB_LAYOUT;
    const hallW = cl.maxX - cl.minX;
    const hallD = cl.frontZ - cl.backZ;
    const hallCz = (cl.backZ + cl.frontZ) * 0.5;
    const wallH = 3.35;
    const cyBase = 0.22;

    addBox(g, lot.width, 0.22, lot.depth, 0, 0.11, 0, mats.concreteMat, false);

    // Outer hollow 5-room shell (center entrance opens straight into Front Office!)
    const frontZ = addHollowHall(g, {
      w: hallW,
      h: wallH,
      d: hallD,
      cx: 0,
      cyBase,
      cz: hallCz,
      wallMat: mats.yellowWallMat,
      doorX: lot.doorX,
      doorW: cl.doors.mainW,
      doorH: 2.38,
      ceilingMat: mats.creamWallMat,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
    });

    // Upper clerestory monitor + veranda fascia beam + crisp signboard
    addBox(roofGroup, 11.4, 0.88, 4.4, 0, 3.98, -0.8, mats.creamWallMat);
    addBox(roofGroup, 11.8, 0.14, 4.7, 0, 4.46, -0.8, mats.darkBrownMat, false);
    addBox(g, 28.0, 0.38, 1.85, 0, 3.55, cl.frontZ + 0.9, mats.darkBrownMat);
    addBox(g, 6.2, 0.46, 2.2, 0, 3.5, cl.frontZ + 1.15, mats.darkBrownMat);

    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.6, 0.78)), mats.compLabSignMat);
    sign.position.set(0, 4.18, cl.frontZ + 2.28);
    g.add(sign);
    addBox(g, 5.8, 0.84, 0.14, 0, 4.18, cl.frontZ + 2.19, mats.darkBrownMat);

    // 3 signature horizontal dark-brown louver trim strips across front facade
    for (const sy of [2.8, 3.03, 3.25]) {
      addBox(g, 27.2, 0.08, 0.1, 0, sy, frontZ + 0.15, mats.darkBrownMat, false);
    }

    // Twin slanted stone entry piers + open double glass front entrance doors
    addEntranceDoorPortal(g, 0, cyBase, frontZ + 0.12, cl.doors.mainW, 2.38, mats.darkBrownMat, 'glass');
    for (const sx of [-1.85, 1.85]) {
      const stonePier = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 3.4, 0.56)), mats.stonePierMat)
      );
      stonePier.position.set(sx, 1.85, cl.frontZ + 1.48);
      stonePier.rotation.z = sx < 0 ? -0.1 : 0.1;
      g.add(stonePier);
    }

    // Iconic dark-brown V/W truss colonnade across left & right front veranda wings
    const addVStrut = (xBottom: number, xTop: number) => {
      const dx = xTop - xBottom;
      const dy = 3.25;
      const len = Math.hypot(dx, dy);
      const strut = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, len, 0.36)), mats.darkBrownMat)
      );
      strut.position.set((xBottom + xTop) * 0.5, 1.78, cl.frontZ + 1.42);
      strut.rotation.z = -Math.atan2(dx, dy);
      g.add(strut);
    };
    for (const [xb, xt] of [
      [-13.1, -11.5],
      [-9.9, -11.5],
      [-9.9, -8.3],
      [-6.7, -8.3],
      [-6.7, -5.1],
      [-3.5, -5.1],
      [3.5, 5.1],
      [6.7, 5.1],
      [6.7, 8.3],
      [9.9, 8.3],
      [9.9, 11.5],
      [13.1, 11.5],
    ]) {
      addVStrut(xb, xt);
    }

    // Large front window bays looking into Lab 1 (left) & Lab 2 (right) + Office sidelights
    for (const wx of [-11.3, -7.3, 7.3, 11.3]) {
      addWindowGrid(g, wx, 1.5, frontZ + 0.16, 2.8, 1.9, 3, 2, mats.darkBrownMat);
    }
    addShrubRow(
      g,
      [
        [-12.2, cl.frontZ + 2.05, 0.92],
        [-9.4, cl.frontZ + 2.05, 1.02],
        [-6.6, cl.frontZ + 2.05, 0.95],
        [-4.0, cl.frontZ + 2.05, 0.9],
        [4.0, cl.frontZ + 2.05, 0.9],
        [6.6, cl.frontZ + 2.05, 0.95],
        [9.4, cl.frontZ + 2.05, 1.02],
        [12.2, cl.frontZ + 2.05, 0.92],
      ],
      true
    );
    addBoardedPlanks(g, -11.3, 1.5, frontZ + 0.17, 2.6, 1.75);
    addBoardedPlanks(g, 11.3, 1.5, frontZ + 0.17, 2.6, 1.75);
    addEerieWindowPane(g, -7.3, 1.5, frontZ + 0.14, 2.6, 1.75);
    addCreepingVines(g, -13.1, 0.22, cl.frontZ + 1.55, 3.2, 1);
    addCreepingVines(g, 13.1, 0.22, cl.frontZ + 1.55, 3.2, -1);

    // --- INTERIOR 5-ROOM PARTITIONS (Office + 4 Computer Labs) ---
    const addPartitionWithOpenings = (
      z: number,
      minX: number,
      maxX: number,
      openings: { cx: number; w: number; h: number }[]
    ) => {
      const sorted = [...openings].sort((a, b) => a.cx - b.cx);
      const thick = 0.22;
      const midY = cyBase + wallH * 0.5;
      let cursor = minX;
      for (const op of sorted) {
        const gL = op.cx - op.w * 0.5;
        const gR = op.cx + op.w * 0.5;
        if (gL > cursor + 0.08) {
          addBox(g, gL - cursor, wallH, thick, (cursor + gL) * 0.5, midY, z, mats.creamWallMat);
        }
        if (wallH - op.h > 0.1) {
          addBox(
            g,
            op.w,
            wallH - op.h,
            thick,
            op.cx,
            cyBase + op.h + (wallH - op.h) * 0.5,
            z,
            mats.creamWallMat
          );
        }
        // Dark brown interior door frame jambs + lintel
        addBox(g, 0.1, op.h, 0.28, gL + 0.04, cyBase + op.h * 0.5, z, mats.darkBrownMat, false);
        addBox(g, 0.1, op.h, 0.28, gR - 0.04, cyBase + op.h * 0.5, z, mats.darkBrownMat, false);
        addBox(g, op.w + 0.12, 0.1, 0.28, op.cx, cyBase + op.h + 0.05, z, mats.darkBrownMat, false);
        cursor = Math.max(cursor, gR);
      }
      if (maxX > cursor + 0.08) {
        addBox(g, maxX - cursor, wallH, thick, (cursor + maxX) * 0.5, midY, z, mats.creamWallMat);
      }
    };

    // Front row wall (separates Office, Lab 1, Lab 2 from Hallway)
    addPartitionWithOpenings(cl.hallFrontZ, cl.minX + 0.28, cl.maxX - 0.28, [
      { cx: cl.doors.lab1X, w: cl.doors.frontLabW, h: 2.3 },
      { cx: cl.doors.officeRearX, w: cl.doors.officeRearW, h: 2.3 },
      { cx: cl.doors.lab2X, w: cl.doors.frontLabW, h: 2.3 },
    ]);
    // Back row wall (separates Hallway from Lab 3 & Lab 4)
    addPartitionWithOpenings(cl.hallBackZ, cl.minX + 0.28, cl.maxX - 0.28, [
      { cx: cl.doors.lab3X, w: cl.doors.backLabW, h: 2.3 },
      { cx: cl.doors.lab4X, w: cl.doors.backLabW, h: 2.3 },
    ]);

    // Room cross dividers (Office west/east + Back Lab 3/4 divider)
    const frontRowD = cl.frontZ - cl.hallFrontZ;
    const frontRowCz = (cl.hallFrontZ + cl.frontZ) * 0.5;
    addBox(g, 0.22, wallH, frontRowD, cl.officeMinX, cyBase + wallH * 0.5, frontRowCz, mats.creamWallMat);
    addBox(g, 0.22, wallH, frontRowD, cl.officeMaxX, cyBase + wallH * 0.5, frontRowCz, mats.creamWallMat);

    const backRowD = cl.hallBackZ - cl.backZ;
    const backRowCz = (cl.backZ + cl.hallBackZ) * 0.5;
    addBox(g, 0.22, wallH, backRowD, cl.backMidX, cyBase + wallH * 0.5, backRowCz, mats.creamWallMat);

    // Interior room plaques over every doorway inside hallway
    const addRoomPlaque = (x: number, z: number, rotY: number, mat: THREE.Material) => {
      const plaque = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.15, 0.42)), mat);
      plaque.position.set(x, cyBase + 2.62, z);
      plaque.rotation.y = rotY;
      g.add(plaque);
    };
    addRoomPlaque(cl.doors.officeRearX, cl.hallFrontZ + 0.13, 0, mats.compOfficeSignMat);
    addRoomPlaque(cl.doors.officeRearX, cl.hallFrontZ - 0.13, Math.PI, mats.compOfficeSignMat);
    addRoomPlaque(cl.doors.lab1X, cl.hallFrontZ - 0.13, Math.PI, mats.compRoomSignMats[0]);
    addRoomPlaque(cl.doors.lab2X, cl.hallFrontZ - 0.13, Math.PI, mats.compRoomSignMats[1]);
    addRoomPlaque(cl.doors.lab3X, cl.hallBackZ + 0.13, 0, mats.compRoomSignMats[2]);
    addRoomPlaque(cl.doors.lab4X, cl.hallBackZ + 0.13, 0, mats.compRoomSignMats[3]);

    // Ceiling fluorescent light panels across Office, Hallway, and all 4 Computer Labs (inside roofGroup for Cutaway)
    [
      [-9.2, 2.3],
      [0, 2.3],
      [9.2, 2.3],
      [-6.8, -0.35],
      [0, -0.35],
      [6.8, -0.35],
      [-6.9, -3.9],
      [6.9, -3.9],
    ].forEach(([lx, lz], idx) => {
      const ch = (idx + 1) % 4;
      addBox(roofGroup, 2.2, 0.06, 0.45, lx, cyBase + wallH - 0.24, lz, mats.ceilingStripMats[ch], false);
      if (idx === 0 || idx === 1 || idx === 2 || idx === 6 || idx === 7) {
        registerCeilingLight(lot, lx, cyBase + wallH - 0.45, lz, ch);
      }
    });

    // --- ROOM 1 (FRONT): OFFICE FURNITURE (Reception/Faculty Desks + Chairs + Filing Cabinets) ---
    for (const dir of [-1, 1] as const) {
      const dx = dir * 2.85;
      addBox(g, 2.0, 0.08, 0.85, dx, cyBase + 0.74, 2.3, mats.deskWoodMat);
      addBox(g, 1.9, 0.7, 0.08, dx, cyBase + 0.35, 2.66, mats.darkBrownMat);
      addBox(g, 0.08, 0.7, 0.78, dx - 0.9, cyBase + 0.35, 2.3, mats.darkBrownMat);
      addBox(g, 0.08, 0.7, 0.78, dx + 0.9, cyBase + 0.35, 2.3, mats.darkBrownMat);
      // West filing cabinet (east side holds the hollow hideable Server Cabinet)
      if (dir === -1) {
        addBox(g, 0.65, 1.65, 0.6, dir * 4.1, cyBase + 0.825, 1.35, mats.darkSteelMat);
      }
    }
    addBox(g, 1.6, 1.0, 0.06, -4.46, cyBase + 1.65, 2.4, mats.boardCorkMat, false);
    addBox(g, 1.6, 1.0, 0.06, 4.46, cyBase + 1.65, 2.4, mats.boardWhiteMat, false);

    // Whiteboards inside all 4 Computer Rooms
    addBox(g, 0.06, 1.05, 2.2, -13.48, cyBase + 1.65, 2.3, mats.boardWhiteMat, false);
    addBox(g, 0.06, 1.05, 2.2, 13.48, cyBase + 1.65, 2.3, mats.boardWhiteMat, false);
    addBox(g, 3.6, 1.1, 0.06, -6.9, cyBase + 1.75, cl.backZ + 0.32, mats.boardWhiteMat, false);
    addBox(g, 3.6, 1.1, 0.06, 6.9, cyBase + 1.75, cl.backZ + 0.32, mats.boardWhiteMat, false);

    // --- 4 COMPUTER LAB ROOMS: INSTANCED WORKSTATIONS (48 Student PCs + 2 Office PCs = 50 PCs!) ---
    interface PcStation {
      x: number;
      z: number;
      yaw: number;
    }
    const stations: PcStation[] = [
      // Office admin PCs
      { x: -2.85, z: 2.3, yaw: Math.PI * 0.5 },
      { x: 2.85, z: 2.3, yaw: -Math.PI * 0.5 },
    ];
    // Lab 1 (Front-Left): 4 stations along West wall facing +X, 4 along East divider facing -X
    for (let i = 0; i < 4; i++) {
      const sz = 1.25 + i * 0.72;
      stations.push({ x: -12.75, z: sz, yaw: Math.PI * 0.5 });
      stations.push({ x: -5.65, z: sz, yaw: -Math.PI * 0.5 });
      // Lab 2 (Front-Right): 4 stations along West divider facing +X, 4 along East wall facing -X
      stations.push({ x: 5.65, z: sz, yaw: Math.PI * 0.5 });
      stations.push({ x: 12.75, z: sz, yaw: -Math.PI * 0.5 });
    }
    // Lab 3 (Back-Left) & Lab 4 (Back-Right): 2 rows x 4 PCs per side = 16 PCs each!
    for (const zRow of [-2.9, -4.95]) {
      for (const sx of [-12.2, -11.1, -10.0, -8.9, -4.9, -3.8, -2.7, -1.6]) {
        stations.push({ x: sx, z: zRow, yaw: Math.PI }); // facing rear whiteboard (-Z)
      }
      for (const sx of [1.6, 2.7, 3.8, 4.9, 8.9, 10.0, 11.1, 12.2]) {
        stations.push({ x: sx, z: zRow, yaw: Math.PI });
      }
    }

    const n = stations.length;
    const deskTopInst = new THREE.InstancedMesh(trackGeo(new THREE.BoxGeometry(0.96, 0.06, 0.62)), mats.deskWoodMat, n);
    const deskLegInst = new THREE.InstancedMesh(trackGeo(new THREE.BoxGeometry(0.9, 0.7, 0.06)), mats.darkSteelMat, n);
    const monFrameInst = new THREE.InstancedMesh(trackGeo(new THREE.BoxGeometry(0.56, 0.36, 0.045)), mats.pcTowerMat, n);
    const monScreenInst = new THREE.InstancedMesh(trackGeo(new THREE.PlaneGeometry(0.5, 0.3)), mats.monitorScreenMat, n);
    const towerInst = new THREE.InstancedMesh(trackGeo(new THREE.BoxGeometry(0.18, 0.4, 0.38)), mats.pcTowerMat, n);
    const kbdInst = new THREE.InstancedMesh(trackGeo(new THREE.BoxGeometry(0.36, 0.025, 0.13)), mats.darkSteelMat, n);
    const chairSeatInst = new THREE.InstancedMesh(trackGeo(new THREE.BoxGeometry(0.42, 0.06, 0.42)), mats.chairTealMat, n);
    const chairBackInst = new THREE.InstancedMesh(trackGeo(new THREE.BoxGeometry(0.4, 0.42, 0.05)), mats.chairTealMat, n);

    const dummy = new THREE.Object3D();
    const placeLocal = (
      inst: THREE.InstancedMesh,
      idx: number,
      st: PcStation,
      ox: number,
      oy: number,
      oz: number,
      extraYaw = 0
    ) => {
      const c = Math.cos(st.yaw);
      const s = Math.sin(st.yaw);
      dummy.position.set(st.x + ox * c + oz * s, cyBase + oy, st.z - ox * s + oz * c);
      dummy.rotation.set(0, st.yaw + extraYaw, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    };

    stations.forEach((st, idx) => {
      const isOffice = idx < 2;
      if (isOffice) {
        // Admin desk already added; put monitor, tower, keyboard, and chair behind desk
        placeLocal(deskTopInst, idx, st, 0, -5, 0); // hide duplicate desktop under floor for 2 office desks
        placeLocal(deskLegInst, idx, st, 0, -5, 0);
      } else {
        placeLocal(deskTopInst, idx, st, 0, 0.74, 0);
        placeLocal(deskLegInst, idx, st, 0, 0.35, 0.25);
      }
      placeLocal(monFrameInst, idx, st, -0.06, 1.0, 0.12);
      placeLocal(monScreenInst, idx, st, -0.06, 1.0, 0.095, Math.PI);
      placeLocal(towerInst, idx, st, 0.32, 0.97, 0.06);
      placeLocal(kbdInst, idx, st, -0.06, 0.78, -0.14);
      placeLocal(chairSeatInst, idx, st, 0, 0.45, -0.52);
      placeLocal(chairBackInst, idx, st, 0, 0.69, -0.71);
    });

    for (const inst of [
      deskTopInst,
      deskLegInst,
      monFrameInst,
      monScreenInst,
      towerInst,
      kbdInst,
      chairSeatInst,
      chairBackInst,
    ]) {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      g.add(inst);
    }

    // Extra hallway technician tables + chairs, interior crimson blood splatters, and tall hideable cabinets
    addSideTableWithChair(g, -12.8, cyBase, -0.35, 1, true);
    addSideTableWithChair(g, 12.8, cyBase, -0.35, -1, false);
    addInteriorBloodPuddle(g, 0.75, cyBase, 2.05, 0.68, 0.48, 0.3);
    addInteriorBloodPuddle(g, -4.4, cyBase, -0.35, 0.78, 0.46, -0.35);
    addInteriorBloodPuddle(g, 4.4, cyBase, -0.35, 0.64, 0.42, 0.45);
    addInteriorBloodPuddle(g, -9.2, cyBase, 2.15, 0.74, 0.52, 0.2);
    addInteriorBloodPuddle(g, 9.2, cyBase, 2.25, 0.68, 0.48, -0.6);
    addInteriorBloodPuddle(g, -6.8, cyBase, -3.9, 0.82, 0.55, 0.4);
    addInteriorBloodPuddle(g, 6.8, cyBase, -3.9, 0.76, 0.52, -0.45);
    for (const cab of getSchoolCabinetsForLot(lot)) {
      addSchoolHideCabinet(g, cab, cyBase);
    }

    return g;
  };

  // --- 16. CAMPUS HOSTEL (2-story cream & terracotta residence hall outside West Loop + 5 1F guest suites/dining) ---
  const buildHostel = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_Hostel';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.22, lot.depth, 0, 0.11, 0, mats.concreteMat, false);

    const stairSpec = getTwoStoryStairSpec(lot);
    const frontZ1 = addHollowHall(g, {
      w: 16.6,
      h: 2.95,
      d: 7.2,
      cx: 0,
      cyBase: 0.22,
      cz: -0.4,
      wallMat: mats.creamWallMat,
      doorX: lot.doorX,
      doorW: 2.4,
      doorH: 2.35,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
      skipCeiling: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.hostel, roofGroup, 0.22, 2.95, mats.creamWallMat, 0, stairSpec);

    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS.hostel, roofGroup, mats.creamWallMat, mats.creamWallMat);
    addGableRoof(roofGroup, 17.2, 8.4, 6.15, 1.4, mats.redRoofMat, mats.creamWallMat);

    // 2F Balcony deck + terracotta frieze + sign
    addBox(g, 16.8, 0.22, 1.5, 0, 3.2, 3.35, mats.terracottaBandMat);
    addBox(g, 16.8, 0.78, 0.16, 0, 3.68, 4.02, mats.darkBrownMat);
    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.6, 0.72)), mats.hostelSignMat);
    sign.position.set(0, 3.68, 4.12);
    g.add(sign);

    addEntranceDoorPortal(g, 0, 0.22, frontZ1 + 0.12, 2.4, 2.35, mats.darkBrownMat, 'wood');
    for (const wx of [-5.8, -2.9, 2.9, 5.8]) {
      addWindowGrid(g, wx, 1.65, frontZ1 + 0.16, 2.1, 1.5, 3, 2, mats.darkBrownMat);
      addRearWindowGrid(g, wx, 1.65, -4.03, 2.1, 1.45, 3, 2, mats.darkBrownMat);
    }
    addBoardedPlanks(g, -5.8, 1.65, frontZ1 + 0.17, 2.0, 1.4);
    addCreepingVines(g, -8.1, 0.22, frontZ1 + 0.18, 5.5, 1);
    return g;
  };

  // --- 17. CAMPUS CLINIC (Clean white + teal medical cross clinic outside West Loop + 5 medical/dental rooms) ---
  const buildClinic = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_Clinic';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.22, lot.depth, 0, 0.11, 0, mats.concreteMat, false);

    const frontZ = addHollowHall(g, {
      w: 14.6,
      h: 3.3,
      d: 6.8,
      cx: 0,
      cyBase: 0.22,
      cz: -0.4,
      wallMat: mats.whiteTrimMat,
      doorX: lot.doorX,
      doorW: 2.5,
      doorH: 2.38,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.clinic, roofGroup, 0.22, 3.3, mats.whiteTrimMat);
    addBox(roofGroup, 15.0, 0.35, 7.6, 0, 3.7, -0.2, mats.tealRoofMat);
    // Ambulance / patient drop-off canopy
    addBox(g, 5.2, 0.18, 2.6, 0, 2.92, 3.9, mats.whiteTrimMat);
    addBox(g, 5.2, 0.1, 2.6, 0, 3.04, 3.9, mats.tealRoofMat, false);
    for (const px of [-2.2, 2.2]) {
      addBox(g, 0.28, 2.75, 0.28, px, 1.55, 4.9, mats.tealRoofMat);
    }

    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.8, 0.78)), mats.clinicSignMat);
    sign.position.set(0, 3.35, 3.72);
    g.add(sign);

    // Bold Red Cross Medical Emblem above canopy
    addBox(roofGroup, 0.9, 0.28, 0.12, 0, 4.18, 3.72, mats.flowerRedMat, false);
    addBox(roofGroup, 0.28, 0.9, 0.12, 0, 4.18, 3.72, mats.flowerRedMat, false);

    addEntranceDoorPortal(g, 0, 0.22, frontZ + 0.12, 2.5, 2.38, mats.darkSteelMat, 'glass');
    for (const wx of [-4.6, 4.6]) {
      addWindowGrid(g, wx, 1.75, frontZ + 0.16, 3.2, 1.65, 4, 2, mats.darkSteelMat);
      addRearWindowGrid(g, wx, 1.75, -3.83, 3.0, 1.45, 4, 2, mats.darkSteelMat);
    }
    addBoardedPlanks(g, -4.6, 1.75, frontZ + 0.17, 3.0, 1.55);
    addEerieWindowPane(g, 4.6, 1.75, frontZ + 0.14, 3.0, 1.55);
    addCreepingVines(g, -7.1, 0.22, frontZ + 0.18, 3.2, 1);
    return g;
  };

  // --- 18. GRADUATE SCHOOL (2-story stately pillared academic hall outside NE Loop + 5 1F research/seminar rooms) ---
  const buildGraduateSchool = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_GraduateSchool';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.24, lot.depth, 0, 0.12, 0, mats.concreteMat, false);

    const stairSpec = getTwoStoryStairSpec(lot);
    const frontZ1 = addHollowHall(g, {
      w: 18.6,
      h: 3.1,
      d: 7.2,
      cx: 0,
      cyBase: 0.24,
      cz: -0.4,
      wallMat: mats.creamWallMat,
      doorX: lot.doorX,
      doorW: 2.6,
      doorH: 2.4,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
      skipCeiling: true,
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS['graduate-school'], roofGroup, 0.24, 3.1, mats.creamWallMat, 0, stairSpec);

    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS['graduate-school'], roofGroup, mats.creamWallMat, mats.creamWallMat);
    addBox(roofGroup, 19.4, 0.52, 8.2, 0, 6.56, -0.1, mats.darkBrownMat);

    // Tall full-height architectural portico piers + cornice sign
    for (const px of [-7.5, -3.5, 3.5, 7.5]) {
      addBox(g, 0.56, 3.1, 0.62, px, 1.75, 3.65, mats.tanPierMat);
      addBox(g, 0.56, 3.1, 0.62, px, 4.85, 3.65, mats.tanPierMat);
    }
    addBox(g, 7.8, 0.7, 1.5, 0, 3.45, 3.65, mats.darkBrownMat);
    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(6.6, 0.82)), mats.gradSchoolSignMat);
    sign.position.set(0, 6.58, 4.02);
    roofGroup.add(sign);

    addEntranceDoorPortal(g, 0, 0.24, frontZ1 + 0.12, 2.6, 2.4, mats.darkBrownMat, 'glass');
    for (const wx of [-5.5, 5.5]) {
      addWindowGrid(g, wx, 1.72, frontZ1 + 0.16, 2.8, 1.75, 3, 2, mats.darkBrownMat);
      addRearWindowGrid(g, wx, 1.72, -4.03, 2.8, 1.55, 3, 2, mats.darkBrownMat);
    }
    addBoardedPlanks(g, 5.5, 1.72, frontZ1 + 0.17, 2.6, 1.65);
    addCreepingVines(g, -7.5, 0.24, 3.96, 5.6, 1);
    return g;
  };

  // --- 19. GYMNASIUM (Full Enclosed DEBESMSCAT Athletic Gymnasium with South + North Double Doors, Court, Hoops & Gear Lockers) ---
  const buildGymnasium = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_Gymnasium';
    const roofGroup = makeRoofGroup(g);
    const gm = GYMNASIUM_LAYOUT;
    const hallW = gm.maxX - gm.minX;
    const hallD = gm.frontZ - gm.backZ;
    const hallCz = (gm.backZ + gm.frontZ) * 0.5;
    const wallH = 5.6;
    const cyBase = 0.22;

    addBox(g, lot.width, 0.22, lot.depth, 0, 0.11, 0, mats.concreteMat, false);
    addBox(g, 20.6, 0.04, 8.2, 0, 0.24, hallCz, mats.tealRoofMat, false);
    addBox(g, 0.16, 0.02, 8.2, 0, 0.265, hallCz, mats.whiteTrimMat, false);
    const midRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(1.5, 1.66, 24)), mats.whiteTrimMat);
    midRing.rotation.x = -Math.PI * 0.5;
    midRing.position.set(0, 0.27, hallCz);
    g.add(midRing);

    // Exterior perimeter walls with South (Field side) & North (Top Loop side) wide double doorways
    const segW = (hallW - gm.doorW) * 0.5;
    for (const pz of [gm.backZ, gm.frontZ]) {
      addBox(g, segW, wallH, 0.28, gm.minX + segW * 0.5, cyBase + wallH * 0.5, pz, mats.creamWallMat);
      addBox(g, segW, wallH, 0.28, gm.maxX - segW * 0.5, cyBase + wallH * 0.5, pz, mats.creamWallMat);
      addBox(g, gm.doorW + 0.4, wallH - 3.0, 0.28, 0, cyBase + 3.0 + (wallH - 3.0) * 0.5, pz, mats.creamWallMat);
      addEntranceDoorPortal(g, 0, cyBase, pz + (pz > 0 ? 0.14 : -0.14), gm.doorW, 2.95, mats.darkSteelMat, 'glass');
    }
    addBox(g, 0.28, wallH, hallD, gm.minX, cyBase + wallH * 0.5, hallCz, mats.creamWallMat);
    addBox(g, 0.28, wallH, hallD, gm.maxX, cyBase + wallH * 0.5, hallCz, mats.creamWallMat);

    // Interior Bleacher Benches + Twin Basketball Hoops
    addBox(g, 16.4, 0.9, 1.15, 0, cyBase + 0.45, gm.backZ + 0.95, mats.terracottaBandMat);
    addBox(g, 6.0, 0.9, 1.15, -6.2, cyBase + 0.45, gm.frontZ - 0.95, mats.terracottaBandMat);
    addBox(g, 6.0, 0.9, 1.15, 6.2, cyBase + 0.45, gm.frontZ - 0.95, mats.terracottaBandMat);

    for (const dir of [-1, 1] as const) {
      addBox(g, 0.18, 3.0, 0.18, dir * 10.6, cyBase + 1.5, hallCz, mats.darkSteelMat);
      addBox(g, 0.8, 0.14, 0.14, dir * 10.2, cyBase + 2.95, hallCz, mats.darkSteelMat);
      addBox(g, 0.08, 1.0, 1.5, dir * 9.8, cyBase + 3.08, hallCz, mats.whiteTrimMat, false);
      addBox(g, 0.42, 0.06, 0.42, dir * 9.5, cyBase + 2.75, hallCz, mats.flowerRedMat, false);
    }

    // Sports Gear Cabinets + Interior Clerestory Light Strips
    for (const cab of getSchoolCabinetsForLot(lot)) {
      addSchoolHideCabinet(g, cab, cyBase);
    }
    for (const lx of [-6.5, 0, 6.5]) {
      const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.08, 0.35)), mats.ceilingStripMats[0]);
      strip.position.set(lx, cyBase + wallH - 0.25, hallCz);
      roofGroup.add(strip);
      registerCeilingLight(lot, lx, cyBase + wallH - 0.3, hallCz, 0);
    }

    addGableRoof(roofGroup, lot.width, lot.depth, cyBase + wallH, 2.2, mats.tealRoofMat, mats.whiteTrimMat);
    addBox(g, 7.6, 1.1, 0.25, 0, cyBase + wallH - 0.4, gm.frontZ + 0.16, mats.tealRoofMat);
    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.0, 0.95)), mats.gymnasiumSignMat);
    sign.position.set(0, cyBase + wallH - 0.4, gm.frontZ + 0.3);
    g.add(sign);

    for (const wx of [-8.8, -4.4, 4.4, 8.8]) {
      addWindowGrid(g, wx, cyBase + 3.8, gm.frontZ + 0.16, 2.8, 1.15, 3, 1, mats.darkSteelMat);
      addRearWindowGrid(g, wx, cyBase + 3.8, gm.backZ - 0.16, 2.8, 1.15, 3, 1, mats.darkSteelMat);
    }
    addCreepingVines(g, -13.2, cyBase, gm.frontZ + 0.16, 4.6, 1);
    addCreepingVines(g, 13.2, cyBase, gm.frontZ + 0.16, 4.6, -1);
    return g;
  };

  // --- 20. NSTP BUILDING (ROTC / CWTS Command Hall near Athletic Field + 5 Interior Rooms) ---
  const buildNSTP = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_NSTP';
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.22, lot.depth, 0, 0.11, 0, mats.concreteMat, false);

    const plan = FIVE_ROOM_BUILDING_PLANS.nstp;
    const frontZ = addHollowHall(g, {
      w: plan.maxX - plan.minX,
      h: 3.15,
      d: plan.frontZ - plan.backZ,
      cx: 0,
      cyBase: 0.22,
      cz: (plan.backZ + plan.frontZ) * 0.5,
      wallMat: mats.creamWallMat,
      doorX: lot.doorX,
      doorW: 2.3,
      doorH: 2.35,
      ceilingMat: mats.whiteTrimMat,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
    });
    buildFiveRoomInterior(g, lot, plan, roofGroup, 0.22, 3.15, mats.creamWallMat);
    addGableRoof(roofGroup, lot.width + 0.4, lot.depth - 0.4, 3.4, 1.15, mats.tealRoofMat, mats.creamWallMat);

    addBox(g, 5.4, 0.58, 1.8, 0, 3.1, 3.3, mats.darkBrownMat);
    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.8, 0.58)), mats.nstpSignMat);
    sign.position.set(0, 3.1, 4.22);
    g.add(sign);

    for (const px of [-2.1, 2.1]) {
      addBox(g, 0.34, 2.95, 0.34, px, 1.65, 3.85, mats.tanPierMat);
    }
    addEntranceDoorPortal(g, 0, 0.22, frontZ + 0.12, 2.3, 2.35, mats.darkBrownMat, 'wood');
    for (const wx of [-5.0, 5.0]) {
      addWindowGrid(g, wx, 1.68, frontZ + 0.16, 2.4, 1.5, 3, 2, mats.darkBrownMat);
      addRearWindowGrid(g, wx, 1.68, plan.backZ - 0.16, 2.4, 1.4, 3, 2, mats.darkBrownMat);
    }
    const pole = setShadow(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.05, 5.2, 8)), mats.flagPoleMat)
    );
    pole.position.set(6.8, 2.7, 3.8);
    g.add(pole);
    addCreepingVines(g, -7.5, 0.22, frontZ + 0.16, 2.8, 1);
    return g;
  };

  // --- 21. CLASSROOM BLOCKS (1F & 2F Academic Classrooms across Pages 1, 2, and 4 + 5 Interior Rooms) ---
  const buildClassroomBuilding = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = `Building_${lot.key}`;
    const roofGroup = makeRoofGroup(g);
    const plan = FIVE_ROOM_BUILDING_PLANS[lot.key as FiveRoomExtraKey];
    const stairSpec = getTwoStoryStairSpec(lot);
    const wallH = stairSpec ? stairSpec.wallH1 : 3.05;
    const hallW = plan.maxX - plan.minX;
    const hallD = plan.frontZ - plan.backZ;
    const hallCz = (plan.backZ + plan.frontZ) * 0.5;
    const wallMat = lot.key === 'classroom-row' ? mats.yellowWallMat : mats.creamWallMat;

    addBox(g, lot.width, 0.22, lot.depth, 0, 0.11, 0, mats.concreteMat, false);
    const frontZ = addHollowHall(g, {
      w: hallW,
      h: wallH,
      d: hallD,
      cx: 0,
      cyBase: 0.22,
      cz: hallCz,
      wallMat,
      doorX: lot.doorX,
      doorW: 2.3,
      doorH: 2.32,
      ceilingMat: mats.whiteTrimMat,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
      skipCeiling: Boolean(stairSpec),
    });
    buildFiveRoomInterior(g, lot, plan, roofGroup, 0.22, wallH, mats.creamWallMat, 0, stairSpec);

    if (stairSpec) {
      buildTwoStoryUpperLevel(g, lot, plan, roofGroup, mats.yellowWallMat, mats.creamWallMat);
      addGableRoof(roofGroup, lot.width + 0.4, lot.depth - 0.3, stairSpec.cyBase2 + stairSpec.wallH2 + 0.1, 1.35, mats.redRoofMat, mats.creamWallMat);
    } else {
      addGableRoof(roofGroup, lot.width + 0.4, lot.depth - 0.3, 0.22 + wallH + 0.1, 1.15, mats.redRoofMat, mats.creamWallMat);
    }

    addBox(g, 5.2, 0.55, 1.5, 0, 3.08, frontZ + 0.55, mats.darkBrownMat);
    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.6, 0.55)), mats.classroomSignMat);
    sign.position.set(0, 3.08, frontZ + 1.32);
    g.add(sign);

    if (lot.key === 'classroom-row') {
      addEntranceDoorPortal(g, 0, 0.22, frontZ + 0.12, 2.3, 2.32, mats.darkBrownMat, 'wood');
      for (const sideDoorX of [-7.0, 7.0]) {
        addEntranceDoorPortal(g, sideDoorX, 0.22, frontZ + 0.12, 1.85, 2.24, mats.darkBrownMat, 'wood');
      }
      for (const wx of [-9.2, -3.5, 3.5, 9.2]) {
        addWindowGrid(g, wx, 1.65, frontZ + 0.16, 1.9, 1.38, 2, 2, mats.darkBrownMat);
      }
      for (const wx of [-6.8, 6.8]) {
        addRearWindowGrid(g, wx, 1.65, plan.backZ - 0.16, 2.4, 1.4, 3, 2, mats.darkBrownMat);
      }
      addFrontPicketFence(g, lot.width - 0.4, lot.depth * 0.5 + 0.9, 2.8, 0);
      addBoardedPlanks(g, -9.2, 1.65, frontZ + 0.17, 1.8, 1.3);
    } else {
      addEntranceDoorPortal(g, 0, 0.22, frontZ + 0.12, 2.3, 2.32, mats.darkBrownMat, 'wood');
      const winStep = Math.max(4.4, hallW * 0.32);
      for (const wx of [-winStep, winStep]) {
        addWindowGrid(g, wx, 1.65, frontZ + 0.16, 2.4, 1.45, 3, 2, mats.darkBrownMat);
        addRearWindowGrid(g, wx, 1.65, plan.backZ - 0.16, 2.4, 1.4, 3, 2, mats.darkBrownMat);
      }
      if (lot.key === 'classroom-2f') {
        addFrontPicketFence(g, lot.width - 0.4, lot.depth * 0.5 + 0.9, 2.8, 0);
      }
      addBoardedPlanks(g, -winStep, 1.65, frontZ + 0.17, 2.2, 1.35);
    }
    addCreepingVines(g, plan.minX + 0.4, 0.22, frontZ + 0.16, stairSpec ? 5.2 : 2.8, 1);
    return g;
  };

  // --- 22. B-COURT & BLEACHERS (Outdoor basketball court + 3-tier bleachers on South side facing Court/Field) ---
  const buildBCourtBleacher = (lot: ExtraCampusLotSpec) => {
    const g = new THREE.Group();
    g.name = 'Building_BCourt_Bleacher';
    // Court centered at local Z = -2.5 (width 22, depth 13)
    addBox(g, 22.8, 0.12, 13.6, 0, 0.06, -2.5, mats.concreteMat, false);
    addBox(g, 20.6, 0.03, 11.4, 0, 0.13, -2.5, mats.slateRoofMat, false);
    addBox(g, 0.16, 0.02, 11.4, 0, 0.15, -2.5, mats.whiteTrimMat, false);
    const midRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(1.5, 1.65, 24)), mats.whiteTrimMat);
    midRing.rotation.x = -Math.PI * 0.5;
    midRing.position.set(0, 0.155, -2.5);
    g.add(midRing);

    // Basketball hoops at West & East ends
    for (const dir of [-1, 1] as const) {
      addBox(g, 0.16, 3.0, 0.16, dir * 10.0, 1.62, -2.5, mats.darkSteelMat);
      addBox(g, 0.8, 0.12, 0.12, dir * 9.6, 3.05, -2.5, mats.darkSteelMat);
      addBox(g, 0.08, 1.0, 1.55, dir * 9.2, 3.18, -2.5, mats.whiteTrimMat, false);
      addBox(g, 0.42, 0.05, 0.42, dir * 8.95, 2.82, -2.5, mats.flowerRedMat, false);
    }

    // 3-Tier Concrete & Maroon Bleachers at South side split by a 2.8m center aisle
    for (const dir of [-1, 1] as const) {
      for (let tier = 0; tier < 3; tier++) {
        const ty = 0.25 + tier * 0.48;
        const tz = 7.4 + tier * 0.9;
        addBox(g, 6.6, 0.46, 0.9, dir * 4.7, ty, tz, mats.concreteMat);
        addBox(g, 6.4, 0.12, 0.62, dir * 4.7, ty + 0.26, tz, mats.terracottaBandMat, false);
      }
      addBox(g, 6.7, 1.9, 0.26, dir * 4.7, 0.95, 9.75, mats.darkBrownMat);
    }
    return g;
  };

  const group = new THREE.Group();
  group.name = 'DEBESMSCAT_Extra_Buildings';

  const exportGroup = new THREE.Group();
  exportGroup.name = 'DEBESMSCAT_Extra_Buildings_Collection';
  group.add(exportGroup);

  for (const lot of EXTRA_CAMPUS_LOTS) {
    let bGroup: THREE.Group;
    switch (lot.key) {
      case 'ccit':
        bGroup = buildCCIT(lot);
        break;
      case 'foodtech':
        bGroup = buildFoodtech(lot);
        break;
      case 'function-hall':
        bGroup = buildFunctionHall(lot);
        break;
      case 'engineering':
        bGroup = buildEngineering(lot);
        break;
      case 'library':
        bGroup = buildGeneralLibrary(lot);
        break;
      case 'old-library':
        bGroup = buildOldLibrary(lot);
        break;
      case 'yellow-bldg':
        bGroup = buildYellowBuilding(lot);
        break;
      case 'cit':
        bGroup = buildCIT(lot);
        break;
      case 'sciencelab':
        bGroup = buildScienceLab(lot);
        break;
      case 'registrar':
        bGroup = buildRegistrar(lot);
        break;
      case 'blue-bldg':
        bGroup = buildBlueBuilding(lot);
        break;
      case 'annex':
        bGroup = buildAnnex(lot);
        break;
      case 'student-center':
        bGroup = buildStudentCenter(lot);
        break;
      case 'abe':
        bGroup = buildABE(lot);
        break;
      case 'computer-lab':
        bGroup = buildComputerLab(lot);
        break;
      case 'hostel':
        bGroup = buildHostel(lot);
        break;
      case 'clinic':
        bGroup = buildClinic(lot);
        break;
      case 'graduate-school':
        bGroup = buildGraduateSchool(lot);
        break;
      case 'gymnasium':
        bGroup = buildGymnasium(lot);
        break;
      case 'nstp':
        bGroup = buildNSTP(lot);
        break;
      case 'bcourt-bleacher':
        bGroup = buildBCourtBleacher(lot);
        break;
      case 'classroom-south':
      case 'classroom-row':
      case 'classroom-2f':
      case 'classroom-east':
      case 'classroom-educ':
        bGroup = buildClassroomBuilding(lot);
        break;
    }
    bGroup.position.set(lot.x, 0, lot.z);
    bGroup.rotation.y = lot.rotY;
    exportGroup.add(bGroup);
  }

  // Merge static sub-meshes per building & per cutaway roof cap (including depthWrite:false glass) to slash draw calls
  const roofGroupSet = new Set<THREE.Object3D>(roofGroups);
  for (let i = 0; i < roofGroups.length; i++) {
    mergeStaticMeshesByMaterial(roofGroups[i], roofGroupSet, trackGeo, {
      includeTransparentDepthWriteFalse: true,
    });
  }
  for (let i = 0; i < exportGroup.children.length; i++) {
    const child = exportGroup.children[i];
    if (child instanceof THREE.Group) {
      mergeStaticMeshesByMaterial(child, roofGroupSet, trackGeo, {
        includeTransparentDepthWriteFalse: true,
      });
    }
  }

  // Pool of 2 dynamic interior flickering PointLights attached to whichever campus rooms are closest to the viewer/player
  const pooledInteriorLights = [0, 1].map(() => {
    const pt = new THREE.PointLight(0xbbe6c9, 0, 11.5, 1.85);
    group.add(pt);
    return pt;
  });
  const bestIndices = [-1, -1];
  const bestDistSq = [Infinity, Infinity];
  const channelSamples = [
    { factor: 0.4, isOn: true },
    { factor: 0.4, isOn: true },
    { factor: 0.4, isOn: true },
    { factor: 0.4, isOn: true },
  ];

  const triangleCount = countTriangles(group);

  return {
    group,
    exportGroup,
    triangleCount,
    setCutaway: (cutaway: boolean) => {
      for (const rg of roofGroups) {
        rg.visible = !cutaway;
      }
    },
    update: (elapsed: number, flicker: boolean, isNight = true, focusX = 0, focusZ = 90) => {
      for (let c = 0; c < 4; c++) {
        const s = evaluateFlickerChannel(elapsed, c, flicker, isNight);
        channelSamples[c] = s;
        mats.ceilingStripMats[c].emissiveIntensity = !isNight
          ? 0.55
          : s.isOn
            ? 0.62 * s.factor
            : 0.02;
      }

      // Select 2 closest interior ceiling nodes around active camera/player (zero allocations)
      bestIndices[0] = bestIndices[1] = -1;
      bestDistSq[0] = bestDistSq[1] = Infinity;
      for (let i = 0; i < interiorLightNodes.length; i++) {
        const node = interiorLightNodes[i];
        const dx = node.worldX - focusX;
        const dz = node.worldZ - focusZ;
        const d2 = dx * dx + dz * dz;
        if (d2 >= bestDistSq[1]) continue;
        let slot = 1;
        while (slot > 0 && d2 < bestDistSq[slot - 1]) {
          bestDistSq[slot] = bestDistSq[slot - 1];
          bestIndices[slot] = bestIndices[slot - 1];
          slot--;
        }
        bestDistSq[slot] = d2;
        bestIndices[slot] = i;
      }

      for (let p = 0; p < 2; p++) {
        const idx = bestIndices[p];
        const pt = pooledInteriorLights[p];
        if (idx < 0 || bestDistSq[p] > 55 * 55) {
          pt.intensity = 0;
          continue;
        }
        const node = interiorLightNodes[idx];
        pt.position.set(node.worldX, node.worldY, node.worldZ);
        const s = channelSamples[node.channel];
        pt.intensity = !isNight ? 0.55 : s.isOn ? 0.45 * s.factor : 0.0;
      }

      if (!flicker) {
        mats.eerieGlowWindowMat.emissiveIntensity = isNight ? 0.38 : 0.08;
        mats.eerieGlowWindowMat.emissive.setHex(0x6f8536);
        mats.monitorScreenMat.emissiveIntensity = 0.45;
      } else {
        const winSample = channelSamples[2];
        const bloodGlitch = isNight && Math.sin(elapsed * 1.9) > 0.88;
        mats.eerieGlowWindowMat.emissive.setHex(bloodGlitch ? 0x991b1b : 0x6f8536);
        mats.eerieGlowWindowMat.emissiveIntensity = isNight
          ? winSample.isOn
            ? bloodGlitch
              ? 0.78
              : 0.48 * winSample.factor
            : 0.03
          : 0.05;

        mats.monitorScreenMat.emissiveIntensity =
          Math.sin(elapsed * 31.0) < -0.58 ? 0.06 : 0.62;
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      mats.dispose();
    },
  };
}
