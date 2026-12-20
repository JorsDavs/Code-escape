import * as THREE from 'three';
import { COE_CONSTANTS } from './coeLayout';
import { createCoeMaterials } from './coeMaterials';
import { evaluateFlickerChannel } from '../lighting/flickerPattern';
import { mergeStaticMeshesByMaterial } from '../utils/meshBatcher';

export interface OsasStyleBuildingRig {
  group: THREE.Group;
  exportGroup: THREE.Group;
  triangleCount: number;
  setCutaway: (cutaway: boolean) => void;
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

export function buildCoeBuilding(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): OsasStyleBuildingRig {
  const mats = createCoeMaterials(maxAnisotropy, isSoftwareGl);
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
  group.name = 'DEBESMSCAT_CollegeOfEducation';

  const exportGroup = new THREE.Group();
  exportGroup.name = 'DEBESMSCAT_COE_Model';
  group.add(exportGroup);

  const roofCapGroup = new THREE.Group();
  roofCapGroup.name = 'COE_RoofCap';
  exportGroup.add(roofCapGroup);

  // --- 1. CAMPUS LAWN & CONCRETE PORCH / STEPS ---
  const lawn = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(46, 36)), mats.grassMat);
  lawn.name = 'COE_Lawn';
  lawn.rotation.x = -Math.PI * 0.5;
  lawn.position.set(0, 0, 2);
  lawn.receiveShadow = true;
  exportGroup.add(lawn);

  // Main raised floor slab across whole building (Y = 0..0.34, Z = -4.9..3.15)
  const buildingSlab = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(26.1, COE_CONSTANTS.porchY, 8.08)), mats.concreteStepMat),
    false,
    true
  );
  buildingSlab.position.set(0, COE_CONSTANTS.porchY * 0.5, -0.88);
  exportGroup.add(buildingSlab);

  // Tiled interior floor surface (offset cleanly above slab to avoid Z-fighting)
  const interiorTile = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(25.6, 0.03, 5.95)),
    mats.hallTileMat
  );
  interiorTile.position.set(0, COE_CONSTANTS.porchY + 0.015, -1.9);
  interiorTile.receiveShadow = true;
  exportGroup.add(interiorTile);

  // Two front concrete entry steps leading from lawn up onto portico
  const stepLower = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 0.17, 0.55)), mats.concreteStepMat),
    false,
    true
  );
  stepLower.position.set(-0.1, 0.085, 3.44);
  exportGroup.add(stepLower);

  const stepUpper = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 0.17, 0.34)), mats.concreteStepMat),
    false,
    true
  );
  stepUpper.position.set(-0.1, 0.255, 3.22);
  exportGroup.add(stepUpper);

  // --- 2. EXTERIOR BACK & SIDE WALLS ---
  const backWall = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(26.0, 3.45, 0.22)), mats.creamWallMat)
  );
  backWall.position.set(0, 1.725, -4.9);
  exportGroup.add(backWall);

  for (const sx of [-12.9, 12.9]) {
    const sideWall = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 3.45, 6.1)), mats.creamWallMat)
    );
    sideWall.position.set(sx, 1.725, -1.9);
    exportGroup.add(sideWall);
  }

  // --- 3. CENTER STEPPED-UP PARAPET + PROJECTING "COLLEGE OF EDUCATION" CANOPY ---
  // Tall stepped cream facade rising behind the canopy (X = -3.65 .. +3.25)
  const centerParapet = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.9, 1.12, 0.32)), mats.creamWallMat)
  );
  centerParapet.position.set(-0.2, 3.74, 1.15);
  exportGroup.add(centerParapet);

  const centerCoping = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.05, 0.12, 0.38)), mats.terracottaTrimMat)
  );
  centerCoping.position.set(-0.2, 4.32, 1.15);
  exportGroup.add(centerCoping);

  // Projecting rectangular light-gray entrance canopy (X = -3.35 .. +3.35, Z = 1.05 .. 3.28)
  const canopyCore = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.7, 0.64, 2.25)), mats.canopyFasciaMat)
  );
  canopyCore.position.set(0.0, 2.94, 2.16);
  exportGroup.add(canopyCore);

  // Front face signboard reading "COLLEGE OF EDUCATION"
  const canopySign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(6.58, 0.58)),
    mats.coeSignMat
  );
  canopySign.position.set(0.0, 2.94, 3.295);
  exportGroup.add(canopySign);

  // Subtle stepped canopy crown trim connecting parapet to canopy top
  const canopyRoofTrim = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.08, 2.3)), mats.terracottaTrimMat)
  );
  canopyRoofTrim.position.set(0.0, 3.28, 2.16);
  exportGroup.add(canopyRoofTrim);

  // 4 Paired Portico Columns: Cream outer square column + Terracotta brick inner pier!
  for (const px of [-2.4, -1.15, 1.15, 2.4]) {
    // Cream front column
    const creamCol = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 2.34, 0.34)), mats.creamWallMat)
    );
    creamCol.position.set(px, COE_CONSTANTS.porchY + 1.17, 2.9);
    exportGroup.add(creamCol);

    // Paired terracotta-brick inner pier right behind it (matches photo!)
    const brickPier = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 2.34, 0.42)), mats.brickPierMat)
    );
    brickPier.position.set(px + (px < 0 ? 0.16 : -0.16), COE_CONSTANTS.porchY + 1.17, 2.42);
    exportGroup.add(brickPier);
  }

  // Central Entrance Recessed Wall + Open Wooden Double Door + Flanking Windows
  // Wall segments leaving open doorway X in [-0.95, +0.55]
  for (const [wx, ww] of [
    [-2.15, 2.4],
    [1.9, 2.7],
  ]) {
    const lowWall = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ww, 0.84, 0.2)), mats.creamWallMat)
    );
    lowWall.position.set(wx, COE_CONSTANTS.porchY + 0.42, 1.08);
    exportGroup.add(lowWall);

    const topWall = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ww, 0.8, 0.2)), mats.creamWallMat)
    );
    topWall.position.set(wx, COE_CONSTANTS.porchY + 2.48, 1.08);
    exportGroup.add(topWall);
  }

  const doorHeader = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 0.56, 0.22)), mats.creamWallMat)
  );
  doorHeader.position.set(-0.2, COE_CONSTANTS.porchY + 2.58, 1.08);
  exportGroup.add(doorHeader);

  // Helper for multi-pane dark wood window
  const addMultiPaneWindow = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    cols: number,
    rows: number
  ) => {
    const glass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mats.glassMat);
    glass.position.set(cx, cy, cz + 0.01);
    exportGroup.add(glass);

    // Outer frame
    for (const [fx, fy, fw, fh] of [
      [cx, cy + h * 0.5, w + 0.08, 0.06],
      [cx, cy - h * 0.5, w + 0.08, 0.06],
      [cx - w * 0.5, cy, 0.06, h],
      [cx + w * 0.5, cy, 0.06, h],
    ]) {
      const bar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(fw, fh, 0.09)),
        mats.darkWoodMat
      );
      bar.position.set(fx, fy, cz);
      exportGroup.add(bar);
    }

    for (let c = 1; c < cols; c++) {
      const mx = cx - w * 0.5 + (w * c) / cols;
      const vBar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.04, h, 0.07)),
        mats.darkWoodMat
      );
      vBar.position.set(mx, cy, cz);
      exportGroup.add(vBar);
    }
    for (let r = 1; r < rows; r++) {
      const my = cy - h * 0.5 + (h * r) / rows;
      const hBar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w, 0.035, 0.07)),
        mats.darkWoodMat
      );
      hBar.position.set(cx, my, cz);
      exportGroup.add(hBar);
    }
  };

  // Portico flanking dark-wood windows
  addMultiPaneWindow(-1.82, COE_CONSTANTS.porchY + 1.48, 1.08, 1.18, 1.26, 3, 2);
  addMultiPaneWindow(1.52, COE_CONSTANTS.porchY + 1.48, 1.08, 1.3, 1.26, 3, 2);

  // Open Wooden/Glass Double Entrance Door (center X = -0.2, swung open inward)
  const doorW = 1.48;
  const doorH = 2.24;
  for (const side of [-1, 1]) {
    const jamb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.07, doorH, 0.14)),
      mats.darkWoodMat
    );
    jamb.position.set(-0.2 + side * (doorW * 0.5), COE_CONSTANTS.porchY + doorH * 0.5, 1.08);
    exportGroup.add(jamb);

    const leafPivot = new THREE.Group();
    leafPivot.position.set(-0.2 + side * (doorW * 0.5 - 0.04), COE_CONSTANTS.porchY, 1.08);
    leafPivot.rotation.y = side * 1.15;
    exportGroup.add(leafPivot);

    const leafW = doorW * 0.47;
    const panelLower = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leafW, 0.96, 0.05)), mats.darkWoodMat)
    );
    panelLower.position.set(-side * (leafW * 0.5), 0.48, 0);
    leafPivot.add(panelLower);

    const upperGlass = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(leafW - 0.12, 1.12)),
      mats.glassMat
    );
    upperGlass.position.set(-side * (leafW * 0.5), 1.56, 0);
    leafPivot.add(upperGlass);

    for (const [rx, ry, rw, rh] of [
      [-side * (leafW * 0.5), 2.18, leafW, 0.07],
      [-side * 0.03, 1.58, 0.06, 1.22],
      [-side * (leafW - 0.03), 1.58, 0.06, 1.22],
    ]) {
      const stile = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(rw, rh, 0.05)),
        mats.darkWoodMat
      );
      stile.position.set(rx, ry, 0);
      leafPivot.add(stile);
    }

    const handle = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.3, 8)),
      mats.steelMat
    );
    handle.position.set(-side * (leafW - 0.09), 1.05, 0.04);
    leafPivot.add(handle);
  }

  // --- 4. WEST & EAST ACADEMIC WINGS (CREAM + TERRACOTTA REVEALS & MULTI-PANE WINDOWS) ---
  // West Wing (X: -12.9 .. -3.35)
  const westLower = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.55, 0.92, 0.22)), mats.creamWallMat)
  );
  westLower.position.set(-8.12, COE_CONSTANTS.porchY + 0.46, 1.08);
  exportGroup.add(westLower);

  const westHeader = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.55, 0.98, 0.26)), mats.creamWallMat)
  );
  westHeader.position.set(-8.12, COE_CONSTANTS.porchY + 2.75, 1.1);
  exportGroup.add(westHeader);

  const westRoofCoping = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.65, 0.14, 0.32)), mats.terracottaTrimMat)
  );
  westRoofCoping.position.set(-8.12, COE_CONSTANTS.porchY + 3.28, 1.12);
  exportGroup.add(westRoofCoping);

  // Cream wall piers between West windows + Terracotta reveal pier beside portico
  for (const [px, pw, mat] of [
    [-12.5, 0.85, mats.creamWallMat],
    [-9.2, 0.95, mats.creamWallMat],
    [-5.8, 1.35, mats.creamWallMat],
    [-5.05, 0.46, mats.terracottaTrimMat],
    [-3.42, 0.46, mats.terracottaTrimMat],
  ] as const) {
    const pier = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(pw, 1.48, 0.28)), mat)
    );
    pier.position.set(px, COE_CONSTANTS.porchY + 1.66, 1.1);
    exportGroup.add(pier);
  }

  // 2 wide classroom windows on left + 1 shaded side window near canopy
  addMultiPaneWindow(-10.85, COE_CONSTANTS.porchY + 1.66, 1.1, 2.2, 1.38, 4, 2);
  addMultiPaneWindow(-7.55, COE_CONSTANTS.porchY + 1.66, 1.1, 2.2, 1.38, 4, 2);
  addMultiPaneWindow(-4.22, COE_CONSTANTS.porchY + 1.66, 1.1, 1.15, 1.34, 3, 2);

  // East Wing (X: +3.25 .. +12.9) with warm terracotta fascia + 3-pane dark windows
  const eastLower = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.65, 0.94, 0.22)), mats.creamWallMat)
  );
  eastLower.position.set(8.08, COE_CONSTANTS.porchY + 0.47, 1.08);
  exportGroup.add(eastLower);

  // Warm terracotta/peach continuous upper fascia beam matching the right side of photo!
  const eastTerracottaBeam = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.75, 0.92, 0.3)), mats.terracottaTrimMat)
  );
  eastTerracottaBeam.position.set(8.08, COE_CONSTANTS.porchY + 2.74, 1.14);
  exportGroup.add(eastTerracottaBeam);

  for (const [px, pw, mat] of [
    [3.65, 0.85, mats.terracottaTrimMat],
    [6.35, 1.1, mats.creamWallMat],
    [9.15, 1.05, mats.terracottaTrimMat],
    [12.55, 0.72, mats.darkWoodMat],
  ] as const) {
    const pier = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(pw, 1.48, 0.28)), mat)
    );
    pier.position.set(px, COE_CONSTANTS.porchY + 1.66, 1.1);
    exportGroup.add(pier);
  }

  addMultiPaneWindow(4.95, COE_CONSTANTS.porchY + 1.66, 1.1, 1.62, 1.34, 3, 3);
  addMultiPaneWindow(7.72, COE_CONSTANTS.porchY + 1.66, 1.1, 1.62, 1.34, 3, 3);
  addMultiPaneWindow(11.15, COE_CONSTANTS.porchY + 1.66, 1.1, 1.48, 1.32, 3, 3);

  // --- 5. FLAGPOLE, TRASH BINS & RAISED STONE PLANTER CURBS ---
  // Tall flagpole rising just left of center pavilion (matches photo!)
  const poleBase = setShadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.42, 12)), mats.concreteStepMat)
  );
  poleBase.position.set(-5.3, 0.21, 1.6);
  exportGroup.add(poleBase);

  const flagpole = setShadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.048, 7.2, 10)), mats.terracottaTrimMat)
  );
  flagpole.position.set(-5.3, 3.8, 1.6);
  exportGroup.add(flagpole);

  // Red & Black recycling/trash bins on porch right side (visible in photo!)
  for (const [bx, mat] of [
    [1.68, mats.redBinMat],
    [2.05, mats.blackBinMat],
  ] as const) {
    const bin = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.68, 0.32)), mat)
    );
    bin.position.set(bx, COE_CONSTANTS.porchY + 0.34, 2.02);
    exportGroup.add(bin);
  }

  // Blue plastic water/utility drum on West planter edge (matches photo!)
  const blueBin = setShadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.17, 0.16, 0.56, 14)), mats.blueBinMat)
  );
  blueBin.position.set(-7.15, 0.56, 1.85);
  exportGroup.add(blueBin);

  // Raised stone-masonry planter curbs flanking both wings
  const planterWest = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.35, 0.42, 1.05)), mats.stonePlanterMat)
  );
  planterWest.position.set(-7.85, 0.21, 1.8);
  exportGroup.add(planterWest);

  const planterEast = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.65, 0.42, 1.05)), mats.stonePlanterMat)
  );
  planterEast.position.set(7.75, 0.21, 1.8);
  exportGroup.add(planterEast);

  // --- 6. TRIMMED ROUND TOPIARY SHRUBS & LUSH TROPICAL CAMPUS TREES ---
  // Round trimmed topiary bushes along the East & West planters (InstancedMesh)
  const topiaryGeo = trackGeo(new THREE.IcosahedronGeometry(0.42, 2));
  const topiarySpecs: [number, number, number, number][] = [
    // East wing manicured round bushes (visible right in front of East planter)
    [3.55, 0.62, 1.88, 0.92],
    [4.45, 0.56, 1.92, 0.78],
    [5.35, 0.64, 1.88, 0.96],
    [6.25, 0.58, 1.92, 0.82],
    [7.3, 0.68, 1.86, 1.05],
    [8.4, 0.6, 1.92, 0.86],
    [9.45, 0.66, 1.88, 1.02],
    [10.55, 0.62, 1.9, 0.9],
    [11.65, 0.64, 1.88, 0.95],
    // West wing lush shrubs & beside portico steps
    [-3.15, 0.64, 2.35, 1.05],
    [-3.85, 0.58, 2.2, 0.88],
    [-4.65, 0.62, 1.9, 0.92],
    [-6.35, 0.54, 1.88, 0.76],
    [-8.95, 0.56, 1.88, 0.8],
    [-10.4, 0.54, 1.9, 0.78],
    [-11.8, 0.58, 1.86, 0.86],
  ];
  const topiaryMesh = new THREE.InstancedMesh(
    topiaryGeo,
    mats.topiaryMat,
    topiarySpecs.length
  );
  topiaryMesh.castShadow = !isSoftwareGl;
  topiaryMesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  const shrubPalette = [0x243018, 0x2d381c, 0x1d2614, 0x3b351c];
  topiarySpecs.forEach(([x, y, z, sc], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, i * 0.85, 0);
    dummy.scale.set(sc * 1.15, sc * 0.86, sc);
    dummy.updateMatrix();
    topiaryMesh.setMatrixAt(i, dummy.matrix);
    cColor.setHex(shrubPalette[i % shrubPalette.length]);
    topiaryMesh.setColorAt(i, cColor);
  });
  topiaryMesh.instanceMatrix.needsUpdate = true;
  if (topiaryMesh.instanceColor) topiaryMesh.instanceColor.needsUpdate = true;
  topiaryMesh.computeBoundingSphere();
  exportGroup.add(topiaryMesh);

  // Leafy foreground & potted accents near porch steps + left lawn corner
  const leafPlaneGeo = trackGeo(new THREE.PlaneGeometry(0.92, 0.92));
  const leafSpots: [number, number, number][] = [
    [-3.1, 0.85, 2.55],
    [-3.6, 0.82, 2.6],
    [-10.9, 0.62, 4.9],
    [-11.5, 0.78, 4.6],
    [2.75, 0.78, 2.45],
  ];
  const leafInst = new THREE.InstancedMesh(
    leafPlaneGeo,
    mats.leafCutoutMat,
    leafSpots.length * 4
  );
  let li = 0;
  for (const [lx, ly, lz] of leafSpots) {
    for (let k = 0; k < 4; k++) {
      dummy.position.set(lx + (k - 1.5) * 0.12, ly + (k % 2) * 0.14, lz);
      dummy.rotation.set(-0.25, (k / 4) * Math.PI, 0.15 * (k % 2 ? 1 : -1));
      dummy.scale.setScalar(0.85 + (k % 3) * 0.18);
      dummy.updateMatrix();
      leafInst.setMatrixAt(li++, dummy.matrix);
    }
  }
  leafInst.instanceMatrix.needsUpdate = true;
  leafInst.computeBoundingSphere();
  exportGroup.add(leafInst);

  // Lush tall campus trees behind the building (gives that unmistakable green canopy silhouette!)
  const treeCoords: [number, number, number][] = [
    [-14.8, -8.2, 1.28],
    [-11.4, -9.2, 1.38],
    [-7.6, -8.8, 1.24],
    [-3.6, -9.3, 1.32],
    [0.5, -9.5, 1.36],
    [4.4, -9.0, 1.26],
    [8.2, -9.2, 1.32],
    [11.8, -8.8, 1.25],
    [15.4, -7.8, 1.28],
    [-16.2, -2.2, 1.15],
    [16.0, -2.5, 1.15],
  ];

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.34, 4.2, 7));
  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.treeTrunkMat, treeCoords.length);
  const canopyGeo = trackGeo(new THREE.IcosahedronGeometry(2.35, 2));
  const canopyInst = new THREE.InstancedMesh(
    canopyGeo,
    mats.treeCanopyMat,
    treeCoords.length * 3
  );
  canopyInst.castShadow = !isSoftwareGl;

  const canopyPalette = [0x172011, 0x1e2816, 0x272d18, 0x141b0e];
  let ci = 0;
  treeCoords.forEach(([tx, tz, sc], idx) => {
    dummy.position.set(tx, 2.1 * sc, tz);
    dummy.rotation.set(0, idx * 0.6, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    for (let lobe = 0; lobe < 3; lobe++) {
      const ang = idx * 1.1 + lobe * 2.1;
      dummy.position.set(
        tx + Math.cos(ang) * 1.15 * sc,
        (4.5 + (lobe % 2) * 0.9) * sc,
        tz + Math.sin(ang) * 0.95 * sc
      );
      dummy.rotation.set(lobe * 0.4, ang, 0);
      dummy.scale.set(1.15 * sc, 0.88 * sc, 1.05 * sc);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(ci, dummy.matrix);
      cColor.setHex(canopyPalette[(idx + lobe) % canopyPalette.length]);
      canopyInst.setColorAt(ci, cColor);
      ci++;
    }
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  exportGroup.add(trunkInst);
  exportGroup.add(canopyInst);

  // --- 7. WALKABLE INTERIOR PARTITIONS, 5 ROOMS, CLASSROOM CHALKBOARDS, DESKS & ROOF ---
  // Interior partitions separating 5 rooms (open doorways Z in [-2.6..-1.1])
  for (const px of [-8.5, -4.12, 3.55, 8.2]) {
    const partN = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 3.05, 2.25)), mats.interiorWallMat)
    );
    partN.position.set(px, COE_CONSTANTS.porchY + 1.525, -3.72);
    exportGroup.add(partN);

    const partS = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 3.05, 2.1)), mats.interiorWallMat)
    );
    partS.position.set(px, COE_CONSTANTS.porchY + 1.525, -0.02);
    exportGroup.add(partS);

    const header = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.72, 1.6)), mats.interiorWallMat)
    );
    header.position.set(px, COE_CONSTANTS.porchY + 2.69, -1.85);
    exportGroup.add(header);
  }

  // Dean Lobby Reception Desk & Wooden Trophy Cabinet (Room 3)
  const lobbyDesk = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.88, 0.72)), mats.deskWoodMat)
  );
  lobbyDesk.position.set(-1.98, COE_CONSTANTS.porchY + 0.44, -3.05);
  exportGroup.add(lobbyDesk);

  const lobbyCab = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 1.9, 0.48)), mats.darkWoodMat)
  );
  lobbyCab.position.set(2.08, COE_CONSTANTS.porchY + 0.95, -4.42);
  exportGroup.add(lobbyCab);

  // Green Chalkboards + Teacher Podiums + Student Armchair Desks in 3 Lecture Rooms & Faculty Office
  for (const roomX of [-10.65, -6.3, 5.9, 10.55]) {
    const board = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.6, 1.12, 0.06)),
      mats.chalkboardMat
    );
    board.position.set(roomX, COE_CONSTANTS.porchY + 1.68, -4.76);
    exportGroup.add(board);

    const podium = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.35, 0.78, 0.6)), mats.deskWoodMat)
    );
    podium.position.set(roomX, COE_CONSTANTS.porchY + 0.39, -3.72);
    exportGroup.add(podium);

    for (const dxOff of [-0.95, 0.95]) {
      const dx = roomX + dxOff;
      const dz = -0.55;
      const deskTop = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.06, 0.5)), mats.deskWoodMat)
      );
      deskTop.position.set(dx, COE_CONSTANTS.porchY + 0.72, dz);
      exportGroup.add(deskTop);

      const deskBase = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.68, 0.68, 0.05)),
        mats.steelMat
      );
      deskBase.position.set(dx, COE_CONSTANTS.porchY + 0.34, dz - 0.18);
      exportGroup.add(deskBase);
    }
  }

  // Fluorescent ceiling bars + warm interior point lights across all 5 rooms
  const indoorLights: THREE.PointLight[] = [];
  for (const lx of [-10.6, -6.3, -0.2, 5.9, 10.5]) {
    const bar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.3, 0.06, 0.18)),
      mats.lightFixtureMat
    );
    bar.position.set(lx, COE_CONSTANTS.porchY + 3.04, -2.1);
    roofCapGroup.add(bar);

    const pt = new THREE.PointLight(0xc4e2cc, 0.9, 10, 1.85);
    pt.position.set(lx, COE_CONSTANTS.porchY + 2.75, -2.0);
    group.add(pt);
    indoorLights.push(pt);
  }

  // Roof slab (toggled off cleanly in Cutaway mode)
  const mainRoof = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(26.2, 0.2, 6.25)), mats.roofCapMat)
  );
  mainRoof.position.set(0, 3.55, -1.9);
  roofCapGroup.add(mainRoof);

  // Haunted creeping vines on corner piers & boarded outer wing windows
  const coeVineGeo = trackGeo(new THREE.BoxGeometry(0.07, 1.35, 0.07));
  for (const [vx, vz] of [
    [-12.6, 1.25],
    [12.6, 1.25],
    [-2.4, 3.08],
    [2.4, 3.08],
  ]) {
    for (let s = 0; s < 2; s++) {
      const v = new THREE.Mesh(coeVineGeo, mats.treeCanopyMat);
      v.position.set(vx + (s ? 0.12 : -0.12), COE_CONSTANTS.porchY + 0.8 + s * 1.1, vz);
      v.rotation.z = s ? -0.16 : 0.18;
      exportGroup.add(v);
    }
  }
  const coePlankGeo = trackGeo(new THREE.BoxGeometry(2.05, 0.14, 0.05));
  for (const [bx, by, rot] of [
    [-10.85, COE_CONSTANTS.porchY + 1.52, 0.19],
    [-10.85, COE_CONSTANTS.porchY + 1.88, -0.15],
    [11.15, COE_CONSTANTS.porchY + 1.52, -0.18],
    [11.15, COE_CONSTANTS.porchY + 1.88, 0.14],
  ]) {
    const p = setShadow(new THREE.Mesh(coePlankGeo, mats.darkWoodMat), true, false);
    p.position.set(bx, by, 1.14);
    p.rotation.z = rot;
    exportGroup.add(p);
  }

  const skipCoe = new Set<THREE.Object3D>([roofCapGroup, lawn]);
  mergeStaticMeshesByMaterial(roofCapGroup, skipCoe, trackGeo, {
    includeTransparentDepthWriteFalse: true,
  });
  mergeStaticMeshesByMaterial(exportGroup, skipCoe, trackGeo, {
    includeTransparentDepthWriteFalse: true,
  });

  const triangleCount = countTriangles(group);

  return {
    group,
    exportGroup,
    triangleCount,
    setCutaway: (cutaway: boolean) => {
      roofCapGroup.visible = !cutaway;
    },
    setStandaloneGroundVisible: (visible: boolean) => {
      lawn.visible = visible;
    },
    setIndoorLightsVisible: (visible: boolean) => {
      for (let i = 0; i < indoorLights.length; i++) {
        indoorLights[i].visible = visible;
      }
    },
    update: (elapsed: number, flicker: boolean, isNight = true, isActiveNear = true) => {
      for (let i = 0; i < indoorLights.length; i++) {
        const s = evaluateFlickerChannel(elapsed, i, flicker, isNight);
        indoorLights[i].intensity = !isActiveNear
          ? 0
          : !isNight
            ? 0.85
            : s.isOn
              ? 0.95 * s.factor
              : 0.0;
      }
      const fixSample = evaluateFlickerChannel(elapsed, 1, flicker, isNight);
      mats.lightFixtureMat.emissiveIntensity = !isNight
        ? 0.52
        : fixSample.isOn
          ? 1.3 * fixSample.factor
          : 0.03;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      mats.dispose();
    },
  };
}
