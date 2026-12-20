import * as THREE from 'three';
import { mergeStaticMeshesByMaterial } from '../utils/meshBatcher';
import {
  FLOOR_CUTOUTS,
  FloorFilterId,
  FloorIndex,
  getHouseWallSegments,
  HOUSE_CONSTANTS,
  HOUSE_DOORS,
  HOUSE_STAIRS,
} from './layout';
import { buildExteriorEnvironment } from './exteriorBuilder';
import { createHouseMaterials } from './materials';
import { evaluateFlickerChannel } from '../lighting/flickerPattern';

export interface HouseDynamicState {
  openedIds: Set<string>;
  hidingId: string | null;
  nearbyId: string | null;
  walkedInId: string | null;
  exitUnlocked: boolean;
}

export interface HorrorHouseRig {
  group: THREE.Group;
  exportGroup: THREE.Group;
  triangleCount: number;
  setFloorView: (filter: FloorFilterId, cutaway: boolean) => void;
  setStudyDigit: (digit: string) => void;
  setStandaloneGroundVisible: (visible: boolean) => void;
  update: (
    elapsed: number,
    delta: number,
    flicker: boolean,
    state: HouseDynamicState,
    isNight?: boolean
  ) => void;
  dispose: () => void;
}

interface AnimatedHinge {
  id: string;
  pivot: THREE.Object3D;
  axis: 'y' | 'z';
  closedValue: number;
  peekValue: number;
  openValue: number;
  current: number;
  type: 'rotate' | 'slideZ';
}

