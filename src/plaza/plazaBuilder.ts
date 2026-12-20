import * as THREE from 'three';
import { FloorFilterId } from '../house/layout';
import { PLAZA_CONSTANTS, PLAZA_FLAGPOLES } from './plazaLayout';
import { createPlazaMaterials } from './plazaMaterials';
import { evaluateFlickerChannel } from '../lighting/flickerPattern';
import { mergeStaticMeshesByMaterial } from '../utils/meshBatcher';

export interface PlazaBuildingRig {
  group: THREE.Group;
  exportGroup: THREE.Group;
  triangleCount: number;
  setFloorView: (floor: FloorFilterId, roofCutaway: boolean) => void;
  setStandaloneGroundVisible: (visible: boolean) => void;
  setIndoorLightsVisible: (visible: boolean) => void;
  update: (elapsed: number, flicker: boolean, isNight?: boolean, isActiveNear?: boolean) => void;
  dispose: () => void;
}

function countTriangles(root: THREE.Object3D): number {
  let tris = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) {
      const geo = obj.geometry;
      const baseTris = geo.index
        ? geo.index.count / 3
        : (geo.attributes.position?.count ?? 0) / 3;
      const instances = obj instanceof THREE.InstancedMesh ? obj.count : 1;
      tris += Math.round(baseTris * instances);
    }
  });
  return tris;
}

