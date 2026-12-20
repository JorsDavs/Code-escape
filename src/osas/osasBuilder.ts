import * as THREE from 'three';
import { createSeededRng } from '../character/dna';
import { createOsasMaterials } from './osasMaterials';
import { evaluateFlickerChannel } from '../lighting/flickerPattern';
import { mergeStaticMeshesByMaterial } from '../utils/meshBatcher';

export interface OsasBuildingRig {
  group: THREE.Group;
  exportGroup: THREE.Group;
  triangleCount: number;
  setCutaway: (cutaway: boolean) => void;
  setStandaloneGroundVisible: (visible: boolean) => void;
  setIndoorLightsVisible: (visible: boolean) => void;
  update: (elapsed: number, flicker: boolean, isNight?: boolean, isActiveNear?: boolean) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function createCrossedFrondGeometry(): THREE.BufferGeometry {
  const planes: THREE.BufferGeometry[] = [];
  const angles = [0, Math.PI / 3, (2 * Math.PI) / 3];
  for (let i = 0; i < angles.length; i++) {
    const g = new THREE.PlaneGeometry(0.85, 0.72, 2, 2);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const px = pos.getX(v);
      const py = pos.getY(v);
      pos.setY(v, py - Math.abs(px) * 0.16);
      pos.setZ(v, Math.sin(px * 3.0 + i) * 0.07);
    }
    g.rotateY(angles[i]);
    g.rotateX((i - 1) * 0.22);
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

export function buildOsasBuilding(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): OsasBuildingRig {
  const mats = createOsasMaterials(maxAnisotropy);
  const geometries: THREE.BufferGeometry[] = [];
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
  group.name = 'DEBESMSCAT_OSAS_Scene';

  const exportGroup = new THREE.Group();
  exportGroup.name = 'DEBESMSCAT_OSAS_Building';
  group.add(exportGroup);

  const roofCapGroup = new THREE.Group();
  roofCapGroup.name = 'OSAS_RoofCap';
  exportGroup.add(roofCapGroup);

  // --- 1. CAMPUS LAWN & TWIN CONCRETE STEPPING-STONE WALKWAYS ---
  const lawn = setShadow(
    new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(60, 60)), mats.grassMat),
    false,
    true
  );
  lawn.name = 'OSAS_Lawn';
  lawn.rotation.x = -Math.PI * 0.5;
  lawn.position.set(0, 0, 2);
  group.add(lawn);

