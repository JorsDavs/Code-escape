import * as THREE from 'three';
import { createEnvironmentTextures, createRoomTextures } from './textures';

export type RoomCameraId = 'overview' | 'bed' | 'desk' | 'cabinet';

export interface HorrorRoomRig {
  group: THREE.Group;
  triangleCount: number;
  update: (elapsed: number, flicker: boolean) => void;
  dispose: () => void;
}

export function buildHorrorRoom(maxAnisotropy: number, isSoftwareGl: boolean): HorrorRoomRig {
  const textures = createRoomTextures(maxAnisotropy);
  const envTextures = createEnvironmentTextures(maxAnisotropy);
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const setShadow = (mesh: THREE.Mesh, cast = true) => {
    mesh.castShadow = !isSoftwareGl && cast;
    mesh.receiveShadow = !isSoftwareGl;
    return mesh;
  };

  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.wallAlbedo,
      bumpMap: textures.wallBump,
      bumpScale: 0.025,
      roughness: 0.92,
      metalness: 0.04,
      side: THREE.FrontSide,
    })
  );

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: envTextures.floorAlbedo,
      roughnessMap: envTextures.floorRoughness,
      roughness: 0.88,
      metalness: 0.06,
      envMapIntensity: 0.55,
    })
  );

  const ceilingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1c1e,
      map: textures.wallAlbedo,
      roughness: 0.95,
      metalness: 0.05,
      side: THREE.FrontSide,
    })
  );

  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.woodAlbedo,
      roughness: 0.84,
      metalness: 0.05,
    })
  );

  const rustedIronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a1f1c,
      roughness: 0.68,
      metalness: 0.65,
      envMapIntensity: 0.45,
    })
  );

  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x181b1f,
      roughness: 0.56,
      metalness: 0.72,
      envMapIntensity: 0.4,
    })
  );

  const mattressMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.fabricAlbedo,
      roughness: 0.94,
      metalness: 0.0,
    })
  );

  const blanketMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x241717,
      roughness: 0.95,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );

  const crtBeigeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b4840,
      roughness: 0.72,
      metalness: 0.08,
    })
  );

  const crtScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.crtAlbedo,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: textures.crtAlbedo,
      emissiveIntensity: 0.95,
      roughness: 0.18,
      metalness: 0.1,
    })
  );

  const pitchVoidMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x020203,
    })
  );

  const bulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0cc,
      emissive: new THREE.Color(0xffb86c),
      emissiveIntensity: 1.6,
      roughness: 0.2,
    })
  );

  const cableMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111316,
      roughness: 0.62,
      metalness: 0.05,
    })
  );

  const group = new THREE.Group();
  group.name = 'HauntedBedroom';

  // --- ARCHITECTURE (6.4m wide x 8.6m deep x 3.2m tall, FrontSide inward walls) ---
  const W = 6.4;
  const D = 8.6;
  const H = 3.2;
  const zBack = -3.8;
  const zFront = zBack + D; // +4.8
  const zMid = (zBack + zFront) * 0.5;

  // Damp bloodstained concrete room floor
  const floor = setShadow(new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(W, D)), floorMat), false);
  floor.rotation.x = -Math.PI * 0.5;
  floor.position.set(0, 0, zMid);
  group.add(floor);

  // Back wall
  const backWall = setShadow(new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(W, H)), wallMat), false);
  backWall.position.set(0, H * 0.5, zBack);
  group.add(backWall);

  // Front wall (behind camera, FrontSide faces -Z inward so camera outside never clips)
  const frontWall = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(W, H)), wallMat);
  frontWall.position.set(0, H * 0.5, zFront);
  frontWall.rotation.y = Math.PI;
  group.add(frontWall);

  // Left wall
  const leftWall = setShadow(new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(D, H)), wallMat), false);
  leftWall.position.set(-W * 0.5, H * 0.5, zMid);
  leftWall.rotation.y = Math.PI * 0.5;
  group.add(leftWall);

  // Right wall
  const rightWall = setShadow(new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(D, H)), wallMat), false);
  rightWall.position.set(W * 0.5, H * 0.5, zMid);
  rightWall.rotation.y = -Math.PI * 0.5;
  group.add(rightWall);

  // Ceiling
  const ceiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(W, D)), ceilingMat);
  ceiling.position.set(0, H, zMid);
  ceiling.rotation.x = Math.PI * 0.5;
  group.add(ceiling);

  // Baseboards along walls
  const baseboardBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(W, 0.14, 0.04)), woodMat);
  baseboardBack.position.set(0, 0.07, zBack + 0.02);
  group.add(baseboardBack);

  for (const side of [-1, 1]) {
    const bb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.14, D)), woodMat);
    bb.position.set(side * (W * 0.5 - 0.02), 0.07, zMid);
    group.add(bb);
  }

  // Exposed rusted ceiling pipes
  for (const px of [-1.8, 1.9]) {
    const pipe = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.035, 0.035, D, 10)),
      rustedIronMat
    );
    pipe.rotation.x = Math.PI * 0.5;
    pipe.position.set(px, H - 0.12, zMid);
    group.add(pipe);
  }

  // --- DANGLING CEILING BULB ABOVE BUG ---
  const lampPivot = new THREE.Group();
  lampPivot.position.set(0.08, H, 0.15);
  group.add(lampPivot);

  const cord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.56, 6)), cableMat);
  cord.position.set(0, -0.28, 0);
  lampPivot.add(cord);

  const shade = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.14, 0.11, 14, 1, true)),
    rustedIronMat
  );
  shade.position.set(0, -0.58, 0);
  lampPivot.add(shade);

  const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 10, 8)), bulbMat);
  bulb.position.set(0, -0.62, 0);
  lampPivot.add(bulb);

  // --- HALF-OPEN DOORWAY (BACK-CENTER-RIGHT) ---
  const doorGroup = new THREE.Group();
  doorGroup.position.set(0.55, 0, zBack + 0.02);
  group.add(doorGroup);

  const doorVoid = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.92, 2.15)), pitchVoidMat);
  doorVoid.position.set(0, 1.075, 0.005);
  doorGroup.add(doorVoid);

  // Door frame posts & lintel
  const frameL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 2.22, 0.08)), woodMat);
  frameL.position.set(-0.48, 1.11, 0.03);
  doorGroup.add(frameL);
  const frameR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 2.22, 0.08)), woodMat);
  frameR.position.set(0.48, 1.11, 0.03);
  doorGroup.add(frameR);
  const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.04, 0.08, 0.08)), woodMat);
  lintel.position.set(0, 2.2, 0.03);
  doorGroup.add(lintel);

  // Door panel cracked ajar inward toward camera
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.44, 0, 0.03);
  doorPivot.rotation.y = 0.28;
  doorGroup.add(doorPivot);
  const doorSlab = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 2.14, 0.05)), woodMat));
  doorSlab.position.set(0.44, 1.07, 0);
  doorPivot.add(doorSlab);
  const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.03, 8, 8)), rustedIronMat);
  knob.position.set(0.79, 0.98, 0.045);
  doorPivot.add(knob);

  // --- BOARDED-UP WINDOW (LEFT WALL) ---
  const winGroup = new THREE.Group();
  winGroup.position.set(-W * 0.5 + 0.02, 1.55, -0.35);
  winGroup.rotation.y = Math.PI * 0.5;
  group.add(winGroup);

  const winPaneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b1520,
      emissive: new THREE.Color(0x1b344d),
      emissiveIntensity: 0.55,
      roughness: 0.3,
    })
  );
  const winGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.25, 1.35)), winPaneMat);
  winGroup.add(winGlass);

  // Wooden planks nailed unevenly across window
  const plankSpecs = [
    { y: 0.36, rz: -0.07 },
    { y: 0.02, rz: 0.05 },
    { y: -0.32, rz: -0.11 },
    { y: -0.52, rz: 0.04 },
  ];
  for (const p of plankSpecs) {
    const plank = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.14, 0.035)), woodMat));
    plank.position.set(0, p.y, 0.03);
    plank.rotation.z = p.rz;
    winGroup.add(plank);
  }

  // --- 1. HORROR IRON BED (LEFT SIDE) ---
  const bedGroup = new THREE.Group();
  bedGroup.position.set(-2.05, 0, -1.45);
  bedGroup.rotation.y = 0.08;
  group.add(bedGroup);

  const bedW = 1.15;
  const bedL = 2.05;
  // 4 iron bedposts & frame rails
  for (const bx of [-bedW * 0.5, bedW * 0.5]) {
    for (const bz of [-bedL * 0.5, bedL * 0.5]) {
      const h = bz < 0 ? 1.05 : 0.72;
      const post = setShadow(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, h, 8)), rustedIronMat));
      post.position.set(bx, h * 0.5, bz);
      bedGroup.add(post);
    }
  }
  // Headboard & footboard bars
  const headRail = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bedW, 0.04, 0.04)), rustedIronMat));
  headRail.position.set(0, 1.0, -bedL * 0.5);
  bedGroup.add(headRail);
  const footRail = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bedW, 0.04, 0.04)), rustedIronMat));
  footRail.position.set(0, 0.68, bedL * 0.5);
  bedGroup.add(footRail);

  for (let b = -3; b <= 3; b++) {
    const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.55, 6)), rustedIronMat);
    bar.position.set(b * 0.15, 0.72, -bedL * 0.5);
    bar.rotation.z = b === 1 ? 0.06 : 0; // bent bar
    bedGroup.add(bar);
  }

  // Bed platform & stained mattress
  const bedBase = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bedW, 0.07, bedL)), rustedIronMat));
  bedBase.position.set(0, 0.4, 0);
  bedGroup.add(bedBase);

  const mattress = setShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bedW - 0.06, 0.18, bedL - 0.06)), mattressMat)
  );
  mattress.position.set(0, 0.52, 0);
  bedGroup.add(mattress);

  // Stained crooked pillow
  const pillow = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.1, 0.34)), mattressMat));
  pillow.position.set(-0.08, 0.64, -0.72);
  pillow.rotation.set(0.14, 0.22, -0.05);
  bedGroup.add(pillow);

  // Crumpled dark blanket hanging off right side of bed
  const blanket = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bedW - 0.02, 0.05, 1.15)), blanketMat));
  blanket.position.set(0.08, 0.62, 0.25);
  blanket.rotation.set(0, -0.08, -0.14);
  bedGroup.add(blanket);

  const blanketDrop = setShadow(new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.9, 0.52)), blanketMat));
  blanketDrop.position.set(bedW * 0.5 + 0.05, 0.34, 0.25);
  blanketDrop.rotation.set(0, Math.PI * 0.5, 0.15);
  bedGroup.add(blanketDrop);

  // --- 2. DESK & GLITCHED CRT COMPUTER SETUP (RIGHT SIDE) ---
  const deskGroup = new THREE.Group();
  deskGroup.position.set(2.05, 0, -1.1);
  deskGroup.rotation.y = -0.35;
  group.add(deskGroup);

  const deskW = 1.45;
  const deskD = 0.72;
  const deskH = 0.76;

  // Desktop slab
  const deskTop = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(deskW, 0.05, deskD)), woodMat));
  deskTop.position.set(0, deskH, 0);
  deskGroup.add(deskTop);

  // Desk left metal legs & right drawer pedestal
  for (const lz of [-deskD * 0.42, deskD * 0.42]) {
    const leg = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, deskH, 0.05)), darkMetalMat));
    leg.position.set(-deskW * 0.44, deskH * 0.5, lz);
    deskGroup.add(leg);
  }
  const pedestal = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, deskH - 0.04, deskD - 0.06)), woodMat));
  pedestal.position.set(deskW * 0.31, (deskH - 0.04) * 0.5, 0);
  deskGroup.add(pedestal);

  // Half-pulled crooked desk drawer
  const openDrawer = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.16, 0.42)), woodMat));
  openDrawer.position.set(deskW * 0.31, 0.56, 0.26);
  openDrawer.rotation.y = 0.08;
  deskGroup.add(openDrawer);

  // Vintage CRT Monitor showing "KERNEL PANIC / BUG_FOUND"
  const crtGroup = new THREE.Group();
  crtGroup.position.set(-0.18, deskH + 0.025, -0.06);
  crtGroup.rotation.y = 0.18;
  deskGroup.add(crtGroup);

  const crtBody = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.38, 0.34)), crtBeigeMat));
  crtBody.position.set(0, 0.2, -0.02);
  crtGroup.add(crtBody);
  const crtBack = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.28, 0.2)), crtBeigeMat));
  crtBack.position.set(0, 0.19, -0.22);
  crtGroup.add(crtBack);

  const crtScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.38, 0.3)), crtScreenMat);
  crtScreen.position.set(0, 0.2, 0.152);
  crtGroup.add(crtScreen);

  const crtGlow = new THREE.PointLight(0x2dd4bf, 0.65, 2.4, 2);
  crtGlow.position.set(0, 0.22, 0.38);
  crtGroup.add(crtGlow);

  // Crooked keyboard
  const keyboard = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.024, 0.15)), darkMetalMat));
  keyboard.position.set(-0.15, deskH + 0.036, 0.2);
  keyboard.rotation.y = -0.14;
  deskGroup.add(keyboard);

  // Open PC Tower Case on right edge of desk with torn-off side & cables
  const pcTower = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.44, 0.44)), darkMetalMat));
  pcTower.position.set(0.45, deskH + 0.245, -0.04);
  deskGroup.add(pcTower);

  // Knocked-over wooden chair beside desk
  const chairGroup = new THREE.Group();
  chairGroup.position.set(-0.22, 0.24, 0.72);
  chairGroup.rotation.set(Math.PI * 0.46, 0.45, 0.22);
  deskGroup.add(chairGroup);
  const seat = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.04, 0.42)), woodMat));
  chairGroup.add(seat);
  const backRest = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.46, 0.04)), woodMat));
  backRest.position.set(0, 0.24, -0.19);
  chairGroup.add(backRest);
  for (const cx of [-0.18, 0.18]) {
    for (const cz of [-0.18, 0.18]) {
      const cLeg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.035, 0.44, 0.035)), woodMat);
      cLeg.position.set(cx, -0.22, cz);
      chairGroup.add(cLeg);
    }
  }

  // --- 3. TALL WOODEN WARDROBE / CABINET (BACK-LEFT) + METAL FILING CABINET (BACK-RIGHT) ---
  const wardrobe = new THREE.Group();
  wardrobe.position.set(-2.22, 0, -3.15);
  wardrobe.rotation.y = 0.16;
  group.add(wardrobe);

  const cabW = 1.15;
  const cabH = 2.08;
  const cabD = 0.58;
  // Cabinet outer shell (back + sides + top + bottom so interior looks hollow & pitch black!)
  const cabBack = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cabW, cabH, 0.04)), woodMat));
  cabBack.position.set(0, cabH * 0.5, -cabD * 0.5 + 0.02);
  wardrobe.add(cabBack);
  const cabVoid = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(cabW - 0.08, cabH - 0.1)), pitchVoidMat);
  cabVoid.position.set(0, cabH * 0.5, -cabD * 0.5 + 0.05);
  wardrobe.add(cabVoid);

  for (const side of [-1, 1]) {
    const cabSide = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, cabH, cabD)), woodMat));
    cabSide.position.set(side * (cabW * 0.5 - 0.02), cabH * 0.5, 0);
    wardrobe.add(cabSide);
  }
  const cabTop = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cabW + 0.06, 0.06, cabD + 0.04)), woodMat));
  cabTop.position.set(0, cabH - 0.03, 0);
  wardrobe.add(cabTop);

  // Left door closed, right door cracked wide ajar revealing black interior
  const doorL = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cabW * 0.48, cabH - 0.1, 0.035)), woodMat));
  doorL.position.set(-cabW * 0.24, cabH * 0.5, cabD * 0.5);
  wardrobe.add(doorL);

  const doorRPivot = new THREE.Group();
  doorRPivot.position.set(cabW * 0.48, cabH * 0.5, cabD * 0.5);
  doorRPivot.rotation.y = -0.58;
  wardrobe.add(doorRPivot);
  const doorR = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cabW * 0.48, cabH - 0.1, 0.035)), woodMat));
  doorR.position.set(-cabW * 0.24, 0, 0);
  doorRPivot.add(doorR);
  const cabHandle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.14, 0.03)), rustedIronMat);
  cabHandle.position.set(-cabW * 0.42, 0.04, 0.03);
  doorRPivot.add(cabHandle);

  // Tall rusted metal filing cabinet on back-right corner
  const fileCab = new THREE.Group();
  fileCab.position.set(2.28, 0, -3.22);
  fileCab.rotation.y = -0.22;
  group.add(fileCab);

  const fBody = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 1.48, 0.62)), darkMetalMat));
  fBody.position.set(0, 0.74, 0);
  fileCab.add(fBody);
  for (let d = 0; d < 4; d++) {
    const pullOut = d === 1 ? 0.22 : 0.02;
    const drawer = setShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.29, 0.04)), rustedIronMat));
    drawer.position.set(0, 0.22 + d * 0.34, 0.31 + pullOut);
    drawer.rotation.z = d === 1 ? -0.04 : 0;
    fileCab.add(drawer);
  }

  // Loose floor cables snaking between desk PC tower & room center
  const floorCablePoints = [
    [new THREE.Vector3(1.85, 0.02, -0.7), new THREE.Vector3(1.1, 0.015, -0.3), new THREE.Vector3(0.45, 0.012, -0.05)],
    [new THREE.Vector3(2.1, 0.02, -0.75), new THREE.Vector3(1.4, 0.014, 0.35), new THREE.Vector3(0.3, 0.012, 0.62)],
  ];
  for (const pts of floorCablePoints) {
    const cCurve = new THREE.CatmullRomCurve3(pts);
    const cMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(cCurve, 12, 0.01, 5, false)), cableMat);
    group.add(cMesh);
  }

  const update = (elapsed: number, flicker: boolean) => {
    // Eerie ceiling lamp swing
    lampPivot.rotation.z = Math.sin(elapsed * 1.15) * 0.06;
    lampPivot.rotation.x = Math.cos(elapsed * 0.85) * 0.03;

    // Subtle CRT glitch pulse + bulb flicker response
    const crtPulse = 0.8 + Math.sin(elapsed * 17.0) * 0.14 + Math.cos(elapsed * 5.2) * 0.12;
    crtScreenMat.emissiveIntensity = crtPulse;
    crtGlow.intensity = 0.45 + crtPulse * 0.35;

    if (flicker) {
      const wave = Math.sin(elapsed * 23.0) * 0.4 + Math.cos(elapsed * 41.0) * 0.4;
      bulbMat.emissiveIntensity = wave < -0.35 ? 0.18 : 1.7;
    } else {
      bulbMat.emissiveIntensity = 1.5;
    }
  };

  let triangleCount = 0;
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const geo = (obj as THREE.Mesh).geometry;
      if (geo.index) {
        triangleCount += Math.floor(geo.index.count / 3);
      } else if (geo.attributes.position) {
        triangleCount += Math.floor(geo.attributes.position.count / 3);
      }
    }
  });

  return {
    group,
    triangleCount,
    update,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      textures.dispose();
      envTextures.dispose();
    },
  };
}