export function buildHorrorHouse(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  studyDigit: string
): HorrorHouseRig {
  const mats = createHouseMaterials(maxAnisotropy, studyDigit);
  const geometries: THREE.BufferGeometry[] = [];
  const hinges: AnimatedHinge[] = [];
  const lampPivots: { pivot: THREE.Group; phase: number; bulbMesh: THREE.Mesh }[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const setShadow = (mesh: THREE.Mesh, cast = true, receive = true) => {
    mesh.castShadow = !isSoftwareGl && cast;
    mesh.receiveShadow = !isSoftwareGl && receive;
    return mesh;
  };

  const group = new THREE.Group();
  group.name = 'CodeEscapeHorrorHouse';

  const exportGroup = new THREE.Group();
  exportGroup.name = 'CodeEscape3StoryHouse';
  group.add(exportGroup);

  const floorGroups: [THREE.Group, THREE.Group, THREE.Group] = [
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
  ];
  floorGroups[0].name = 'Floor1_Ground';
  floorGroups[1].name = 'Floor2_Middle';
  floorGroups[2].name = 'Floor3_Top';
  exportGroup.add(floorGroups[0], floorGroups[1], floorGroups[2]);

  const roofGroup = new THREE.Group();
  roofGroup.name = 'RoofAtticCap';
  exportGroup.add(roofGroup);

  const FH = HOUSE_CONSTANTS.floorHeight;

  // --- EXTERIOR GROUND, PORCH, CREEPY WOODS, UTILITY POLES & LEAVES ---
  const yardGround = setShadow(
    new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(66, 66)), mats.groundEarthMat),
    false,
    true
  );
  yardGround.name = 'House_YardGround';
  yardGround.rotation.x = -Math.PI * 0.5;
  yardGround.position.set(0, -0.16, 1.5);
  group.add(yardGround);

  const porchSlab = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.14, 2.35)), mats.porchConcreteMat),
    true,
    true
  );
  porchSlab.position.set(0, -0.06, 6.82);
  floorGroups[0].add(porchSlab);

  const step1 = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.1, 0.45)), mats.porchConcreteMat),
    false,
    true
  );
  step1.position.set(0, -0.11, 8.2);
  floorGroups[0].add(step1);

  for (const px of [-1.95, 1.95]) {
    const col = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 2.85, 0.16)), mats.oakWoodMat)
    );
    col.position.set(px, 1.42, 7.82);
    floorGroups[0].add(col);
  }
  const porchAwning = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.5, 0.14, 2.45)), mats.exteriorWallMat)
  );
  porchAwning.position.set(0, 2.88, 6.82);
  floorGroups[0].add(porchAwning);

  const exterior = buildExteriorEnvironment(mats, trackGeo, setShadow);
  group.add(exterior.group);

  // --- HELPER: FLOOR SLAB WITH OPTIONAL RECTANGULAR STAIR CUTOUT ---
  const addFloorSlab = (floor: FloorIndex) => {
    const fg = floorGroups[floor];
    const baseY = floor * FH;
    const thickness = 0.12;
    const centerY = baseY - thickness * 0.5;
    const cutout = FLOOR_CUTOUTS[floor];

    const addRectSlab = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      const w = maxX - minX;
      const d = maxZ - minZ;
      if (w < 0.02 || d < 0.02) return;
      const mesh = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, thickness, d)), mats.woodFloorMat),
        false,
        true
      );
      mesh.position.set((minX + maxX) * 0.5, centerY, (minZ + maxZ) * 0.5);
      fg.add(mesh);

      // Ceiling soffit panel directly underneath upper floors (floors 1 & 2)
      if (floor > 0) {
        const ceil = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(w, d)),
          mats.ceilingMat
        );
        ceil.rotation.x = Math.PI * 0.5;
        ceil.position.set((minX + maxX) * 0.5, centerY - thickness * 0.5 - 0.002, (minZ + maxZ) * 0.5);
        floorGroups[floor - 1].add(ceil);
      }
    };

    if (!cutout) {
      addRectSlab(-6.05, 6.05, -5.65, 5.65);
    } else {
      addRectSlab(-6.05, cutout.minX, -5.65, 5.65);
      addRectSlab(cutout.maxX, 6.05, -5.65, 5.65);
      addRectSlab(cutout.minX, cutout.maxX, -5.65, cutout.minZ);
      addRectSlab(cutout.minX, cutout.maxX, cutout.maxZ, 5.65);
    }
  };

  for (const f of [0, 1, 2] as FloorIndex[]) {
    addFloorSlab(f);
  }

  // Room floor overlays (1F Kitchen tile, 2F Bath tile, Hallway runner rugs)
  const kitchenTile = setShadow(
    new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.5, 5.44)), mats.tileFloorMat),
    false,
    true
  );
  kitchenTile.rotation.x = -Math.PI * 0.5;
  kitchenTile.position.set(-3.68, 0.01, 2.8);
  floorGroups[0].add(kitchenTile);

  const bathTile = setShadow(
    new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.5, 5.44)), mats.tileFloorMat),
    false,
    true
  );
  bathTile.rotation.x = -Math.PI * 0.5;
  bathTile.position.set(-3.68, FH + 0.01, 2.8);
  floorGroups[1].add(bathTile);

  // Runner rugs on landings/corridors (avoiding stair cutouts)
  const rug1F = setShadow(
    new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.1, 6.0)), mats.rugMat),
    false,
    true
  );
  rug1F.rotation.x = -Math.PI * 0.5;
  rug1F.position.set(-0.62, 0.015, -1.8);
  floorGroups[0].add(rug1F);

  const rug2F = setShadow(
    new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.1, 5.8)), mats.rugMat),
    false,
    true
  );
  rug2F.rotation.x = -Math.PI * 0.5;
  rug2F.position.set(0.66, FH + 0.015, -1.9);
  floorGroups[1].add(rug2F);

  const rug3F = setShadow(
    new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.1, 6.2)), mats.rugMat),
    false,
    true
  );
  rug3F.rotation.x = -Math.PI * 0.5;
  rug3F.position.set(0.66, 2 * FH + 0.015, 0.8);
  floorGroups[2].add(rug3F);

  // --- WALL SEGMENTS PER FLOOR ---
  for (const seg of getHouseWallSegments()) {
    const isOuter =
      seg.id.startsWith('north') ||
      seg.id.startsWith('south') ||
      seg.id.startsWith('west-f') ||
      seg.id.startsWith('east-f');
    const wallMesh = setShadow(
      new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(seg.w, seg.h, seg.d)),
        isOuter ? mats.wallMat : mats.wallMat
      ),
      true,
      true
    );
    wallMesh.position.set(seg.x, seg.y, seg.z);
    wallMesh.name = seg.id;
    floorGroups[seg.floor].add(wallMesh);
  }

  // Exterior corner trim pilasters, floor-belt trim bands & exterior boarded windows
  for (const f of [0, 1, 2] as FloorIndex[]) {
    const fg = floorGroups[f];
    const baseY = f * FH;
    for (const [bx, bz, bw, bd] of [
      [0, -5.69, 12.24, 0.08],
      [0, 5.69, 12.24, 0.08],
      [-6.09, 0, 0.08, 11.46],
      [6.09, 0, 0.08, 11.46],
    ] as [number, number, number, number][]) {
      const belt = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(bw, 0.14, bd)),
        mats.darkCabinetWoodMat
      );
      belt.position.set(bx, baseY, bz);
      fg.add(belt);
    }
    for (const cx of [-6.08, 6.08]) {
      for (const cz of [-5.68, 5.68]) {
        const post = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.16, FH, 0.16)),
          mats.darkCabinetWoodMat
        );
        post.position.set(cx, baseY + FH * 0.5, cz);
        fg.add(post);
      }
    }

    // Exterior boarded windows visible from outside on South & East & West facades
    const extWinSpecs: [number, number, number][] = [
      [-3.7, 5.69, 0],
      [3.9, 5.69, 0],
      [6.09, -2.5, Math.PI * 0.5],
      [6.09, 2.5, Math.PI * 0.5],
      [-6.09, -2.5, -Math.PI * 0.5],
      [-6.09, 2.5, -Math.PI * 0.5],
    ];
    for (const [wx, wz, wry] of extWinSpecs) {
      const ew = new THREE.Group();
      ew.position.set(wx, baseY + 1.56, wz);
      ew.rotation.y = wry;
      fg.add(ew);
      ew.add(new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.26, 1.32)), mats.windowPaneMat));
      const frame = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.4, 1.44, 0.03)),
        mats.darkCabinetWoodMat
      );
      frame.position.set(0, 0, -0.02);
      ew.add(frame);
      for (const [py, rz] of [
        [0.38, -0.06],
        [0.02, 0.05],
        [-0.34, -0.08],
      ]) {
        const plank = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.42, 0.12, 0.035)),
          mats.oakWoodMat
        );
        plank.position.set(0, py, 0.02);
        plank.rotation.z = rz;
        ew.add(plank);
      }
    }
  }

  // --- 3D WALKABLE STAIRCASES + GUARDRAILS ---
  for (const stair of HOUSE_STAIRS) {
    // Attach 2F->1F stair to Floor 1 (0), and 3F->2F stair to Floor 2 (1)
    const fg = floorGroups[stair.toFloor];
    const topY = stair.fromFloor * FH;
    const bottomY = stair.toFloor * FH;
    const stairW = stair.maxX - stair.minX;
    const midX = (stair.minX + stair.maxX) * 0.5;
    const totalRise = topY - bottomY;
    const totalRun = stair.bottomZ - stair.topZ; // signed Z span
    const stepRise = totalRise / stair.steps;
    const stepDepth = Math.abs(totalRun) / stair.steps;
    const zSign = Math.sign(totalRun);

    const stairGroup = new THREE.Group();
    stairGroup.name = stair.id;
    fg.add(stairGroup);

    for (let i = 0; i < stair.steps; i++) {
      const frac = (i + 0.5) / stair.steps;
      const stepY = topY - stepRise * (i + 0.5);
      const stepZ = stair.topZ + totalRun * frac;
      const tread = setShadow(
        new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(stairW - 0.06, 0.08, stepDepth + 0.04)),
          mats.oakWoodMat
        ),
        true,
        true
      );
      tread.position.set(midX, stepY, stepZ);
      stairGroup.add(tread);

      const riser = setShadow(
        new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(stairW - 0.08, stepRise, 0.04)),
          mats.darkCabinetWoodMat
        ),
        true,
        true
      );
      riser.position.set(midX, stepY - stepRise * 0.4, stepZ - zSign * (stepDepth * 0.45));
      stairGroup.add(riser);
    }

    // Angled side stringers & wooden handrail
    const spanLen = Math.hypot(totalRise, Math.abs(totalRun));
    const slopeAngle = Math.atan2(totalRise, Math.abs(totalRun));
    const centerY = (topY + bottomY) * 0.5;
    const centerZ = (stair.topZ + stair.bottomZ) * 0.5;

    for (const sx of [stair.minX + 0.03, stair.maxX - 0.03]) {
      const stringer = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.18, spanLen)), mats.darkCabinetWoodMat)
      );
      stringer.position.set(sx, centerY - 0.14, centerZ);
      stringer.rotation.x = zSign > 0 ? slopeAngle : -slopeAngle;
      stairGroup.add(stringer);

      const rail = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.05, spanLen)), mats.oakWoodMat)
      );
      rail.position.set(sx, centerY + 0.88, centerZ);
      rail.rotation.x = zSign > 0 ? slopeAngle : -slopeAngle;
      stairGroup.add(rail);
    }

    // Newel posts top and bottom
    for (const [pz, py] of [
      [stair.topZ, topY],
      [stair.bottomZ, bottomY],
    ]) {
      for (const sx of [stair.minX + 0.03, stair.maxX - 0.03]) {
        const post = setShadow(
          new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.96, 0.08)), mats.oakWoodMat)
        );
        post.position.set(sx, py + 0.48, pz);
        stairGroup.add(post);
      }
    }
  }

  // Stairwell guardrails on 3F & 2F edges
  const addGuardrail = (
    fg: THREE.Group,
    baseY: number,
    x1: number,
    z1: number,
    x2: number,
    z2: number
  ) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const rGroup = new THREE.Group();
    rGroup.position.set((x1 + x2) * 0.5, baseY, (z1 + z2) * 0.5);
    rGroup.rotation.y = angle;
    fg.add(rGroup);

    const topRail = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.06, len)), mats.oakWoodMat)
    );
    topRail.position.set(0, 0.92, 0);
    rGroup.add(topRail);

    const count = Math.max(2, Math.round(len / 0.35));
    for (let i = 0; i <= count; i++) {
      const z = -len * 0.5 + (len * i) / count;
      const bal = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.04, 0.9, 0.04)),
        mats.darkCabinetWoodMat
      );
      bal.position.set(0, 0.45, z);
      rGroup.add(bal);
    }
  };

  // 3F guardrail along X=0 bordering 3F->2F stair shaft
  addGuardrail(floorGroups[2], 2 * FH, 0.0, -5.5, 0.0, -1.48);
  // 2F guardrail along X=0 bordering 2F->1F stair shaft
  addGuardrail(floorGroups[1], FH, 0.0, 1.18, 0.0, 4.12);
  addGuardrail(floorGroups[1], FH, 0.0, 4.12, 1.3, 4.12);

  // --- ROOF & GABLE ATTIC CAP ---
  const ceilingTopSlab = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(12.16, 11.36)),
    mats.ceilingMat
  );
  ceilingTopSlab.rotation.x = Math.PI * 0.5;
  ceilingTopSlab.position.set(0, 3 * FH, 0);
  roofGroup.add(ceilingTopSlab);

  // Pitched dark shingle roof planes (height +2.2m peak at X=0)
  const slopeWidth = 6.95;
  const slopeAngle = Math.atan2(2.15, 6.2);
  for (const side of [-1, 1]) {
    const roofSlope = setShadow(
      new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(slopeWidth, 0.14, 11.7)),
        mats.exteriorWallMat
      )
    );
    roofSlope.position.set(side * 3.12, 3 * FH + 1.08, 0);
    roofSlope.rotation.z = -side * slopeAngle;
    roofGroup.add(roofSlope);
  }
  // Front & back gable triangles
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-6.12, 0);
  gableShape.lineTo(6.12, 0);
  gableShape.lineTo(0, 2.2);
  gableShape.closePath();
  const gableGeo = trackGeo(new THREE.ExtrudeGeometry(gableShape, { depth: 0.16, bevelEnabled: false }));
  for (const gz of [-5.68, 5.52]) {
    const gable = setShadow(new THREE.Mesh(gableGeo, mats.exteriorWallMat));
    gable.position.set(0, 3 * FH, gz);
    roofGroup.add(gable);
  }

  // --- HANGING BULBS ON ALL 3 FLOORS ---
  const addHangingLamp = (floor: FloorIndex, x: number, z: number, phase: number) => {
    const ceilY = (floor + 1) * FH - 0.12;
    const pivot = new THREE.Group();
    pivot.position.set(x, ceilY, z);
    floorGroups[floor].add(pivot);

    const cord = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.38, 6)),
      mats.cableMat
    );
    cord.position.set(0, -0.19, 0);
    pivot.add(cord);

    const shade = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.13, 0.1, 10, 1, true)),
      mats.rustedIronMat
    );
    shade.position.set(0, -0.4, 0);
    pivot.add(shade);

    const bulbMesh = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.034, 8, 6)),
      mats.bulbMat
    );
    bulbMesh.position.set(0, -0.43, 0);
    pivot.add(bulbMesh);

    lampPivots.push({ pivot, phase, bulbMesh });
  };

  for (const f of [0, 1, 2] as FloorIndex[]) {
    addHangingLamp(f, 0.0, -2.2, f * 1.1 + 0.2);
    addHangingLamp(f, 0.0, 2.6, f * 1.3 + 0.9);
    addHangingLamp(f, -3.6, -2.5, f * 0.7 + 1.8);
    addHangingLamp(f, 3.6, -2.5, f * 0.9 + 2.4);
    addHangingLamp(f, -3.6, 2.5, f * 1.2 + 0.5);
    addHangingLamp(f, 3.6, 2.5, f * 1.5 + 1.4);
  }

  // --- DOORS & MAIN 1F EXIT DOOR + KEYPAD ---
  let exitKeypadLedMesh: THREE.Mesh | null = null;
  let exitDoorHinge: THREE.Group | null = null;

  for (const door of HOUSE_DOORS) {
    const baseY = door.floor * FH;
    const dGroup = new THREE.Group();
    dGroup.name = door.id;
    dGroup.position.set(door.x, baseY, door.z);
    dGroup.rotation.y = door.rotY;
    floorGroups[door.floor].add(dGroup);

    const halfW = door.width * 0.5;
    const jambL = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, door.height, 0.2)), mats.oakWoodMat)
    );
    jambL.position.set(-halfW + 0.02, door.height * 0.5, 0);
    dGroup.add(jambL);

    const jambR = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, door.height, 0.2)), mats.oakWoodMat)
    );
    jambR.position.set(halfW - 0.02, door.height * 0.5, 0);
    dGroup.add(jambR);

    const lintel = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(door.width + 0.08, 0.08, 0.22)), mats.oakWoodMat)
    );
    lintel.position.set(0, door.height - 0.02, 0);
    dGroup.add(lintel);

    const hinge = new THREE.Group();
    hinge.position.set(-halfW + 0.06, 0, 0);
    hinge.rotation.y = door.openAngle;
    dGroup.add(hinge);

    const leafW = door.width - 0.12;
    const leafMat = door.isExitDoor ? mats.darkCabinetWoodMat : mats.oakWoodMat;
    const leaf = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leafW, door.height - 0.06, 0.055)), leafMat)
    );
    leaf.position.set(leafW * 0.5, (door.height - 0.06) * 0.5, 0);
    hinge.add(leaf);

    const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.03, 8, 8)), mats.brassMat);
    knob.position.set(leafW - 0.1, 1.0, 0);
    hinge.add(knob);

    if (door.isExitDoor) {
      exitDoorHinge = hinge;
      for (const by of [0.68, 1.48]) {
        const bar = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(leafW * 0.88, 0.05, 0.08)),
          mats.rustedIronMat
        );
        bar.position.set(leafW * 0.5, by, -0.02);
        hinge.add(bar);
      }

      const exitBox = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.62, 0.26, 0.08)),
        mats.darkSteelMat
      );
      exitBox.position.set(0, door.height + 0.22, -0.1);
      dGroup.add(exitBox);
      const exitFace = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(0.56, 0.2)),
        mats.exitSignMat
      );
      exitFace.position.set(0, door.height + 0.22, -0.145);
      exitFace.rotation.y = Math.PI;
      dGroup.add(exitFace);

      const keypadGroup = new THREE.Group();
      keypadGroup.position.set(0.78, 1.34, -0.12);
      dGroup.add(keypadGroup);
      keypadGroup.add(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.28, 0.04)), mats.darkSteelMat)
      );
      exitKeypadLedMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.12, 0.045, 0.015)),
        mats.keypadLedLockedMat
      );
      exitKeypadLedMesh.position.set(0, 0.085, -0.022);
      keypadGroup.add(exitKeypadLedMesh);

      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const btn = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.032, 0.032, 0.015)),
            mats.brassMat
          );
          btn.position.set((c - 1) * 0.045, 0.015 - r * 0.046, -0.022);
          keypadGroup.add(btn);
        }
      }
    }
  }

  // --- FURNITURE BUILDERS ---
  const createWardrobe = (opts: {
    id: string;
    floor: FloorIndex;
    name: string;
    x: number;
    z: number;
    rotY: number;
    w: number;
    h: number;
    d: number;
    mat: THREE.Material;
    hasClueNote?: boolean;
    isSteelLocker?: boolean;
    restCrack?: number;
  }) => {
    const baseY = opts.floor * FH;
    const wGroup = new THREE.Group();
    wGroup.name = opts.name;
    wGroup.position.set(opts.x, baseY, opts.z);
    wGroup.rotation.y = opts.rotY;

    // Outer & inner back wall (walkable dark wood/steel interior instead of flat black plane)
    const back = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(opts.w, opts.h, 0.045)), opts.mat)
    );
    back.position.set(0, opts.h * 0.5, -opts.d * 0.5 + 0.0225);
    wGroup.add(back);

    // Side panels enclosing the walkable U-pocket
    for (const side of [-1, 1]) {
      const sPanel = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, opts.h, opts.d)), opts.mat)
      );
      sPanel.position.set(side * (opts.w * 0.5 - 0.0275), opts.h * 0.5, 0);
      wGroup.add(sPanel);
    }

    // Flush thin interior base tray (0.018m) so player walks inside smoothly without a step block
    const floorTray = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(opts.w - 0.06, 0.018, opts.d - 0.04)), opts.mat)
    );
    floorTray.position.set(0, 0.009, 0);
    wGroup.add(floorTray);

    const crown = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(opts.w + 0.06, 0.08, opts.d + 0.04)), opts.mat)
    );
    crown.position.set(0, opts.h - 0.04, 0);
    wGroup.add(crown);

    // High interior shelf placed cleanly above 1.62m player eye height
    const shelfY = opts.h - 0.28;
    const shelf = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(opts.w - 0.12, 0.03, opts.d - 0.12)),
      opts.mat
    );
    shelf.position.set(0, shelfY, -0.02);
    wGroup.add(shelf);

    // Brass coat rod + single tattered coat pushed to side corner so interior walk-in stays clear
    const rod = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.012, 0.012, opts.w - 0.14, 8)),
      mats.brassMat
    );
    rod.rotation.z = Math.PI * 0.5;
    rod.position.set(0, shelfY - 0.08, -0.04);
    wGroup.add(rod);

    if (!opts.isSteelLocker) {
      const coat = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.85, 0.28)), mats.sofaFabricMat)
      );
      coat.position.set(-opts.w * 0.34, shelfY - 0.52, -0.06);
      coat.rotation.z = 0.04;
      wGroup.add(coat);
    }

    if (opts.hasClueNote) {
      const note = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.2, 0.26, 0.008)),
        mats.clueNoteMat
      );
      note.position.set(0.16, 1.44, -opts.d * 0.5 + 0.055);
      note.rotation.z = -0.08;
      wGroup.add(note);
    }

    // Double doors hinged at outer front corners (+Z is OUTWARD into the room)
    // Left door: negative theta swings +Z outward; Right door: positive theta swings +Z outward
    const doorW = (opts.w - 0.11) * 0.49;
    const doorH = opts.h - 0.14;
    const crack = Math.abs(opts.restCrack ?? 0.22);

    const doorLPivot = new THREE.Group();
    doorLPivot.position.set(-opts.w * 0.5 + 0.055, opts.h * 0.5, opts.d * 0.5);
    doorLPivot.rotation.y = -crack;
    wGroup.add(doorLPivot);

    const doorL = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW, doorH, 0.035)), opts.mat)
    );
    doorL.position.set(doorW * 0.5, 0, 0);
    doorLPivot.add(doorL);

    const handleL = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.02, 0.14, 0.03)),
      mats.brassMat
    );
    handleL.position.set(doorW - 0.07, 0.02, 0.026);
    doorLPivot.add(handleL);

    const doorRPivot = new THREE.Group();
    doorRPivot.position.set(opts.w * 0.5 - 0.055, opts.h * 0.5, opts.d * 0.5);
    doorRPivot.rotation.y = crack;
    wGroup.add(doorRPivot);

    const doorR = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW, doorH, 0.035)), opts.mat)
    );
    doorR.position.set(-doorW * 0.5, 0, 0);
    doorRPivot.add(doorR);

    const handleR = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.02, 0.14, 0.03)),
      mats.brassMat
    );
    handleR.position.set(-doorW + 0.07, 0.02, 0.026);
    doorRPivot.add(handleR);

    if (opts.isSteelLocker) {
      for (let l = 0; l < 4; l++) {
        const ventL = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(doorW * 0.58, 0.024, 0.044)),
          mats.pitchVoidMat
        );
        ventL.position.set(doorW * 0.5, doorH * 0.34 - l * 0.055, 0.004);
        doorLPivot.add(ventL);

        const ventR = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(doorW * 0.58, 0.024, 0.044)),
          mats.pitchVoidMat
        );
        ventR.position.set(-doorW * 0.5, doorH * 0.34 - l * 0.055, 0.004);
        doorRPivot.add(ventR);
      }
    }

    // Both hinges swing OUTWARD (+Z): negative for left hinge, positive for right hinge
    hinges.push(
      {
        id: opts.id,
        pivot: doorLPivot,
        axis: 'y',
        closedValue: -crack,
        peekValue: -0.09,
        openValue: -1.62,
        current: -crack,
        type: 'rotate',
      },
      {
        id: opts.id,
        pivot: doorRPivot,
        axis: 'y',
        closedValue: crack,
        peekValue: 0.09,
        openValue: 1.62,
        current: crack,
        type: 'rotate',
      }
    );

    floorGroups[opts.floor].add(wGroup);
    return wGroup;
  };

  const createIronBed = (floor: FloorIndex, x: number, z: number, name: string) => {
    const baseY = floor * FH;
    const bed = new THREE.Group();
    bed.name = name;
    bed.position.set(x, baseY, z);
    floorGroups[floor].add(bed);

    const bW = 1.18;
    const bL = 2.02;
    for (const bx of [-bW * 0.5, bW * 0.5]) {
      for (const bz of [-bL * 0.5, bL * 0.5]) {
        const ph = bz < 0 ? 1.05 : 0.72;
        const post = setShadow(
          new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, ph, 8)), mats.rustedIronMat)
        );
        post.position.set(bx, ph * 0.5, bz);
        bed.add(post);
      }
    }
    const headRail = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bW, 0.04, 0.04)), mats.rustedIronMat)
    );
    headRail.position.set(0, 1.0, -bL * 0.5);
    bed.add(headRail);
    for (let b = -3; b <= 3; b++) {
      const bar = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.55, 6)),
        mats.rustedIronMat
      );
      bar.position.set(b * 0.15, 0.72, -bL * 0.5);
      bar.rotation.z = b === 1 ? 0.08 : 0;
      bed.add(bar);
    }
    // Raised bed frame at Y = 0.44m so under-bed hiding space is visibly realistic!
    const bedBase = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bW, 0.06, bL)), mats.rustedIronMat)
    );
    bedBase.position.set(0, 0.44, 0);
    bed.add(bedBase);
    const mattress = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bW - 0.06, 0.17, bL - 0.06)), mats.mattressMat)
    );
    mattress.position.set(0, 0.55, 0);
    bed.add(mattress);
    const pillow = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.09, 0.34)), mats.mattressMat)
    );
    pillow.position.set(-0.08, 0.67, -0.7);
    pillow.rotation.set(0.14, 0.2, -0.05);
    bed.add(pillow);
    const blanket = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bW - 0.02, 0.05, 1.12)), mats.blanketMat)
    );
    blanket.position.set(0.07, 0.64, 0.24);
    blanket.rotation.set(0, -0.08, -0.12);
    bed.add(blanket);
  };

  const createBoardedWindow = (floor: FloorIndex, x: number, yLocal: number, z: number, rotY: number) => {
    const win = new THREE.Group();
    win.position.set(x, floor * FH + yLocal, z);
    win.rotation.y = rotY;
    floorGroups[floor].add(win);

    win.add(
      new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.32, 1.38)), mats.windowPaneMat)
    );
    const trim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.42, 0.08, 0.06)),
      mats.oakWoodMat
    );
    trim.position.set(0, -0.71, 0.02);
    win.add(trim);
    for (const p of [
      { py: 0.42, rz: -0.06 },
      { py: 0.04, rz: 0.04 },
      { py: -0.34, rz: -0.08 },
    ]) {
      const plank = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.48, 0.14, 0.04)), mats.oakWoodMat)
      );
      plank.position.set(0, p.py, 0.035);
      plank.rotation.z = p.rz;
      win.add(plank);
    }
  };

  const createSimpleTable = (
    floor: FloorIndex,
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    mat: THREE.Material
  ) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(x, floor * FH, z);
    floorGroups[floor].add(tGroup);
    const top = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.05, d)), mat)
    );
    top.position.set(0, h, 0);
    tGroup.add(top);
    for (const lx of [-w * 0.44, w * 0.44]) {
      for (const lz of [-d * 0.42, d * 0.42]) {
        const leg = setShadow(
          new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, h - 0.02, 0.05)), mat)
        );
        leg.position.set(lx, (h - 0.02) * 0.5, lz);
        tGroup.add(leg);
      }
    }
    return tGroup;
  };

  const createBookcase = (floor: FloorIndex, x: number, z: number, rotY: number) => {
    const bc = new THREE.Group();
    bc.position.set(x, floor * FH, z);
    bc.rotation.y = rotY;
    floorGroups[floor].add(bc);
    const bcBack = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 2.05, 0.04)), mats.darkCabinetWoodMat)
    );
    bcBack.position.set(0, 1.025, -0.2);
    bc.add(bcBack);
    for (const sx of [-0.58, 0.58]) {
      const side = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 2.05, 0.44)), mats.darkCabinetWoodMat)
      );
      side.position.set(sx, 1.025, 0);
      bc.add(side);
    }
    for (let s = 0; s < 5; s++) {
      const shelf = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.16, 0.035, 0.42)),
        mats.darkCabinetWoodMat
      );
      shelf.position.set(0, 0.08 + s * 0.48, 0);
      bc.add(shelf);
      if (s > 0 && s < 4) {
        for (let bk = 0; bk < 5; bk++) {
          const book = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.05, 0.24 + (bk % 2) * 0.04, 0.26)),
            bk % 2 === 0 ? mats.blanketMat : mats.rustedIronMat
          );
          book.position.set(-0.42 + bk * 0.16, 0.22 + s * 0.48, 0.04);
          book.rotation.z = bk === 4 ? -0.35 : 0;
          bc.add(book);
        }
      }
    }
  };

  // ====================================================================
  // 3RD FLOOR (floor = 2, Y = 6.0m)
  // ====================================================================
  createBoardedWindow(2, -5.91, 1.56, -3.55, Math.PI * 0.5);
  createBoardedWindow(2, 5.91, 1.56, -2.5, -Math.PI * 0.5);
  createBoardedWindow(2, -5.91, 1.56, 1.85, Math.PI * 0.5);
  createBoardedWindow(2, 5.91, 1.56, 2.0, -Math.PI * 0.5);

  // 3F NW Bedroom: Iron bed (under-bed hiding) + Wardrobe (hiding)
  createIronBed(2, -4.85, -3.7, 'Bed_3F');
  createWardrobe({
    id: '3f-wardrobe-bed',
    floor: 2,
    name: 'Wardrobe_3F_Bed',
    x: -5.48,
    z: -1.6,
    rotY: Math.PI * 0.5,
    w: 1.36,
    h: 2.15,
    d: 0.84,
    mat: mats.oakWoodMat,
    restCrack: 0.26,
  });

  // 3F SW Nursery: Crib + Wardrobe (Clue #0)
  const crib = new THREE.Group();
  crib.name = 'NurseryCrib_3F';
  crib.position.set(-4.5, 2 * FH, 1.5);
  floorGroups[2].add(crib);
  const cribBase = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.25, 0.14, 0.92)), mats.oakWoodMat)
  );
  cribBase.position.set(0, 0.34, 0);
  crib.add(cribBase);
  crib.add(
    setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.14, 0.84)), mats.mattressMat))
  ).position.set(0, 0.46, 0);
  for (const cx of [-0.58, 0.58]) {
    for (const cz of [-0.42, 0.42]) {
      const p = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.95, 0.06)), mats.oakWoodMat);
      p.position.set(cx, 0.475, cz);
      crib.add(p);
    }
  }
  for (let i = -4; i <= 4; i++) {
    for (const cz of [-0.42, 0.42]) {
      const slat = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.55, 6)),
        mats.oakWoodMat
      );
      slat.position.set(i * 0.12, 0.66, cz);
      crib.add(slat);
    }
  }
  createWardrobe({
    id: '3f-wardrobe-nursery',
    floor: 2,
    name: 'Wardrobe_3F_Nursery',
    x: -5.48,
    z: 3.6,
    rotY: Math.PI * 0.5,
    w: 1.36,
    h: 2.15,
    d: 0.84,
    mat: mats.oakWoodMat,
    hasClueNote: true,
    restCrack: 0.24,
  });

  // 3F NE Attic Study: Desk + CodeEscape CRT (Clue #1) + Bookcase
  const studyDesk = createSimpleTable(2, 4.6, -4.1, 1.4, 0.82, 0.76, mats.oakWoodMat);
  const crtBody = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.38, 0.34)), mats.crtBeigeMat)
  );
  crtBody.position.set(-0.18, 0.98, -0.06);
  studyDesk.add(crtBody);
  const crtScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.38, 0.3)),
    mats.crtScreenMat
  );
  crtScreen.position.set(-0.18, 0.98, 0.115);
  studyDesk.add(crtScreen);
  const kb = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.024, 0.15)),
    mats.darkSteelMat
  );
  kb.position.set(-0.15, 0.8, 0.22);
  studyDesk.add(kb);
  createBookcase(2, 2.45, -5.1, 0);

  // 3F SE Storage Loft: Steel Hiding Locker + Crates
  createWardrobe({
    id: '3f-locker-storage',
    floor: 2,
    name: 'Locker_3F_Storage',
    x: 5.48,
    z: 3.9,
    rotY: -Math.PI * 0.5,
    w: 1.36,
    h: 2.12,
    d: 0.84,
    mat: mats.rustedIronMat,
    isSteelLocker: true,
    restCrack: 0.22,
  });
  for (const [cx, cy, cz, sz] of [
    [4.1, 0.35, 2.38, 0.68],
    [3.85, 0.94, 2.34, 0.5],
    [4.55, 0.28, 2.58, 0.54],
  ]) {
    const crate = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sz, sz, sz)), mats.oakWoodMat)
    );
    crate.position.set(cx, 2 * FH + cy, cz);
    crate.rotation.y = cx * 0.4;
    floorGroups[2].add(crate);
  }

  // ====================================================================
  // 2ND FLOOR (floor = 1, Y = 3.0m)
  // ====================================================================
  createBoardedWindow(1, -5.91, 1.56, -2.5, Math.PI * 0.5);
  createBoardedWindow(1, 5.91, 1.56, -3.9, -Math.PI * 0.5);
  createBoardedWindow(1, -5.91, 1.56, 2.5, Math.PI * 0.5);
  createBoardedWindow(1, 5.91, 1.56, 2.5, -Math.PI * 0.5);

  // 2F NW Master Bedroom: Iron bed (under-bed hiding) + Vanity mirror
  createIronBed(1, -4.85, -3.4, 'Bed_2F');
  const vanity = createSimpleTable(1, -5.4, -1.05, 0.62, 1.0, 0.78, mats.darkCabinetWoodMat);
  const vMir = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.8, 0.68)), mats.mirrorMat);
  vMir.position.set(-0.22, 1.24, 0);
  vanity.add(vMir);

  // 2F NE Library: Reading Table + Armoire (Clue #2) + Bookcases
  const libTable = createSimpleTable(1, 3.25, -2.75, 1.1, 1.2, 0.76, mats.darkCabinetWoodMat);
  const openBook = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.38, 0.03, 0.28)),
    mats.clueNoteMat
  );
  openBook.position.set(0, 0.79, 0.1);
  openBook.rotation.y = 0.24;
  libTable.add(openBook);
  createWardrobe({
    id: '2f-wardrobe-library',
    floor: 1,
    name: 'Armoire_2F_Library',
    x: 5.48,
    z: -2.1,
    rotY: -Math.PI * 0.5,
    w: 1.36,
    h: 2.15,
    d: 0.84,
    mat: mats.darkCabinetWoodMat,
    hasClueNote: true,
    restCrack: 0.24,
  });
  createBookcase(1, 3.6, -5.18, 0);

  // 2F SW Bathroom: Bathtub + Linen Hiding Cabinet
  const tub = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.58, 1.88)), mats.mattressMat)
  );
  tub.position.set(-5.25, FH + 0.29, 2.8);
  floorGroups[1].add(tub);
  const tubHollow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.64, 1.64)),
    mats.darkSteelMat
  );
  tubHollow.rotation.x = -Math.PI * 0.5;
  tubHollow.position.set(-5.25, FH + 0.59, 2.8);
  floorGroups[1].add(tubHollow);

  createWardrobe({
    id: '2f-locker-bath',
    floor: 1,
    name: 'LinenCabinet_2F_Bath',
    x: -2.5,
    z: 5.1,
    rotY: Math.PI,
    w: 1.36,
    h: 2.12,
    d: 0.84,
    mat: mats.oakWoodMat,
    restCrack: 0.22,
  });

  // 2F SE Archive: Desk + Filing Cabinet
  createSimpleTable(1, 4.1, 1.75, 1.3, 0.95, 0.76, mats.darkCabinetWoodMat);
  const fileCab = new THREE.Group();
  fileCab.name = 'FilingCabinet_2F';
  fileCab.position.set(5.45, FH, 2.2);
  fileCab.rotation.y = -Math.PI * 0.5;
  floorGroups[1].add(fileCab);
  fileCab.add(
    setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 1.48, 0.62)), mats.darkSteelMat))
  ).position.set(0, 0.74, 0);
  for (let d = 0; d < 4; d++) {
    const drawer = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.29, 0.52)), mats.rustedIronMat)
    );
    drawer.position.set(0, 0.22 + d * 0.34, 0.08);
    fileCab.add(drawer);
    if (d === 2) {
      hinges.push({
        id: '2f-cabinet-archive',
        pivot: drawer,
        axis: 'z',
        closedValue: 0.1,
        peekValue: 0.1,
        openValue: 0.42,
        current: 0.1,
        type: 'slideZ',
      });
    }
  }

  // ====================================================================
  // 1ST FLOOR (floor = 0, Y = 0.0m)
  // ====================================================================
  createBoardedWindow(0, -5.91, 1.56, -3.9, Math.PI * 0.5);
  createBoardedWindow(0, 5.91, 1.56, -2.5, -Math.PI * 0.5);
  createBoardedWindow(0, -4.3, 1.56, 5.51, Math.PI);
  createBoardedWindow(0, 4.3, 1.56, 5.51, Math.PI);

  // 1F NW Quarters: Iron Bed + Steel Hiding Locker
  createIronBed(0, -4.8, -3.9, 'Cot_1F');
  createWardrobe({
    id: '1f-locker-utility',
    floor: 0,
    name: 'Locker_1F_Quarters',
    x: -5.48,
    z: -2.0,
    rotY: Math.PI * 0.5,
    w: 1.36,
    h: 2.12,
    d: 0.84,
    mat: mats.rustedIronMat,
    isSteelLocker: true,
    restCrack: 0.22,
  });

  // 1F NE Utility: Worktable + Electrical Box
  createSimpleTable(0, 4.05, -2.8, 1.4, 1.05, 0.78, mats.oakWoodMat);
  const fuseBox = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.64, 0.14)), mats.darkSteelMat)
  );
  fuseBox.position.set(5.86, 1.45, -2.8);
  floorGroups[0].add(fuseBox);

  // 1F SW Kitchen: Counter, Sink, Dining Table, Pantry Wardrobe (Clue #3)
  const counter = new THREE.Group();
  counter.name = 'KitchenCounter_1F';
  counter.position.set(-5.4, 0, 2.55);
  floorGroups[0].add(counter);
  counter.add(
    setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.88, 2.6)), mats.darkCabinetWoodMat))
  ).position.set(0, 0.44, 0);
  counter.add(
    setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.8, 0.05, 2.66)), mats.porchConcreteMat))
  ).position.set(0.02, 0.9, 0);
  counter.add(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.06, 0.54)), mats.darkSteelMat)
  ).position.set(0.04, 0.91, -0.35);

  createSimpleTable(0, -3.55, 2.45, 1.18, 0.92, 0.76, mats.oakWoodMat);
  createWardrobe({
    id: '1f-wardrobe-pantry',
    floor: 0,
    name: 'PantryWardrobe_1F',
    x: -2.5,
    z: 5.1,
    rotY: Math.PI,
    w: 1.36,
    h: 2.12,
    d: 0.84,
    mat: mats.oakWoodMat,
    hasClueNote: true,
    restCrack: 0.24,
  });

  // 1F SE Parlor: Torn Sofa + Coffee Table + Antique Armoire (Hiding) + Grandfather Clock
  const sofa = new THREE.Group();
  sofa.name = 'ParlorSofa_1F';
  sofa.position.set(5.05, 0, 2.45);
  sofa.rotation.y = -Math.PI * 0.5;
  floorGroups[0].add(sofa);
  sofa.add(
    setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.34, 0.88)), mats.sofaFabricMat))
  ).position.set(0, 0.24, 0);
  sofa.add(
    setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.56, 0.22)), mats.sofaFabricMat))
  ).position.set(0, 0.66, -0.33);
  for (let c = -1; c <= 1; c++) {
    const cushion = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.53, 0.14, 0.66)), mats.mattressMat)
    );
    cushion.position.set(c * 0.56, 0.46, 0.08);
    sofa.add(cushion);
  }
  createSimpleTable(0, 3.7, 2.45, 0.68, 1.0, 0.44, mats.oakWoodMat);
  createWardrobe({
    id: '1f-wardrobe-parlor',
    floor: 0,
    name: 'ParlorArmoire_1F',
    x: 2.5,
    z: 5.1,
    rotY: Math.PI,
    w: 1.36,
    h: 2.15,
    d: 0.84,
    mat: mats.darkCabinetWoodMat,
    restCrack: 0.24,
  });
  const clockGroup = new THREE.Group();
  clockGroup.name = 'GrandfatherClock_1F';
  clockGroup.position.set(5.45, 0, 4.72);
  clockGroup.rotation.y = -Math.PI * 0.72;
  floorGroups[0].add(clockGroup);
  clockGroup.add(
    setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.5, 0.4)), mats.darkCabinetWoodMat))
  ).position.set(0, 0.25, 0);
  clockGroup.add(
    setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 1.18, 0.32)), mats.darkCabinetWoodMat))
  ).position.set(0, 1.09, 0);
  clockGroup.add(
    setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.52, 0.38)), mats.darkCabinetWoodMat))
  ).position.set(0, 1.94, 0);
  clockGroup.add(
    new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.16, 18)), mats.clueNoteMat)
  ).position.set(0, 1.94, 0.195);

  const skipHouseDynamic = new Set<THREE.Object3D>([
    ...hinges.map((h) => h.pivot),
    ...lampPivots.map((l) => l.pivot),
  ]);
  if (exitDoorHinge) skipHouseDynamic.add(exitDoorHinge);
  if (exitKeypadLedMesh) skipHouseDynamic.add(exitKeypadLedMesh);
  for (let fi = 0; fi < floorGroups.length; fi++) {
    mergeStaticMeshesByMaterial(floorGroups[fi], skipHouseDynamic, trackGeo, {
      includeTransparentDepthWriteFalse: true,
    });
  }
  mergeStaticMeshesByMaterial(roofGroup, skipHouseDynamic, trackGeo, {
    includeTransparentDepthWriteFalse: true,
  });

  let triangleCount = 0;
  exportGroup.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const geo = (obj as THREE.Mesh).geometry;
      if (geo.index) triangleCount += Math.floor(geo.index.count / 3);
      else if (geo.attributes.position) triangleCount += Math.floor(geo.attributes.position.count / 3);
    }
  });

  let currentExitAngle = 0;

  return {
    group,
    exportGroup,
    triangleCount,
    setFloorView: (filter: FloorFilterId, cutaway: boolean) => {
      if (!cutaway) {
        floorGroups[0].visible = true;
        floorGroups[1].visible = true;
        floorGroups[2].visible = true;
        roofGroup.visible = true;
        return;
      }
      roofGroup.visible = false;
      if (filter === 'all') {
        floorGroups[0].visible = true;
        floorGroups[1].visible = true;
        floorGroups[2].visible = true;
      } else {
        const target = Number(filter);
        floorGroups[0].visible = target >= 0;
        floorGroups[1].visible = target >= 1;
        floorGroups[2].visible = target >= 2;
      }
    },
    setStudyDigit: (digit: string) => {
      mats.updateStudyDigit(digit);
    },
    setStandaloneGroundVisible: (visible: boolean) => {
      yardGround.visible = visible;
      exterior.setOuterWoodsVisible(visible);
    },
    update: (
      elapsed: number,
      delta: number,
      flicker: boolean,
      state: HouseDynamicState,
      isNight = true
    ) => {
      for (const l of lampPivots) {
        l.pivot.rotation.z = Math.sin(elapsed * 1.15 + l.phase) * 0.05;
        l.pivot.rotation.x = Math.cos(elapsed * 0.85 + l.phase) * 0.025;
      }

      const bulbSample = evaluateFlickerChannel(elapsed, 0, flicker, isNight);
      mats.bulbMat.emissiveIntensity = !isNight
        ? 0.75
        : bulbSample.isOn
          ? 1.65 * bulbSample.factor
          : 0.03;

      mats.crtScreenMat.emissiveIntensity =
        0.82 + Math.sin(elapsed * 16.0) * 0.14 + Math.cos(elapsed * 5.2) * 0.1;

      exterior.update(elapsed, flicker);

      for (const h of hinges) {
        const isHiding = state.hidingId === h.id;
        const isWalkedIn = state.walkedInId === h.id;
        const isNearby = h.id !== '2f-cabinet-archive' && state.nearbyId === h.id;
        const isOpen = state.openedIds.has(h.id) || isWalkedIn || isNearby;
        const goal = isHiding ? h.peekValue : isOpen ? h.openValue : h.closedValue;
        h.current = THREE.MathUtils.damp(h.current, goal, 7.5, delta);
        if (h.type === 'rotate') {
          h.pivot.rotation[h.axis] = h.current;
        } else {
          h.pivot.position.z = h.current;
        }
      }

      if (exitDoorHinge) {
        const exitGoal = state.exitUnlocked ? -1.48 : 0;
        currentExitAngle = THREE.MathUtils.damp(currentExitAngle, exitGoal, 5.5, delta);
        exitDoorHinge.rotation.y = currentExitAngle;
      }
      if (exitKeypadLedMesh) {
        const targetMat = state.exitUnlocked ? mats.keypadLedUnlockedMat : mats.keypadLedLockedMat;
        if (exitKeypadLedMesh.material !== targetMat) {
          exitKeypadLedMesh.material = targetMat;
        }
      }
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      mats.dispose();
    },
  };
}