  const paverGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.04, 0.56));
  for (const pathX of [-2.52, 2.52]) {
    for (let s = 0; s < 6; s++) {
      const paver = setShadow(new THREE.Mesh(paverGeo, mats.paverMat), false, true);
      paver.position.set(pathX, 0.02, 2.95 + s * 1.05);
      exportGroup.add(paver);
    }
  }

  // --- 2. PORCH & INTERIOR SLABS ---
  const porchSlab = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.9, 0.14, 1.75)), mats.porchTileMat),
    false,
    true
  );
  porchSlab.position.set(0, 0.07, 1.77);
  exportGroup.add(porchSlab);

  const interiorFloor = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(21.6, 0.14, 5.25)), mats.interiorTileMat),
    false,
    true
  );
  interiorFloor.position.set(0, 0.07, -1.7);
  exportGroup.add(interiorFloor);

  // --- 3. CENTRAL PAVILION SHELL, STACKED STONE & "STUDENT SERVICES" SIGN ---
  // Back wall
  const backWall = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(21.7, 3.45, 0.2)), mats.yellowWallMat)
  );
  backWall.position.set(0, 1.725, -4.3);
  exportGroup.add(backWall);

  // Outer West & East wing walls
  for (const sx of [-10.8, 10.8]) {
    const sideWall = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 3.45, 5.25)), mats.yellowWallMat)
    );
    sideWall.position.set(sx, 1.725, -1.7);
    exportGroup.add(sideWall);
  }

  // Central Pavilion side walls (extending above wings from Y=0 to Y=4.5)
  for (const sx of [-4.9, 4.9]) {
    const upperSide = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 4.5, 3.3)), mats.creamStuccoMat)
    );
    upperSide.position.set(sx, 2.25, 0.65);
    exportGroup.add(upperSide);
  }

  // Interior wing partition walls splitting OSAS into 5 offices with doorways at Z in [-1.9, -0.5]
  for (const px of [-7.85, -4.9, 4.9, 7.85]) {
    const partN = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 3.3, 2.35)), mats.creamStuccoMat)
    );
    partN.position.set(px, 1.79, -3.08);
    exportGroup.add(partN);

    const partS = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 3.3, 1.42)), mats.creamStuccoMat)
    );
    partS.position.set(px, 1.79, 0.21);
    exportGroup.add(partS);

    const lintel = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 1.05, 1.42)), mats.creamStuccoMat)
    );
    lintel.position.set(px, 2.92, -1.2);
    exportGroup.add(lintel);
  }

  // Upper Central Parapet Facade (Z = 2.22, Y = 2.58 .. 4.55)
  // Left & Right Cream Stucco Side Bays
  for (const cx of [-4.22, 4.22]) {
    const bay = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 1.98, 0.24)), mats.creamStuccoMat)
    );
    bay.position.set(cx, 3.57, 2.22);
    exportGroup.add(bay);
  }
  // Upper parapet backing beam spanning behind stacked stone
  const upperStoneBacking = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.08, 1.96, 0.2)), mats.creamStuccoMat)
  );
  upperStoneBacking.position.set(0, 3.56, 2.2);
  exportGroup.add(upperStoneBacking);

  // Multi-tone Stacked Ledgestone Cladding Face
  const stonePanel = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.04, 1.92, 0.08)), mats.stoneMat)
  );
  stonePanel.position.set(0, 3.56, 2.3);
  exportGroup.add(stonePanel);

  // Cream & Dark-Green "STUDENT SERVICES" Signboard Plaque
  const signboard = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.96, 0.78, 0.08)), mats.signboardMat)
  );
  signboard.position.set(0, 3.58, 2.36);
  exportGroup.add(signboard);

  // Maroon Parapet Coping & Vertical Trim Bands
  const topCoping = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.05, 0.14, 0.34)), mats.maroonTrimMat)
  );
  topCoping.position.set(0, 4.58, 2.22);
  exportGroup.add(topCoping);

  for (const tx of [-4.9, -3.52, 3.52, 4.9]) {
    const vTrim = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 2.02, 0.3)), mats.maroonTrimMat)
    );
    vTrim.position.set(tx, 3.57, 2.23);
    exportGroup.add(vTrim);
  }

  // Cantilevered Flat Concrete Canopy Overhang (Z = 0.9 .. 2.75 at Y = 2.54)
  const canopy = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.96, 0.14, 1.86)), mats.canopySlabMat)
  );
  canopy.position.set(0, 2.54, 1.82);
  exportGroup.add(canopy);

  const canopyFrontTrim = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.0, 0.07, 0.06)), mats.maroonTrimMat)
  );
  canopyFrontTrim.position.set(0, 2.58, 2.75);
  exportGroup.add(canopyFrontTrim);

  // 4 Slim Maroon Support Pillars under Canopy
  for (const px of [-4.65, -1.35, 1.35, 4.65]) {
    const col = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 2.42, 0.14)), mats.maroonTrimMat)
    );
    col.position.set(px, 1.35, 2.45);
    exportGroup.add(col);
  }

  // --- 4. RECESSED YELLOW STOREFRONT, OPEN DOUBLE GLASS DOORS & WINDOWS ---
  // Wall pillars around Left Door [-3.4..-1.65] & Right Door [1.65..3.4]
  for (const [wx, ww] of [
    [-4.18, 1.55],
    [-1.35, 0.6],
    [0.0, 0.54],
    [1.35, 0.6],
    [4.18, 1.55],
  ]) {
    const wallSeg = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(ww, 2.42, 0.16)), mats.yellowWallMat)
    );
    wallSeg.position.set(wx, 1.35, 0.9);
    exportGroup.add(wallSeg);
  }

  // Spandrel headers over doors and center windows
  const frontHeader = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.8, 0.34, 0.18)), mats.yellowWallMat)
  );
  frontHeader.position.set(0, 2.41, 0.9);
  exportGroup.add(frontHeader);

  for (const [cx, cw] of [
    [-0.66, 0.8],
    [0.66, 0.8],
  ]) {
    // Low sill wall below tall center windows
    const sill = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cw + 0.06, 0.62, 0.16)), mats.yellowWallMat)
    );
    sill.position.set(cx, 0.45, 0.9);
    exportGroup.add(sill);

    const frame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(cw, 1.5, 0.08)),
      mats.darkFrameMat
    );
    frame.position.set(cx, 1.5, 0.9);
    exportGroup.add(frame);

    const glass = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(cw - 0.1, 1.38)),
      mats.glassMat
    );
    glass.position.set(cx, 1.5, 0.91);
    exportGroup.add(glass);
  }

  // Left & Right Double Glass Entrance Doors (ajar/swung open so Walk Mode enters smoothly!)
  const addDoubleGlassDoor = (centerX: number, useFloralDecal: boolean) => {
    const dW = 1.72;
    const dH = 2.12;
    const topBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(dW + 0.08, 0.07, 0.12)),
      mats.darkFrameMat
    );
    topBar.position.set(centerX, 0.14 + dH, 0.9);
    exportGroup.add(topBar);

    for (const side of [-1, 1]) {
      const jamb = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.06, dH, 0.12)),
        mats.darkFrameMat
      );
      jamb.position.set(centerX + side * (dW * 0.5), 0.14 + dH * 0.5, 0.9);
      exportGroup.add(jamb);

      // Door leaf swung open inward into lobby (~68 deg) so central entrance stays passable!
      const leafPivot = new THREE.Group();
      leafPivot.position.set(centerX + side * (dW * 0.5 - 0.04), 0.14, 0.9);
      leafPivot.rotation.y = side * 1.18;
      exportGroup.add(leafPivot);

      const leafW = dW * 0.48;
      const pane = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(leafW - 0.08, dH - 0.12)),
        useFloralDecal ? mats.floralGlassMat : mats.glassMat
      );
      pane.position.set(-side * (leafW * 0.5), dH * 0.5, 0);
      leafPivot.add(pane);

      // Aluminum perimeter stiles & rails
      const topRail = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(leafW, 0.06, 0.04)),
        mats.darkFrameMat
      );
      topRail.position.set(-side * (leafW * 0.5), dH - 0.05, 0);
      leafPivot.add(topRail);

      const botRail = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(leafW, 0.08, 0.04)),
        mats.darkFrameMat
      );
      botRail.position.set(-side * (leafW * 0.5), 0.04, 0);
      leafPivot.add(botRail);

      const outerStile = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.05, dH, 0.04)),
        mats.darkFrameMat
      );
      outerStile.position.set(-side * 0.025, dH * 0.5, 0);
      leafPivot.add(outerStile);

      const innerStile = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.05, dH, 0.04)),
        mats.darkFrameMat
      );
      innerStile.position.set(-side * (leafW - 0.025), dH * 0.5, 0);
      leafPivot.add(innerStile);

      const handle = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 8)),
        mats.acBodyMat
      );
      handle.position.set(-side * (leafW - 0.11), 1.02, 0.045);
      leafPivot.add(handle);
    }
  };

  addDoubleGlassDoor(-2.52, true);
  addDoubleGlassDoor(2.52, false);

  // --- 5. ICONIC TWIN SWEEPING MAROON CONCRETE ARCHES ---
  const archShape = new THREE.Shape();
  const segs = 24;
  const rxOuter = 4.15;
  const ryOuter = 2.95;
  const rxInner = 3.75;
  const ryInner = 2.58;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * (Math.PI * 0.5);
    const x = Math.cos(a) * rxOuter;
    const y = Math.sin(a) * ryOuter;
    if (i === 0) archShape.moveTo(x, y);
    else archShape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = (i / segs) * (Math.PI * 0.5);
    archShape.lineTo(Math.cos(a) * rxInner, Math.sin(a) * ryInner);
  }
  archShape.closePath();

  const archGeo = trackGeo(
    new THREE.ExtrudeGeometry(archShape, {
      depth: 0.38,
      bevelEnabled: false,
      curveSegments: 24,
    })
  );

  for (const side of [-1, 1]) {
    // Sweeping curved arch beam anchored from X = side * 4.95 outward to X = side * 9.1
    const archMesh = setShadow(new THREE.Mesh(archGeo, mats.maroonTrimMat));
    archMesh.position.set(side * 4.95, 0.0, 2.25);
    if (side === -1) {
      archMesh.scale.x = -1;
    }
    exportGroup.add(archMesh);

    // Tall vertical maroon/cream pier column connecting arch shoulder to central pavilion
    const pier = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.74, 3.05, 0.42)), mats.creamStuccoMat)
    );
    pier.position.set(side * 5.32, 1.525, 2.44);
    exportGroup.add(pier);

    const pierCap = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.24, 0.48)), mats.maroonTrimMat)
    );
    pierCap.position.set(side * 5.32, 2.98, 2.44);
    exportGroup.add(pierCap);

    const pierInnerPost = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 3.05, 0.46)), mats.maroonTrimMat)
    );
    pierInnerPost.position.set(side * 4.96, 1.525, 2.44);
    exportGroup.add(pierInnerPost);

    // Footing pad where arch hits lawn
    const footing = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 0.14, 0.52)), mats.porchTileMat)
    );
    footing.position.set(side * 8.9, 0.07, 2.44);
    exportGroup.add(footing);
  }

  // --- 6. LEFT & RIGHT YELLOW WINGS, MULTI-PANE WINDOWS, RAILINGS & BLUE BANNERS ---
  for (const side of [-1, 1]) {
    const wingCenterX = side * 7.85;

    // Lower yellow wall + upper wall around wide 6-pane window
    const lowerWall = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.9, 0.85, 0.2)), mats.yellowWallMat)
    );
    lowerWall.position.set(wingCenterX, 0.425, 0.9);
    exportGroup.add(lowerWall);

    const upperWall = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.9, 0.92, 0.2)), mats.yellowWallMat)
    );
    upperWall.position.set(wingCenterX, 2.98, 0.9);
    exportGroup.add(upperWall);

    for (const wx of [side * 5.45, side * 10.35]) {
      const sidePier = setShadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.72, 0.2)), mats.yellowWallMat)
      );
      sidePier.position.set(wx, 1.7, 0.9);
      exportGroup.add(sidePier);
    }

    // Wide dark-framed 6-pane wing window
    const winW = 3.85;
    const winH = 1.66;
    const winGlass = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(winW, winH)),
      mats.glassMat
    );
    winGlass.position.set(wingCenterX, 1.7, 0.92);
    exportGroup.add(winGlass);

    for (const fy of [-winH * 0.5, 0.05, winH * 0.5]) {
      const bar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(winW + 0.06, 0.06, 0.08)),
        mats.darkFrameMat
      );
      bar.position.set(wingCenterX, 1.7 + fy, 0.93);
      exportGroup.add(bar);
    }
    for (let m = 0; m <= 5; m++) {
      const mx = wingCenterX - winW * 0.5 + (winW * m) / 5;
      const mullion = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.05, winH, 0.08)),
        mats.darkFrameMat
      );
      mullion.position.set(mx, 1.7, 0.93);
      exportGroup.add(mullion);
    }

    // Maroon horizontal garden railing behind wing plants
    const rail = setShadow(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 3.6, 8)), mats.maroonTrimMat)
    );
    rail.rotation.z = Math.PI * 0.5;
    rail.position.set(side * 7.2, 0.85, 1.85);
    exportGroup.add(rail);
    for (const rpx of [side * 5.65, side * 7.2, side * 8.75]) {
      const rPost = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.88, 8)),
        mats.maroonTrimMat
      );
      rPost.position.set(rpx, 0.44, 1.85);
      exportGroup.add(rPost);
    }

    // Blue Institutional Tarpaulin Banner above Wing Roofline
    const bannerFrame = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.76, 1.06, 0.08)), mats.maroonTrimMat)
    );
    bannerFrame.position.set(wingCenterX, 3.38, 0.96);
    exportGroup.add(bannerFrame);

    const bannerFace = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(5.64, 0.96)),
      side < 0 ? mats.bannerLeftMat : mats.bannerRightMat
    );
    bannerFace.position.set(wingCenterX, 3.38, 1.01);
    exportGroup.add(bannerFace);
  }

  // --- 7. SPLIT-TYPE AIRCON OUTDOOR CONDENSER UNITS ---
  const addAcUnit = (x: number, y: number, z: number, rotY = 0) => {
    const ac = new THREE.Group();
    ac.position.set(x, y, z);
    ac.rotation.y = rotY;
    exportGroup.add(ac);

    const box = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.52, 0.28)), mats.acBodyMat)
    );
    ac.add(box);

    const grille = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.72, 0.48)),
      mats.acFanMat
    );
    grille.position.set(0, 0, 0.142);
    ac.add(grille);

    const bracket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.64, 0.04, 0.34)),
      mats.darkFrameMat
    );
    bracket.position.set(0, -0.28, -0.02);
    ac.add(bracket);
  };

  // Left AC unit right above canopy / under "STUDENT SERVICES" stone panel
  addAcUnit(-3.12, 2.88, 2.46, 0);
  // Two stacked AC units on the Right Wing yellow front wall (visible right under the right arch!)
  addAcUnit(5.74, 1.02, 1.14, 0);
  addAcUnit(5.74, 1.62, 1.14, 0);
  // Left wing wall AC unit peeking behind left arch plants
  addAcUnit(-5.68, 1.02, 1.14, 0);

  // --- 8. WHITE ROMAN PEDESTAL URNS + DENSE TROPICAL POTTED PLANTS ---
  const urnPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.18, 0.06),
    new THREE.Vector2(0.12, 0.12),
    new THREE.Vector2(0.065, 0.28),
    new THREE.Vector2(0.085, 0.44),
    new THREE.Vector2(0.24, 0.62),
    new THREE.Vector2(0.26, 0.72),
    new THREE.Vector2(0.21, 0.72),
    new THREE.Vector2(0.19, 0.6),
    new THREE.Vector2(0.0, 0.56),
  ];
  const urnGeo = trackGeo(new THREE.LatheGeometry(urnPts, 16));
  const potGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.13, 0.3, 12));
  const frondGeo = trackGeo(createCrossedFrondGeometry());

  const leafSpots: { x: number; y: number; z: number; scale: number; tint: number }[] = [];

  const addUrnPlant = (x: number, baseY: number, z: number, scale = 1.0) => {
    const urn = setShadow(new THREE.Mesh(urnGeo, mats.urnPorcelainMat));
    urn.position.set(x, baseY, z);
    urn.scale.setScalar(scale);
    exportGroup.add(urn);

    const pot = setShadow(new THREE.Mesh(potGeo, mats.terracottaMat));
    pot.position.set(x, baseY + 0.72 * scale, z);
    pot.scale.setScalar(scale * 0.9);
    exportGroup.add(pot);

    leafSpots.push({ x, y: baseY + 1.02 * scale, z, scale: 0.92 * scale, tint: 0xa3e635 });
    leafSpots.push({ x, y: baseY + 1.15 * scale, z, scale: 0.76 * scale, tint: 0x65a30d });
  };

  // Two prominent porch urns flanking the central glass windows
  addUrnPlant(-1.4, 0.14, 2.2, 0.95);
  addUrnPlant(1.4, 0.14, 2.2, 0.95);
  // Porch small terracotta pots between the urns
  for (const [px, ps] of [
    [-0.55, 0.75],
    [0.0, 1.1],
  ]) {
    const pMesh = setShadow(new THREE.Mesh(potGeo, mats.terracottaMat));
    pMesh.position.set(px, 0.28, 1.92);
    pMesh.scale.setScalar(0.82);
    exportGroup.add(pMesh);
    leafSpots.push({ x: px, y: 0.62, z: 1.92, scale: ps, tint: 0x4d7c0f });
  }

  // Outer Roman Urns flanking the Arches
  addUrnPlant(-4.85, 0.0, 2.85, 1.0);
  addUrnPlant(4.85, 0.0, 2.85, 1.0);
  addUrnPlant(-8.2, 0.0, 2.75, 0.95);
  addUrnPlant(8.2, 0.0, 2.75, 0.95);

  // Dense Tropical Potted Plants clustered inside both Left & Right Arch Garden Beds
  const plantRng = createSeededRng(3088);
  const foliageTints = [0x3b4420, 0x263117, 0x353e1b, 0x454925, 0x4b2f15, 0x1b2412];
  for (const side of [-1, 1]) {
    for (let p = 0; p < 22; p++) {
      const px = side * (5.1 + plantRng() * 4.5);
      const pz = 1.2 + plantRng() * 1.95;
      const potSc = 0.7 + plantRng() * 0.5;
      const pot = setShadow(new THREE.Mesh(potGeo, mats.terracottaMat));
      pot.position.set(px, 0.14 * potSc, pz);
      pot.scale.setScalar(potSc);
      exportGroup.add(pot);

      const shrubH = 0.65 + plantRng() * 0.65;
      leafSpots.push({
        x: px,
        y: 0.25 + shrubH * 0.5,
        z: pz,
        scale: shrubH,
        tint: foliageTints[p % foliageTints.length],
      });
      if (p % 2 === 0) {
        leafSpots.push({
          x: px + (plantRng() - 0.5) * 0.22,
          y: 0.45 + shrubH * 0.65,
          z: pz + (plantRng() - 0.5) * 0.22,
          scale: shrubH * 0.85,
          tint: foliageTints[(p + 2) % foliageTints.length],
        });
      }
    }
  }

  const foliageIM = new THREE.InstancedMesh(frondGeo, mats.tropicalLeafMat, leafSpots.length);
  foliageIM.castShadow = !isSoftwareGl;
  foliageIM.receiveShadow = !isSoftwareGl;
  for (let i = 0; i < leafSpots.length; i++) {
    const lf = leafSpots[i];
    _dummy.position.set(lf.x, lf.y, lf.z);
    _dummy.rotation.set(
      (plantRng() - 0.5) * 0.3,
      plantRng() * Math.PI * 2,
      (plantRng() - 0.5) * 0.3
    );
    _dummy.scale.set(lf.scale * 1.1, lf.scale, lf.scale * 1.1);
    _dummy.updateMatrix();
    foliageIM.setMatrixAt(i, _dummy.matrix);
    _color.setHex(lf.tint);
    foliageIM.setColorAt(i, _color);
  }
  foliageIM.computeBoundingSphere();
  exportGroup.add(foliageIM);

  // --- 9. WALKABLE INTERIOR FURNISHINGS (OSAS LOBBY & SIDE OFFICES) ---
  // Reception Counter in Central Lobby
  const counterBase = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 0.98, 0.65)), mats.woodDeskMat)
  );
  counterBase.position.set(0, 0.14 + 0.49, -1.8);
  exportGroup.add(counterBase);

  const counterTop = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.94, 0.06, 0.78)), mats.creamStuccoMat)
  );
  counterTop.position.set(0, 0.14 + 1.0, -1.8);
  exportGroup.add(counterTop);

  // Desktop Monitors along Student Services Counter
  for (const mx of [-1.5, 0.0, 1.5]) {
    const monitor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.46, 0.32, 0.04)),
      mats.darkFrameMat
    );
    monitor.position.set(mx, 0.14 + 1.24, -1.84);
    exportGroup.add(monitor);
    const stand = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.14, 0.08)),
      mats.darkFrameMat
    );
    stand.position.set(mx, 0.14 + 1.08, -1.84);
    exportGroup.add(stand);
  }

  // Waiting Benches along Lobby Sides
  for (const bx of [-4.32, 4.32]) {
    const bench = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.44, 1.35)), mats.woodDeskMat)
    );
    bench.position.set(bx, 0.14 + 0.22, -2.8);
    exportGroup.add(bench);
  }

  // 4 Side Wing Office Desks & Filing Cabinets
  for (const dx of [-9.3, -6.4, 6.4, 9.3]) {
    const desk = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.76, 0.8)), mats.woodDeskMat)
    );
    desk.position.set(dx, 0.14 + 0.38, -2.9);
    exportGroup.add(desk);

    const monitor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.28, 0.04)),
      mats.darkFrameMat
    );
    monitor.position.set(dx, 0.14 + 0.94, -2.92);
    exportGroup.add(monitor);
  }
  for (const side of [-1, 1]) {
    const fileCab = setShadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 1.45, 0.55)), mats.porchTileMat)
    );
    fileCab.position.set(side * 10.2, 0.14 + 0.725, -3.85);
    exportGroup.add(fileCab);
  }

  // Hanging Interior Fluorescent Light Bars + Removable Roof Cap for Cutaway
  const wingRoof = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(21.8, 0.16, 5.4)), mats.canopySlabMat)
  );
  wingRoof.position.set(0, 3.45, -1.7);
  roofCapGroup.add(wingRoof);

  const centerRoof = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.9, 0.18, 6.65)), mats.canopySlabMat)
  );
  centerRoof.position.set(0, 4.5, -1.0);
  roofCapGroup.add(centerRoof);

  for (const [lx, lz] of [
    [-2.0, -0.5],
    [2.0, -0.5],
    [0.0, -2.9],
    [-9.3, -1.7],
    [-6.4, -1.7],
    [6.4, -1.7],
    [9.3, -1.7],
  ]) {
    const bar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.1, 0.06, 0.16)),
      mats.fluorescentMat
    );
    bar.position.set(lx, 3.3, lz);
    roofCapGroup.add(bar);
  }

  const indoorLights: THREE.PointLight[] = [];
  for (const [lx, lz] of [
    [-7.8, -1.7],
    [0.0, -1.4],
    [7.8, -1.7],
  ]) {
    const pt = new THREE.PointLight(0xbbe6c9, 0.9, 10.5, 1.85);
    pt.position.set(lx, 3.05, lz);
    group.add(pt);
    indoorLights.push(pt);
  }

  // Haunted creeping vines on arch piers + boarded outer wing window planks
  const osasVineGeo = trackGeo(new THREE.BoxGeometry(0.065, 1.4, 0.065));
  for (const [vx, vz] of [
    [-5.32, 2.66],
    [5.32, 2.66],
    [-10.6, 1.0],
    [10.6, 1.0],
  ]) {
    for (let s = 0; s < 2; s++) {
      const v = new THREE.Mesh(osasVineGeo, mats.soilMat);
      v.position.set(vx + (s ? 0.12 : -0.12), 0.75 + s * 1.15, vz);
      v.rotation.z = s ? -0.15 : 0.15;
      exportGroup.add(v);
    }
  }
  const osasPlankGeo = trackGeo(new THREE.BoxGeometry(2.8, 0.13, 0.045));
  for (const [bx, by, rot] of [
    [-7.85, 1.55, 0.16],
    [-7.85, 1.88, -0.14],
    [7.85, 1.55, -0.15],
    [7.85, 1.88, 0.17],
  ]) {
    const p = setShadow(new THREE.Mesh(osasPlankGeo, mats.woodDeskMat), true, false);
    p.position.set(bx, by, 0.96);
    p.rotation.z = rot;
    exportGroup.add(p);
  }

  const skipOsas = new Set<THREE.Object3D>([roofCapGroup, lawn]);
  mergeStaticMeshesByMaterial(roofCapGroup, skipOsas, trackGeo, {
    includeTransparentDepthWriteFalse: true,
  });
  mergeStaticMeshesByMaterial(exportGroup, skipOsas, trackGeo, {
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
        const s = evaluateFlickerChannel(elapsed, i + 1, flicker, isNight);
        indoorLights[i].intensity = !isActiveNear
          ? 0
          : !isNight
            ? 0.85
            : s.isOn
              ? 1.0 * s.factor
              : 0.0;
      }
      const barSample = evaluateFlickerChannel(elapsed, 2, flicker, isNight);
      mats.fluorescentMat.emissiveIntensity = !isNight
        ? 0.6
        : barSample.isOn
          ? 1.5 * barSample.factor
          : 0.03;
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      mats.dispose();
    },
  };
}