export function buildPlazaBuilding(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): PlazaBuildingRig {
  const mats = createPlazaMaterials(maxAnisotropy, isSoftwareGl);
  const geometries: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T) => {
    geometries.push(g);
    return g;
  };
  const setShadow = <T extends THREE.Object3D>(obj: T, cast = true, receive = true) => {
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = !isSoftwareGl && cast;
        child.receiveShadow = !isSoftwareGl && receive;
      }
    });
    return obj;
  };

  const group = new THREE.Group();
  group.name = 'DEBESMSCAT_2Story_CampusPlaza';

  const exportGroup = new THREE.Group();
  exportGroup.name = 'DEBESMSCAT_Plaza2F_Model';
  group.add(exportGroup);

  const groundPlazaGroup = new THREE.Group();
  groundPlazaGroup.name = 'Plaza_Groundscape';
  exportGroup.add(groundPlazaGroup);

  const floor1Group = new THREE.Group();
  floor1Group.name = 'Plaza_Floor1';
  exportGroup.add(floor1Group);

  const floor2Group = new THREE.Group();
  floor2Group.name = 'Plaza_Floor2';
  exportGroup.add(floor2Group);

  const roofGroup = new THREE.Group();
  roofGroup.name = 'Plaza_RoofCap';
  exportGroup.add(roofGroup);

  // --- 1. SPACIOUS CAMPUS LAWN, TERRACOTTA PROMENADE & MONUMENT PLAZA ---
  const lawn = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(72, 68)), mats.grassMat);
  lawn.name = 'Plaza_Lawn';
  lawn.rotation.x = -Math.PI * 0.5;
  lawn.position.set(0, 0, 2);
  lawn.receiveShadow = true;
  groundPlazaGroup.add(lawn);

  // Main front terracotta ceremonial promenade (Z: 2.8 .. 22.0)
  const mainWalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.05, 19.2)), mats.plazaPaverMat);
  mainWalk.position.set(0, 0.025, 12.4);
  mainWalk.receiveShadow = true;
  groundPlazaGroup.add(mainWalk);

  // Wide front cross walkway along colonnade apron (X: -18 .. +18, Z: 2.8 .. 4.6)
  const crossWalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36.2, 0.05, 2.0)), mats.plazaPaverMat);
  crossWalk.position.set(0, 0.025, 3.8);
  crossWalk.receiveShadow = true;
  groundPlazaGroup.add(crossWalk);

  // Split E-W terracotta cross-promenade bisecting the 4 paved plaza quadrants (Z: 10.3 .. 11.7)
  for (const wx of [-8.8, 8.8]) {
    const ewWalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.2, 0.048, 1.4)), mats.plazaPaverMat);
    ewWalk.position.set(wx, 0.024, 11.0);
    ewWalk.receiveShadow = true;
    groundPlazaGroup.add(ewWalk);

    // Outer south quadrangle border walk (Z: 17.1 .. 17.95)
    const southQuadWalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.2, 0.048, 0.85)), mats.plazaPaverMat);
    southQuadWalk.position.set(wx, 0.024, 17.525);
    southQuadWalk.receiveShadow = true;
    groundPlazaGroup.add(southQuadWalk);
  }

  // Outer east & west quadrangle flank border walks (X = +/-15.65, Z: 4.8 .. 17.95)
  for (const fx of [-15.65, 15.65]) {
    const flankWalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.048, 13.15)), mats.plazaPaverMat);
    flankWalk.position.set(fx, 0.024, 11.375);
    flankWalk.receiveShadow = true;
    groundPlazaGroup.add(flankWalk);
  }

  // 4-Quadrant Paved Ceremonial Assembly Courtyard (NW, NE, SW, SE flush with brick borders)
  const quadPadGeo = trackGeo(new THREE.BoxGeometry(13.0, 0.042, 5.5));
  for (const [qx, qz] of [
    [-8.7, 7.55],
    [8.7, 7.55],
    [-8.7, 14.45],
    [8.7, 14.45],
  ]) {
    const pad = new THREE.Mesh(quadPadGeo, mats.quadPaverMat);
    pad.position.set(qx, 0.021, qz);
    pad.receiveShadow = true;
    groundPlazaGroup.add(pad);
  }

  // Front Curved Stone Memorial Stage & Tapered Pedestal (X = 8.4, Z = 18.0, north of Campus sidewalk)
  const memorialApron = setShadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.58, 1.64, 0.06, 28)), mats.plinthConcreteMat),
    false,
    true
  );
  memorialApron.position.set(8.4, 0.03, 18.0);
  groundPlazaGroup.add(memorialApron);

  const stageWallSegGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.48, 0.2));
  const stageCapSegGeo = trackGeo(new THREE.BoxGeometry(0.48, 0.08, 0.24));
  const arcSegs = 11;
  for (let s = 0; s < arcSegs; s++) {
    const ang = -0.18 + (s / (arcSegs - 1)) * (Math.PI + 0.36);
    const wx = 8.4 + Math.cos(ang) * 1.46;
    const wz = 18.0 + Math.sin(ang) * 1.46;
    const wallSeg = setShadow(new THREE.Mesh(stageWallSegGeo, mats.creamFacadeMat));
    wallSeg.position.set(wx, 0.26, wz);
    wallSeg.rotation.y = Math.PI * 0.5 - ang;
    groundPlazaGroup.add(wallSeg);

    const capSeg = setShadow(new THREE.Mesh(stageCapSegGeo, mats.tanPierMat));
    capSeg.position.set(wx, 0.53, wz);
    capSeg.rotation.y = Math.PI * 0.5 - ang;
    groundPlazaGroup.add(capSeg);
  }

  const obeliskBase = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.22, 1.12)), mats.plinthConcreteMat)
  );
  obeliskBase.position.set(8.4, 0.17, 17.55);
  groundPlazaGroup.add(obeliskBase);

  const obeliskShaft = setShadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.3, 0.46, 1.05, 4)), mats.tanPierMat)
  );
  obeliskShaft.position.set(8.4, 0.8, 17.55);
  obeliskShaft.rotation.y = Math.PI * 0.25;
  groundPlazaGroup.add(obeliskShaft);

  const obeliskCrest = setShadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.24, 0.38, 8)), mats.monumentBronzeMat)
  );
  obeliskCrest.position.set(8.4, 1.48, 17.55);
  groundPlazaGroup.add(obeliskCrest);

  const obeliskPlaque = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.28, 0.04)),
    mats.flagGoldMat
  );
  obeliskPlaque.position.set(8.4, 0.84, 17.84);
  groundPlazaGroup.add(obeliskPlaque);

  // 13 Ceremonial Flagpoles (10 across E-W cross-promenade + 3 front honor poles)
  const flagPivots: { pivot: THREE.Group; phase: number }[] = [];
  const polePedGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.34, 0.42));
  const poleCollarGeo = trackGeo(new THREE.BoxGeometry(0.3, 0.14, 0.3));
  const finialGeo = trackGeo(new THREE.SphereGeometry(0.085, 10, 8));

  PLAZA_FLAGPOLES.forEach((fp, idx) => {
    const ped = setShadow(new THREE.Mesh(polePedGeo, mats.plinthConcreteMat));
    ped.position.set(fp.x, 0.17, fp.z);
    groundPlazaGroup.add(ped);

    const collar = setShadow(new THREE.Mesh(poleCollarGeo, mats.tanPierMat));
    collar.position.set(fp.x, 0.41, fp.z);
    groundPlazaGroup.add(collar);

    const mast = setShadow(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.052, fp.height, 10)), mats.flagPoleMat)
    );
    mast.position.set(fp.x, 0.45 + fp.height * 0.5, fp.z);
    groundPlazaGroup.add(mast);

    const finial = new THREE.Mesh(finialGeo, mats.flagGoldMat);
    finial.position.set(fp.x, 0.45 + fp.height + 0.06, fp.z);
    groundPlazaGroup.add(finial);

    const isHonor = fp.flagKind <= 1;
    const flagW = isHonor ? 1.38 : 1.1;
    const flagH = isHonor ? 0.84 : 0.68;
    const flagPivot = new THREE.Group();
    flagPivot.position.set(fp.x, 0.45 + fp.height - flagH * 0.5 - 0.14, fp.z);
    flagPivot.rotation.y = idx % 2 === 0 ? 0.24 : 0.18;

    const banner = setShadow(
      new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(flagW, flagH)),
        mats.flagMats[fp.flagKind % mats.flagMats.length]
      ),
      true,
      false
    );
    banner.position.set(flagW * 0.5 + 0.035, 0, 0);
    flagPivot.add(banner);
    groundPlazaGroup.add(flagPivot);
    flagPivots.push({ pivot: flagPivot, phase: idx * 0.65 });
  });

  // 2-Tier Circular Concrete Monument Plinth (X = 0, Z = 8.6)
  const plinthOuter = setShadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.35, 3.48, 0.22, 32)), mats.plinthConcreteMat),
    false,
    true
  );
  plinthOuter.position.set(0, 0.11, 8.6);
  groundPlazaGroup.add(plinthOuter);

  const plinthInner = setShadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.15, 2.25, 0.24, 32)), mats.plinthConcreteMat),
    true,
    true
  );
  plinthInner.position.set(0, 0.34, 8.6);
  groundPlazaGroup.add(plinthInner);

  const plinthPedestal = setShadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.68, 0.85, 0.45, 24)), mats.plinthConcreteMat)
  );
  plinthPedestal.position.set(0, 0.68, 8.6);
  groundPlazaGroup.add(plinthPedestal);

  // Iconic Tall Interlocking Metallic Flame/Torch Ribbon Sculpture (~5.4m high!)
  const sculptureGroup = new THREE.Group();
  sculptureGroup.position.set(0, 0.88, 8.6);
  groundPlazaGroup.add(sculptureGroup);

  for (let r = 0; r < 5; r++) {
    const baseAng = (r / 5) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 16; s++) {
      const t = s / 16;
      const twist = baseAng + t * 2.1;
      const rad =
        t < 0.22
          ? 0.48 - t * 1.1
          : t < 0.72
            ? 0.24 + Math.sin((t - 0.22) * Math.PI * 2) * 0.34
            : 0.36 + (t - 0.72) * 1.45;
      const y = t * 5.05 + (r % 2) * 0.25 * t;
      pts.push(new THREE.Vector3(Math.cos(twist) * rad, y, Math.sin(twist) * rad));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 24, 0.068, 8, false));
    const ribbon = setShadow(new THREE.Mesh(tubeGeo, mats.monumentBronzeMat));
    sculptureGroup.add(ribbon);
  }

  // Central bronze flame finial spire
  const spire = setShadow(
    new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16, 1.35, 10)), mats.monumentBronzeMat)
  );
  spire.position.set(0, 4.75, 0);
  sculptureGroup.add(spire);

  // --- 2. GROUND FLOOR (1F) SLAB, COLONNADE, GREEN PORTAL, EAST CANOPY & STAIRCASE ---
  const slab1 = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(35.8, PLAZA_CONSTANTS.slab1Y, 10.75)), mats.plinthConcreteMat),
    false,
    true
  );
  slab1.position.set(0, PLAZA_CONSTANTS.slab1Y * 0.5, -2.52);
  floor1Group.add(slab1);

  const tile1 = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(35.3, 0.03, 10.2)),
    mats.floorTileMat
  );
  tile1.position.set(0, PLAZA_CONSTANTS.slab1Y + 0.015, -2.55);
  tile1.receiveShadow = true;
  floor1Group.add(tile1);

  // Reusable multi-bay window wall helper (crisp from both exterior and interior sides)
  const addWindowWallSegment = (
    parent: THREE.Group,
    minX: number,
    maxX: number,
    baseY: number,
    z: number,
    hasWindows = true,
    height = 3.43
  ) => {
    const width = maxX - minX;
    const cx = (minX + maxX) * 0.5;
    if (!hasWindows || width < 1.6) {
      const solid = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, height, 0.24)), mats.creamFacadeMat)
      );
      solid.position.set(cx, baseY + height * 0.5, z);
      parent.add(solid);
      return;
    }

    const lowH = 0.72;
    const topH = 0.78;
    const low = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, lowH, 0.24)), mats.creamFacadeMat)
    );
    low.position.set(cx, baseY + lowH * 0.5, z);
    parent.add(low);

    const top = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, topH, 0.24)), mats.creamFacadeMat)
    );
    top.position.set(cx, baseY + height - topH * 0.5, z);
    parent.add(top);

    const winW = width;
    const winH = height - lowH - topH;
    const winCenterY = baseY + lowH + winH * 0.5;
    const glass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(winW, winH)), mats.glassMat);
    glass.position.set(cx, winCenterY, z);
    parent.add(glass);

    // Dark bronze horizontal & vertical window mullions sealed flush against adjacent piers
    for (const fy of [-winH * 0.5 + 0.03, 0.04, winH * 0.5 - 0.03]) {
      const bar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(winW, 0.06, 0.26)),
        mats.darkMetalMat
      );
      bar.position.set(cx, winCenterY + fy, z);
      parent.add(bar);
    }
    const cols = Math.max(2, Math.round(winW / 1.35));
    const usableW = winW - 0.06;
    for (let c = 0; c <= cols; c++) {
      const mx = cx - usableW * 0.5 + (usableW * c) / cols;
      const mull = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.06, winH, 0.26)),
        mats.darkMetalMat
      );
      mull.position.set(mx, winCenterY, z);
      parent.add(mull);
    }
  };

  // Helper to build the 5-bay rear window wall along Z = -7.8 for 1F or 2F
  const addRearWindowWall = (parent: THREE.Group, baseY: number, height: number) => {
    const piers: [number, number][] = [
      [-17.8, -17.35],
      [-10.85, -9.8],
      [-3.25, -2.2],
      [3.2, 4.2],
      [10.4, 11.4],
      [17.35, 17.8],
    ];
    for (const [px0, px1] of piers) {
      addWindowWallSegment(parent, px0, px1, baseY, -7.8, false, height);
    }
    const bays: [number, number][] = [
      [-17.35, -10.85],
      [-9.8, -3.25],
      [-2.2, 3.2],
      [4.2, 10.4],
      [11.4, 17.35],
    ];
    for (const [bx0, bx1] of bays) {
      addWindowWallSegment(parent, bx0, bx1, baseY, -7.8, true, height);
    }
  };

  // 1F Rear Window Wall & Solid Side Walls (Y: 0.22 .. 3.65)
  addRearWindowWall(floor1Group, PLAZA_CONSTANTS.slab1Y, 3.43);

  for (const sx of [-17.8, 17.8]) {
    const side1 = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 3.43, 10.5)), mats.creamFacadeMat)
    );
    side1.position.set(sx, PLAZA_CONSTANTS.slab1Y + 1.715, -2.55);
    floor1Group.add(side1);
  }

  // 1F Front Recessed Storefront Wall along Z = 0.25 with 3 wide entrances:
  // West Green Portal [-12.2 .. -10.2] | Center Atrium [-0.6 .. +1.6] | East Canopy [+12.8 .. +15.0]
  addWindowWallSegment(floor1Group, -17.7, -12.2, PLAZA_CONSTANTS.slab1Y, 0.25, true);
  addWindowWallSegment(floor1Group, -10.2, -0.6, PLAZA_CONSTANTS.slab1Y, 0.25, true);
  addWindowWallSegment(floor1Group, 1.6, 12.8, PLAZA_CONSTANTS.slab1Y, 0.25, true);
  addWindowWallSegment(floor1Group, 15.0, 17.7, PLAZA_CONSTANTS.slab1Y, 0.25, true);

  // Doorway headers above the 3 open 1F entrances
  for (const [dx, dw] of [
    [-11.2, 2.05],
    [0.5, 2.25],
    [13.9, 2.25],
  ]) {
    const hdr = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(dw, 0.72, 0.22)), mats.creamFacadeMat)
    );
    hdr.position.set(dx, PLAZA_CONSTANTS.slab1Y + 3.07, 0.25);
    floor1Group.add(hdr);

    // Dark glass transom frame
    const frame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(dw, 0.07, 0.1)),
      mats.darkMetalMat
    );
    frame.position.set(dx, PLAZA_CONSTANTS.slab1Y + 2.7, 0.25);
    floor1Group.add(frame);
  }

  // 6 Lower Sandstone Colonnade Piers (X = -9.6, -5.6, -1.6, 2.4, 6.4, 10.4)
  for (const px of [-9.6, -5.6, -1.6, 2.4, 6.4, 10.4]) {
    const pier = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.66, 3.45, 0.64)), mats.tanPierMat)
    );
    pier.position.set(px, PLAZA_CONSTANTS.slab1Y + 1.725, 2.65);
    floor1Group.add(pier);
  }

  // Iconic Left Vivid Lime-Green Structural Portal Frame (visible on left-center of photo!)
  const greenL = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 3.6, 0.78)), mats.limeAccentMat)
  );
  greenL.position.set(-12.4, PLAZA_CONSTANTS.slab1Y + 1.8, 2.45);
  floor1Group.add(greenL);

  const greenR = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 3.6, 0.78)), mats.limeAccentMat)
  );
  greenR.position.set(-10.1, PLAZA_CONSTANTS.slab1Y + 1.8, 2.45);
  floor1Group.add(greenR);

  const greenHeader = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.74, 0.45, 0.8)), mats.limeAccentMat)
  );
  greenHeader.position.set(-11.25, PLAZA_CONSTANTS.slab1Y + 3.4, 2.45);
  floor1Group.add(greenHeader);

  // Right Entrance Cantilevered Dark-Steel & Glass Canopy (X: +11.6 .. +16.8, Z: +0.3 .. +3.6)
  const eastCanopyDeck = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.1, 3.1)), mats.darkMetalMat)
  );
  eastCanopyDeck.position.set(14.1, PLAZA_CONSTANTS.slab1Y + 2.95, 2.0);
  eastCanopyDeck.rotation.x = -0.04;
  floor1Group.add(eastCanopyDeck);

  for (const sx of [11.75, 16.45]) {
    const post = setShadow(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 2.86, 10)), mats.darkMetalMat)
    );
    post.position.set(sx, PLAZA_CONSTANTS.slab1Y + 1.43, 3.35);
    floor1Group.add(post);
  }

  // --- COMPOSITE 3D OFFICE FURNITURE BUILDERS (3-12 part groups, bottom-center pivoted) ---
  const execSeatGeo = trackGeo(new THREE.BoxGeometry(0.58, 0.1, 0.54));
  const execBackGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.72, 0.1));
  const execHeadGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.18, 0.11));
  const chairStemGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.045, 0.36, 10));
  const chairBaseSpokeGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.04, 0.055));
  const armRestGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.24, 0.36));

  const staffSeatGeo = trackGeo(new THREE.BoxGeometry(0.48, 0.085, 0.46));
  const staffBackGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.5, 0.07));
  const visLegGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 8));

  const monStandGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.03, 0.18));
  const monNeckGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.22, 0.05));
  const monFrameGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.4, 0.035));
  const monScreenGeo = trackGeo(new THREE.PlaneGeometry(0.63, 0.35));
  const keyboardGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.02, 0.15));

  const addExecutiveChair = (parent: THREE.Group, x: number, y: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    // 5-spoke star pedestal base
    for (let s = 0; s < 3; s++) {
      const spoke = setShadow(new THREE.Mesh(chairBaseSpokeGeo, mats.darkMetalMat));
      spoke.position.y = 0.035;
      spoke.rotation.y = (s * Math.PI) / 3;
      g.add(spoke);
    }
    const stem = setShadow(new THREE.Mesh(chairStemGeo, mats.darkMetalMat));
    stem.position.y = 0.24;
    g.add(stem);

    const seat = setShadow(new THREE.Mesh(execSeatGeo, mats.leatherChairMat));
    seat.position.y = 0.45;
    g.add(seat);

    const back = setShadow(new THREE.Mesh(execBackGeo, mats.leatherChairMat));
    back.position.set(0, 0.82, -0.23);
    back.rotation.x = -0.1;
    g.add(back);

    const headrest = setShadow(new THREE.Mesh(execHeadGeo, mats.leatherChairMat));
    headrest.position.set(0, 1.18, -0.26);
    g.add(headrest);

    for (const ax of [-0.28, 0.28]) {
      const arm = setShadow(new THREE.Mesh(armRestGeo, mats.darkMetalMat));
      arm.position.set(ax, 0.58, -0.02);
      g.add(arm);
    }
    parent.add(g);
  };

  const addStaffChair = (parent: THREE.Group, x: number, y: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    for (let s = 0; s < 3; s++) {
      const spoke = setShadow(new THREE.Mesh(chairBaseSpokeGeo, mats.darkMetalMat));
      spoke.position.y = 0.03;
      spoke.scale.set(0.86, 1, 0.86);
      spoke.rotation.y = (s * Math.PI) / 3;
      g.add(spoke);
    }
    const stem = setShadow(new THREE.Mesh(chairStemGeo, mats.darkMetalMat));
    stem.position.y = 0.22;
    g.add(stem);

    const seat = setShadow(new THREE.Mesh(staffSeatGeo, mats.staffFabricMat));
    seat.position.y = 0.44;
    g.add(seat);

    const back = setShadow(new THREE.Mesh(staffBackGeo, mats.staffFabricMat));
    back.position.set(0, 0.73, -0.2);
    back.rotation.x = -0.08;
    g.add(back);

    for (const ax of [-0.24, 0.24]) {
      const arm = setShadow(new THREE.Mesh(armRestGeo, mats.darkMetalMat));
      arm.scale.set(0.8, 0.85, 0.8);
      arm.position.set(ax, 0.55, -0.02);
      g.add(arm);
    }
    parent.add(g);
  };

  const addVisitorChair = (parent: THREE.Group, x: number, y: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    for (const [lx, lz] of [
      [-0.2, -0.19],
      [0.2, -0.19],
      [-0.2, 0.19],
      [0.2, 0.19],
    ]) {
      const leg = setShadow(new THREE.Mesh(visLegGeo, mats.darkMetalMat));
      leg.position.set(lx, 0.22, lz);
      g.add(leg);
    }
    const seat = setShadow(new THREE.Mesh(staffSeatGeo, mats.staffFabricMat));
    seat.position.y = 0.45;
    g.add(seat);

    const back = setShadow(new THREE.Mesh(staffBackGeo, mats.staffFabricMat));
    back.scale.set(0.95, 0.82, 0.9);
    back.position.set(0, 0.69, -0.2);
    g.add(back);
    parent.add(g);
  };

  const addWorkstationDesk = (
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    rotY: number,
    width: number,
    depth: number,
    withDualMonitor = false
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    const topH = 0.055;
    const deskH = 0.76;
    const top = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, topH, depth)), mats.deskWoodMat)
    );
    top.position.y = deskH - topH * 0.5;
    g.add(top);

    const modesty = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width - 0.16, 0.44, 0.04)), mats.deskWoodMat)
    );
    modesty.position.set(0, deskH - 0.27, depth * 0.35);
    g.add(modesty);

    for (const lx of [-width * 0.5 + 0.06, width * 0.5 - 0.06]) {
      const legPanel = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, deskH - topH, depth - 0.08)), mats.darkMetalMat)
      );
      legPanel.position.set(lx, (deskH - topH) * 0.5, 0);
      g.add(legPanel);
    }

    // Monitor(s) facing -Z (worker sits on -Z side looking across desk toward +Z)
    const monitorOffsets = withDualMonitor ? [-0.42, 0.42] : [0];
    for (const mx of monitorOffsets) {
      const base = setShadow(new THREE.Mesh(monStandGeo, mats.darkMetalMat));
      base.position.set(mx, deskH + 0.015, 0.12);
      g.add(base);

      const neck = setShadow(new THREE.Mesh(monNeckGeo, mats.darkMetalMat));
      neck.position.set(mx, deskH + 0.13, 0.14);
      g.add(neck);

      const frame = setShadow(new THREE.Mesh(monFrameGeo, mats.darkMetalMat));
      frame.position.set(mx, deskH + 0.29, 0.11);
      g.add(frame);

      const scr = new THREE.Mesh(monScreenGeo, mats.monitorScreenMat);
      scr.position.set(mx, deskH + 0.29, 0.09);
      scr.rotation.y = Math.PI;
      g.add(scr);
    }

    const kb = new THREE.Mesh(keyboardGeo, mats.darkMetalMat);
    kb.position.set(0, deskH + 0.01, -0.14);
    g.add(kb);

    parent.add(g);
  };

  // --- 1F FURNISHINGS: SERVICE COUNTERS, WORKERS' DESKS & WAITING CHAIRS ---
  const y1Floor = PLAZA_CONSTANTS.slab1Y + 0.03;

  // 1F Center Grand Service Counter + 2 Staff Chairs + 2 Visitor Chairs
  const desk1C = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.94, 0.75)), mats.deskWoodMat)
  );
  desk1C.position.set(0.5, y1Floor + 0.47, -4.2);
  floor1Group.add(desk1C);
  addStaffChair(floor1Group, -0.45, y1Floor, -5.05, 0);
  addStaffChair(floor1Group, 1.45, y1Floor, -5.05, 0);
  addVisitorChair(floor1Group, -0.35, y1Floor, -3.25, Math.PI);
  addVisitorChair(floor1Group, 1.35, y1Floor, -3.25, Math.PI);

  // 1F West Atrium Workers' Desks & Seating
  addWorkstationDesk(floor1Group, -14.7, y1Floor, -5.75, 0, 2.2, 0.8);
  addStaffChair(floor1Group, -14.7, y1Floor, -6.55, 0);
  addWorkstationDesk(floor1Group, -14.7, y1Floor, -2.95, 0, 2.2, 0.8);
  addStaffChair(floor1Group, -14.7, y1Floor, -3.75, 0);

  // 1F East-Center Workers' Workstations
  addWorkstationDesk(floor1Group, 6.0, y1Floor, -5.55, 0, 2.0, 0.8);
  addStaffChair(floor1Group, 6.0, y1Floor, -6.38, 0);
  addWorkstationDesk(floor1Group, 9.2, y1Floor, -5.55, 0, 2.0, 0.8);
  addStaffChair(floor1Group, 9.2, y1Floor, -6.38, 0);

  // 1F East Lobby Counter + 2 Staff Chairs + 2 Visitor Chairs
  const desk1E = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.9, 0.78)), mats.deskWoodMat)
  );
  desk1E.position.set(13.7, y1Floor + 0.45, -4.35);
  floor1Group.add(desk1E);
  addStaffChair(floor1Group, 12.85, y1Floor, -5.2, 0);
  addStaffChair(floor1Group, 14.55, y1Floor, -5.2, 0);
  addVisitorChair(floor1Group, 12.85, y1Floor, -3.35, Math.PI);
  addVisitorChair(floor1Group, 14.55, y1Floor, -3.35, Math.PI);

  // Grand Interior Staircase (X: -3.2 ascending west to X: -7.6 along Z = -4.8)
  const stepCount = 14;
  const rise = (PLAZA_CONSTANTS.floor2Y - PLAZA_CONSTANTS.slab1Y) / stepCount;
  const run = (PLAZA_CONSTANTS.stairMaxX - PLAZA_CONSTANTS.stairMinX) / stepCount;
  for (let s = 0; s < stepCount; s++) {
    const tread = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(run + 0.06, rise * (s + 1), 1.95)), mats.stairTreadMat)
    );
    const sx = PLAZA_CONSTANTS.stairMaxX - run * (s + 0.5);
    tread.position.set(sx, PLAZA_CONSTANTS.slab1Y + rise * (s + 1) * 0.5, -4.8);
    floor1Group.add(tread);
  }

  // Stairwell glass/metal side guardrails on 1F
  for (const sz of [-5.85, -3.75]) {
    const railWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.5, 1.05, 0.08)),
      mats.darkMetalMat
    );
    railWall.position.set(-5.4, PLAZA_CONSTANTS.slab1Y + 0.52, sz);
    floor1Group.add(railWall);
  }

  // --- LEFT SIDE LANDBANK 24-HOUR ATM KIOSK (X = -13.85, Z = 0.82, beside West Green Portal) ---
  const atmGroup = new THREE.Group();
  atmGroup.name = 'LANDBANK_ATM_Kiosk';
  atmGroup.position.set(-13.85, y1Floor, 0.82);

  // 1. Dark steel base kickplate
  const atmPlinth = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 0.14, 0.78)), mats.darkMetalMat)
  );
  atmPlinth.position.set(0, 0.07, 0);
  atmGroup.add(atmPlinth);

  // 2. Main brushed off-white ATM lower cabinet body
  const atmLowerBody = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.88, 0.72)), mats.atmBodyMat)
  );
  atmLowerBody.position.set(0, 0.58, -0.02);
  atmGroup.add(atmLowerBody);

  // 3. Upper console body + dark console fascia bezel
  const atmUpperBody = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.74, 0.66)), mats.atmBodyMat)
  );
  atmUpperBody.position.set(0, 1.39, -0.05);
  atmGroup.add(atmUpperBody);

  const atmConsolePanel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.78, 0.62, 0.05)),
    mats.darkMetalMat
  );
  atmConsolePanel.position.set(0, 1.38, 0.29);
  atmGroup.add(atmConsolePanel);

  // 4. Signature LANDBANK green side shroud pillars + hooded illuminated canopy
  for (const sx of [-0.47, 0.47]) {
    const cheek = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.98, 0.8)), mats.landbankGreenMat)
    );
    cheek.position.set(sx, 1.13, 0.01);
    atmGroup.add(cheek);
  }
  const atmCanopy = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.04, 0.42, 0.86)), mats.landbankGreenMat)
  );
  atmCanopy.position.set(0, 1.97, 0.03);
  atmGroup.add(atmCanopy);

  // Gold accent trim strip below canopy
  const atmGoldTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.05, 0.045, 0.87)),
    mats.landbankGoldMat
  );
  atmGoldTrim.position.set(0, 1.75, 0.03);
  atmGroup.add(atmGoldTrim);

  // 5. Crisp illuminated LANDBANK header nameplate facing plaza (+Z)
  const landbankSignMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.92, 0.29)),
    mats.landbankSignMat
  );
  landbankSignMesh.position.set(0, 1.98, 0.465);
  atmGroup.add(landbankSignMesh);

  // 6. Interactive glowing ATM screen + side bezel keys
  const atmScreenMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.4, 0.34)),
    mats.atmScreenMat
  );
  atmScreenMesh.position.set(-0.08, 1.46, 0.32);
  atmGroup.add(atmScreenMesh);

  for (const kx of [-0.32, 0.16]) {
    for (let kr = 0; kr < 3; kr++) {
      const sideKey = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.035, 0.03, 0.025)),
        mats.atmBodyMat
      );
      sideKey.position.set(kx, 1.54 - kr * 0.08, 0.32);
      atmGroup.add(sideKey);
    }
  }

  // 7. Green glowing card reader slot & receipt dispenser on right console column
  const cardSlotBezel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.11, 0.08, 0.05)),
    mats.landbankGreenMat
  );
  cardSlotBezel.position.set(0.28, 1.42, 0.32);
  atmGroup.add(cardSlotBezel);

  const receiptSlot = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.1, 0.03, 0.04)),
    mats.atmBodyMat
  );
  receiptSlot.position.set(0.28, 1.56, 0.32);
  atmGroup.add(receiptSlot);

  // 8. Angled stainless-steel PIN keypad shelf & cash dispenser shutter below
  const keypadShelf = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.055, 0.2)), mats.atmBodyMat)
  );
  keypadShelf.position.set(0, 1.14, 0.36);
  keypadShelf.rotation.x = 0.22;
  atmGroup.add(keypadShelf);

  const cashDispenser = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.36, 0.09, 0.045)),
    mats.darkMetalMat
  );
  cashDispenser.position.set(0, 0.94, 0.35);
  atmGroup.add(cashDispenser);

  // Under-canopy warm downlight bar
  const atmLightStrip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.72, 0.025, 0.1)),
    mats.lightBarMat
  );
  atmLightStrip.position.set(0, 1.74, 0.26);
  atmGroup.add(atmLightStrip);

  floor1Group.add(atmGroup);

  // Ground-level lush landscaped bushes along the front piers (leaving center, entrances & LANDBANK ATM open!)
  const shrubGeo = trackGeo(new THREE.IcosahedronGeometry(0.48, 2));
  const shrubCoords: [number, number, number][] = [
    [-16.9, 2.85, 0.95],
    [-15.7, 2.85, 1.0],
    [-8.4, 2.85, 1.05],
    [-6.9, 2.85, 1.2],
    [-4.3, 2.85, 0.95],
    [-2.8, 2.85, 1.1],
    [3.6, 2.85, 1.15],
    [5.1, 2.85, 0.98],
    [7.7, 2.85, 1.2],
    [9.2, 2.85, 1.0],
    [11.2, 2.85, 0.9],
    [16.9, 2.85, 1.08],
  ];
  const shrubInst = new THREE.InstancedMesh(shrubGeo, mats.shrubMat, shrubCoords.length);
  shrubInst.castShadow = !isSoftwareGl;
  const dummy = new THREE.Object3D();
  const cCol = new THREE.Color();
  const greens = [0x243018, 0x2d381c, 0x1d2614, 0x3b361d];
  shrubCoords.forEach(([x, z, sc], i) => {
    dummy.position.set(x, 0.42 * sc, z);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(sc * 1.15, sc * 0.92, sc);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(i, dummy.matrix);
    cCol.setHex(greens[i % greens.length]);
    shrubInst.setColorAt(i, cCol);
  });
  shrubInst.instanceMatrix.needsUpdate = true;
  if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
  shrubInst.computeBoundingSphere();
  groundPlazaGroup.add(shrubInst);

  // Flanking campus shade trees at far left/right/back edges (clear of Rear Windows view!)
  const treeCoords: [number, number, number][] = [
    [-23.5, -4.8, 1.35],
    [-21.8, 3.2, 1.18],
    [-20.5, -20.5, 1.4],
    [-11.2, -21.5, 1.38],
    [0.5, -22.2, 1.42],
    [11.4, -21.5, 1.38],
    [20.5, -20.2, 1.4],
    [23.2, -2.5, 1.3],
    [22.4, 4.5, 1.15],
  ];
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.34, 4.5, 7));
  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.treeTrunkMat, treeCoords.length);
  const canopyGeo = trackGeo(new THREE.IcosahedronGeometry(2.5, 2));
  const canopyInst = new THREE.InstancedMesh(canopyGeo, mats.treeCanopyMat, treeCoords.length * 2);
  let ci = 0;
  treeCoords.forEach(([tx, tz, sc], idx) => {
    dummy.position.set(tx, 2.25 * sc, tz);
    dummy.rotation.set(0, idx * 0.5, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    for (let l = 0; l < 2; l++) {
      dummy.position.set(tx + (l ? 0.9 : -0.7) * sc, (4.8 + l * 0.7) * sc, tz);
      dummy.rotation.set(0.2 * l, idx + l, 0);
      dummy.scale.set(1.15 * sc, 0.85 * sc, 1.05 * sc);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(ci, dummy.matrix);
      cCol.setHex(greens[(idx + l) % greens.length]);
      canopyInst.setColorAt(ci, cCol);
      ci++;
    }
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  const standaloneTreesGroup = new THREE.Group();
  standaloneTreesGroup.name = 'Plaza_Perimeter_Trees';
  standaloneTreesGroup.add(trunkInst);
  standaloneTreesGroup.add(canopyInst);
  groundPlazaGroup.add(standaloneTreesGroup);

  // --- 3. SECOND FLOOR (2F) SPACIOUS BALCONY GALLERY, PIERS, CHAMFERED WING & EMBLEM WALL ---
  // 2F Floor Slab split cleanly around the stairwell opening (X: -7.6 .. -3.2, Z: -5.8 .. -3.8)
  const addFloor2Slab = (minX: number, maxX: number, minZ: number, maxZ: number) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const slab = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.24, d)), mats.plinthConcreteMat)
    );
    slab.position.set((minX + maxX) * 0.5, PLAZA_CONSTANTS.floor2Y - 0.12, (minZ + maxZ) * 0.5);
    floor2Group.add(slab);

    const tile = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.05, 0.025, d - 0.05)), mats.floorTileMat);
    tile.position.set((minX + maxX) * 0.5, PLAZA_CONSTANTS.floor2Y + 0.012, (minZ + maxZ) * 0.5);
    tile.receiveShadow = true;
    floor2Group.add(tile);
  };

  addFloor2Slab(-17.8, -7.6, -7.8, 2.8);
  addFloor2Slab(-3.2, 17.8, -7.8, 2.8);
  addFloor2Slab(-7.6, -3.2, -7.8, -5.8);
  addFloor2Slab(-7.6, -3.2, -3.8, 2.8);

  // 2F Rear 5-Bay Window Wall & Solid Side Walls
  addRearWindowWall(floor2Group, PLAZA_CONSTANTS.floor2Y, 3.4);

  for (const sx of [-17.8, 17.8]) {
    const side2 = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 3.4, 10.5)), mats.creamFacadeMat)
    );
    side2.position.set(sx, PLAZA_CONSTANTS.floor2Y + 1.7, -2.55);
    floor2Group.add(side2);
  }

  // 2F Recessed Window/Balcony Curtain Wall along Z = 0.25 with 3 open balcony doorways:
  // [-8.4..-6.6], [-0.6..+1.6], [+7.2..+9.0]
  addWindowWallSegment(floor2Group, -17.7, -8.4, PLAZA_CONSTANTS.floor2Y, 0.25, true);
  addWindowWallSegment(floor2Group, -6.6, -0.6, PLAZA_CONSTANTS.floor2Y, 0.25, true);
  addWindowWallSegment(floor2Group, 1.6, 7.2, PLAZA_CONSTANTS.floor2Y, 0.25, true);
  addWindowWallSegment(floor2Group, 9.0, 17.7, PLAZA_CONSTANTS.floor2Y, 0.25, true);

  for (const [dx, dw] of [
    [-7.5, 1.85],
    [0.5, 2.25],
    [8.1, 1.85],
  ]) {
    const hdr = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(dw, 0.7, 0.22)), mats.creamFacadeMat)
    );
    hdr.position.set(dx, PLAZA_CONSTANTS.floor2Y + 3.05, 0.25);
    floor2Group.add(hdr);
  }

  // 6 Upper Tan Sandstone Piers continuing up cleanly to Roof Parapet
  for (const px of [-9.6, -5.6, -1.6, 2.4, 6.4, 10.4]) {
    const pier2 = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.66, 3.4, 0.64)), mats.tanPierMat)
    );
    pier2.position.set(px, PLAZA_CONSTANTS.floor2Y + 1.7, 2.65);
    floor2Group.add(pier2);
  }

  // Continuous 2F Balcony Horizontal Metal Railings along Z = 2.68 (X: -9.6 .. +10.4)
  for (const ry of [0.3, 0.58, 0.86, 1.08]) {
    const rail = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20.1, ry > 1.0 ? 0.065 : 0.035, 0.055)), mats.darkMetalMat)
    );
    rail.position.set(0.4, PLAZA_CONSTANTS.floor2Y + ry, 2.68);
    floor2Group.add(rail);
  }
  for (let bx = -9.2; bx <= 10.2; bx += 1.0) {
    const bal = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.04, 1.08, 0.04)),
      mats.darkMetalMat
    );
    bal.position.set(bx, PLAZA_CONSTANTS.floor2Y + 0.54, 2.68);
    floor2Group.add(bal);
  }

  // Left Projecting Angled/Chamfered Dark-Charcoal Atrium Frame (X: -17.8 .. -12.6)
  const chamferShape = new THREE.Shape();
  chamferShape.moveTo(0, 0);
  chamferShape.lineTo(5.2, 0);
  chamferShape.lineTo(5.2, 6.95);
  chamferShape.lineTo(0.85, 6.95);
  chamferShape.lineTo(0, 4.35);
  chamferShape.closePath();

  const innerHole = new THREE.Path();
  innerHole.moveTo(0.65, 0.35);
  innerHole.lineTo(4.75, 0.35);
  innerHole.lineTo(4.75, 6.45);
  innerHole.lineTo(1.25, 6.45);
  innerHole.lineTo(0.55, 4.25);
  innerHole.closePath();
  chamferShape.holes.push(innerHole);

  const chamferGeo = trackGeo(
    new THREE.ExtrudeGeometry(chamferShape, { depth: 0.45, bevelEnabled: false })
  );
  const chamferFrame = setShadow(new THREE.Mesh(chamferGeo, mats.creamFacadeMat));
  chamferFrame.position.set(-17.8, PLAZA_CONSTANTS.slab1Y, 2.38);
  floor2Group.add(chamferFrame);

  // Dark charcoal vertical fin inside left angled frame (matches left wing of photo!)
  const fin = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 6.4, 0.52)), mats.darkMetalMat)
  );
  fin.position.set(-15.2, PLAZA_CONSTANTS.slab1Y + 3.2, 2.45);
  floor2Group.add(fin);

  // Right Upper Feature Wall (X: +10.8 .. +17.8, Z = +2.55) with Warm Tan/Cream Contrast & Geometric Crest
  const rightWallCream = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 3.65, 0.38)), mats.creamFacadeMat)
  );
  rightWallCream.position.set(12.9, PLAZA_CONSTANTS.floor2Y + 1.6, 2.55);
  floor2Group.add(rightWallCream);

  const rightWallTan = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 3.65, 0.4)), mats.tanPierMat)
  );
  rightWallTan.position.set(16.4, PLAZA_CONSTANTS.floor2Y + 1.6, 2.55);
  floor2Group.add(rightWallTan);

  // Official Circular DEBESMSCAT Seal & "DEBESMSCAT" Sign beneath it on Right Wing
  const emblemDisc = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(1.04, 48)),
    mats.emblemMedallionMat
  );
  emblemDisc.position.set(13.8, PLAZA_CONSTANTS.floor2Y + 1.92, 2.79);
  floor2Group.add(emblemDisc);

  const debesmscatSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.45, 0.48)),
    mats.debesmscatSignMat
  );
  debesmscatSign.position.set(13.8, PLAZA_CONSTANTS.floor2Y + 0.56, 2.79);
  floor2Group.add(debesmscatSign);

  // 2F Stairwell safety guardrail (open on west side X = -7.6)
  for (const sz of [-5.85, -3.75]) {
    const gRail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.5, 1.02, 0.08)),
      mats.darkMetalMat
    );
    gRail.position.set(-5.3, PLAZA_CONSTANTS.floor2Y + 0.51, sz);
    floor2Group.add(gRail);
  }
  const eastStairRail = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.08, 1.02, 2.15)),
    mats.darkMetalMat
  );
  eastStairRail.position.set(-3.05, PLAZA_CONSTANTS.floor2Y + 0.51, -4.8);
  floor2Group.add(eastStairRail);

  // --- 2F INTERIOR FURNISHINGS: CONFERENCE ROOM, WORKERS' STATIONS & OFFICE OF THE PRESIDENT ---
  const y2Floor = PLAZA_CONSTANTS.floor2Y + 0.025;

  // 1) West Conference Room Table + 8 Executive/Staff Chairs
  const confTable = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.76, 1.35)), mats.deskWoodMat)
  );
  confTable.position.set(-13.1, y2Floor + 0.38, -4.0);
  floor2Group.add(confTable);

  for (const cx of [-14.4, -13.1, -11.8]) {
    addExecutiveChair(floor2Group, cx, y2Floor, -5.05, 0);
    addExecutiveChair(floor2Group, cx, y2Floor, -2.95, Math.PI);
  }
  addExecutiveChair(floor2Group, -15.6, y2Floor, -4.0, Math.PI * 0.5);
  addExecutiveChair(floor2Group, -10.6, y2Floor, -4.0, -Math.PI * 0.5);

  // 2) Center Open Hall: 3 Workers' Workstations facing the front windows + staff & guest chairs
  for (const wx of [-0.3, 3.2, 6.7]) {
    addWorkstationDesk(floor2Group, wx, y2Floor, -5.6, 0, 2.1, 0.85, false);
    addStaffChair(floor2Group, wx, y2Floor, -6.45, 0);
    addVisitorChair(floor2Group, wx, y2Floor, -4.55, Math.PI);
  }

  // 3) 2F East Wing: Office of the President (X: 9.8 .. 17.6, Z: -7.7 .. +0.2)
  // Glass & wood partition wall along X = 9.8 with open doorway Z: -2.6 .. -0.3
  const presPartN = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 1.05, 5.1)), mats.interiorWallMat)
  );
  presPartN.position.set(9.82, y2Floor + 0.525, -5.15);
  floor2Group.add(presPartN);

  const presGlassN = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.06, 2.25, 5.05)),
    mats.glassMat
  );
  presGlassN.position.set(9.82, y2Floor + 2.18, -5.15);
  floor2Group.add(presGlassN);

  const presPartHdr = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.72, 2.35)), mats.interiorWallMat)
  );
  presPartHdr.position.set(9.82, PLAZA_CONSTANTS.floor2Y + 3.04, -1.45);
  floor2Group.add(presPartHdr);

  const presPartS = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 3.35, 0.5)), mats.interiorWallMat)
  );
  presPartS.position.set(9.82, PLAZA_CONSTANTS.floor2Y + 1.675, -0.05);
  floor2Group.add(presPartS);

  // Executive woven carpet rug under President's desk (offset cleanly +0.009m above tiles)
  const presRug = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.4, 0.018, 3.8)),
    mats.execRugMat
  );
  presRug.position.set(13.9, y2Floor + 0.009, -4.9);
  presRug.receiveShadow = true;
  floor2Group.add(presRug);

  const yRug = y2Floor + 0.018;
  // President's Large Executive Desk with Dual Monitors + Desk Blotter + Brass Lamp + Leather Chair
  addWorkstationDesk(floor2Group, 13.9, yRug, -5.05, 0, 3.1, 0.96, true);
  addExecutiveChair(floor2Group, 13.9, yRug, -6.08, 0);

  const blotter = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.95, 0.014, 0.48)),
    mats.leatherChairMat
  );
  blotter.position.set(13.9, yRug + 0.768, -5.12);
  floor2Group.add(blotter);

  const lampBase = setShadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.04, 12)), mats.monumentBronzeMat)
  );
  lampBase.position.set(15.05, yRug + 0.78, -5.22);
  floor2Group.add(lampBase);
  const lampStem = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 8)),
    mats.monumentBronzeMat
  );
  lampStem.position.set(15.05, yRug + 0.92, -5.22);
  floor2Group.add(lampStem);
  const lampShade = setShadow(
    new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16, 0.14, 14)), mats.tanPierMat)
  );
  lampShade.position.set(15.05, yRug + 1.07, -5.22);
  floor2Group.add(lampShade);

  // 2 Visitor Executive Chairs in front of President's Desk
  addExecutiveChair(floor2Group, 13.0, yRug, -3.9, Math.PI);
  addExecutiveChair(floor2Group, 14.8, yRug, -3.9, Math.PI);

  // Executive Side Credenza / Filing Cabinet along east wall
  const presCredenza = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.88, 2.85)), mats.deskWoodMat)
  );
  presCredenza.position.set(17.25, y2Floor + 0.44, -4.9);
  floor2Group.add(presCredenza);

  // --- 4. TERRACOTTA GABLE ROOF, FRONT PARAPET & INTERIOR LIGHTS ---
  const frontParapet = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(35.8, 0.62, 0.68)), mats.creamFacadeMat)
  );
  frontParapet.position.set(0, 7.22, 2.65);
  roofGroup.add(frontParapet);

  const mainRoofSlab = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(35.8, 0.22, 10.8)), mats.creamFacadeMat)
  );
  mainRoofSlab.position.set(0, 7.12, -2.55);
  roofGroup.add(mainRoofSlab);

  // Warm Terracotta Corrugated Pitched Gable Roof (ridge Z = -2.55, eaves at Y = 7.56, ridge Y = 8.92)
  const roofRise = 1.36;
  const roofHalfRun = 5.5;
  const roofSlopeAng = Math.atan2(roofRise, roofHalfRun);
  const roofSlopeLen = Math.hypot(roofRise, roofHalfRun) + 0.1;

  const frontRoofSlope = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36.2, 0.11, roofSlopeLen)), mats.terracottaRoofMat)
  );
  frontRoofSlope.position.set(0, 8.29, -2.55 + roofHalfRun * 0.5);
  frontRoofSlope.rotation.x = roofSlopeAng;
  roofGroup.add(frontRoofSlope);

  const rearRoofSlope = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36.2, 0.11, roofSlopeLen)), mats.terracottaRoofMat)
  );
  rearRoofSlope.position.set(0, 8.29, -2.55 - roofHalfRun * 0.5);
  rearRoofSlope.rotation.x = -roofSlopeAng;
  roofGroup.add(rearRoofSlope);

  const ridgeCap = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36.26, 0.14, 0.36)), mats.terracottaRoofMat)
  );
  ridgeCap.position.set(0, 8.95, -2.55);
  roofGroup.add(ridgeCap);

  // Solid cream gable end triangles sealing west & east roof ends (X = -17.92, +17.68)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-5.4, 0);
  gableShape.lineTo(5.4, 0);
  gableShape.lineTo(0, 1.66);
  gableShape.closePath();
  const gableGeo = trackGeo(new THREE.ExtrudeGeometry(gableShape, { depth: 0.24, bevelEnabled: false }));
  for (const gx of [-17.92, 17.68]) {
    const gable = setShadow(new THREE.Mesh(gableGeo, mats.creamFacadeMat));
    gable.rotation.y = Math.PI * 0.5;
    gable.position.set(gx, 7.22, -2.55);
    roofGroup.add(gable);
  }

  const indoorLights: THREE.PointLight[] = [];
  for (const ly of [PLAZA_CONSTANTS.slab1Y + 2.8, PLAZA_CONSTANTS.floor2Y + 2.8]) {
    for (const lx of [-11.5, 0.5, 11.5]) {
      const bar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.6, 0.06, 0.2)),
        mats.lightBarMat
      );
      bar.position.set(lx, ly + 0.25, -3.5);
      (ly < 3.5 ? floor2Group : roofGroup).add(bar);

      const pt = new THREE.PointLight(0xc2e2cc, 0.9, 13, 1.85);
      pt.position.set(lx, ly, -3.5);
      group.add(pt);
      indoorLights.push(pt);
    }
  }

  // Haunted creeping vines on Plaza outer sandstone piers + boarded 2F end windows
  const plazaVineGeo = trackGeo(new THREE.BoxGeometry(0.08, 1.6, 0.08));
  for (const [vx, vz] of [
    [-9.6, 2.98],
    [10.4, 2.98],
    [-17.7, 2.86],
    [17.7, 2.75],
  ]) {
    for (let s = 0; s < 3; s++) {
      const v = new THREE.Mesh(plazaVineGeo, mats.treeCanopyMat);
      v.position.set(vx + (s % 2 ? 0.14 : -0.14), 0.9 + s * 1.45, vz);
      v.rotation.z = s % 2 ? 0.16 : -0.14;
      floor1Group.add(v);
    }
  }
  const plazaPlankGeo = trackGeo(new THREE.BoxGeometry(2.4, 0.14, 0.05));
  for (const [bx, by, rot] of [
    [-16.0, PLAZA_CONSTANTS.slab1Y + 1.5, 0.18],
    [-16.0, PLAZA_CONSTANTS.slab1Y + 1.85, -0.14],
    [16.3, PLAZA_CONSTANTS.slab1Y + 1.5, -0.16],
    [16.3, PLAZA_CONSTANTS.slab1Y + 1.85, 0.15],
  ]) {
    const p = setShadow(new THREE.Mesh(plazaPlankGeo, mats.treeTrunkMat), true, false);
    p.position.set(bx, by, 0.28);
    p.rotation.z = rot;
    floor1Group.add(p);
  }

  const skipPlazaDynamic = new Set<THREE.Object3D>([
    ...flagPivots.map((f) => f.pivot),
    standaloneTreesGroup,
  ]);
  mergeStaticMeshesByMaterial(groundPlazaGroup, skipPlazaDynamic, trackGeo, {
    includeTransparentDepthWriteFalse: true,
  });
  mergeStaticMeshesByMaterial(floor1Group, skipPlazaDynamic, trackGeo, {
    includeTransparentDepthWriteFalse: true,
  });
  mergeStaticMeshesByMaterial(floor2Group, skipPlazaDynamic, trackGeo, {
    includeTransparentDepthWriteFalse: true,
  });
  mergeStaticMeshesByMaterial(roofGroup, skipPlazaDynamic, trackGeo, {
    includeTransparentDepthWriteFalse: true,
  });

  const triangleCount = countTriangles(group);

  return {
    group,
    exportGroup,
    triangleCount,
    setFloorView: (floor: FloorFilterId, roofCutaway: boolean) => {
      if (floor === 'all') {
        floor1Group.visible = true;
        floor2Group.visible = true;
        roofGroup.visible = !roofCutaway;
      } else if (floor === '0') {
        floor1Group.visible = true;
        floor2Group.visible = false;
        roofGroup.visible = false;
      } else {
        floor1Group.visible = true;
        floor2Group.visible = true;
        roofGroup.visible = !roofCutaway;
      }
    },
    setStandaloneGroundVisible: (visible: boolean) => {
      lawn.visible = visible;
      standaloneTreesGroup.visible = visible;
    },
    setIndoorLightsVisible: (visible: boolean) => {
      for (let i = 0; i < indoorLights.length; i++) {
        indoorLights[i].visible = visible;
      }
    },
    update: (elapsed: number, flicker: boolean, isNight = true, isActiveNear = true) => {
      let anyOn = false;
      for (let i = 0; i < indoorLights.length; i++) {
        const s = evaluateFlickerChannel(elapsed, i, flicker, isNight);
        if (s.isOn) anyOn = true;
        indoorLights[i].intensity = !isActiveNear
          ? 0
          : !isNight
            ? 0.9
            : s.isOn
              ? 1.05 * s.factor
              : 0.0;
      }
      const barSample = evaluateFlickerChannel(elapsed, 0, flicker, isNight);
      mats.lightBarMat.emissiveIntensity = !isNight
        ? 0.55
        : barSample.isOn
          ? 1.35 * barSample.factor
          : anyOn
            ? 0.08
            : 0.03;
      for (let i = 0; i < flagPivots.length; i++) {
        const { pivot, phase } = flagPivots[i];
        pivot.rotation.y = 0.24 + Math.sin(elapsed * 2.1 + phase) * 0.16;
        pivot.rotation.z = Math.sin(elapsed * 2.8 + phase * 1.3) * 0.035;
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      mats.dispose();
    },
  };
}
