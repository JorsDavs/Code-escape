import * as THREE from 'three';
import { createAnimatorState, updateCharacterPose } from '../character/animator';
import { createInitialDNA } from '../character/dna';
import { buildHorrorCharacter, CharacterRig } from '../character/sculptor';
import { IntroFrameState } from './introTimeline';

export interface StoryIntroSceneRig {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update: (frame: IntroFrameState, elapsedWallSec: number, delta: number) => void;
  dispose: () => void;
}

function createPrng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1b1f26';
  ctx.fillRect(0, 0, 256, 512);

  const rand = createPrng(9104);
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 512;
    const sz = 1 + rand() * 2.2;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.24)';
    ctx.fillRect(x, y, sz, sz * 1.4);
  }
  // Dashed yellow center line & faded white edges
  ctx.fillStyle = '#eab308';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(123, y, 10, 36);
  }
  ctx.fillStyle = 'rgba(226, 232, 240, 0.58)';
  ctx.fillRect(14, 0, 6, 512);
  ctx.fillRect(236, 0, 6, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 28);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function makeConcreteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#363a40';
  ctx.fillRect(0, 0, 256, 256);

  const rand = createPrng(4729);
  // Broad damp smudges
  for (let i = 0; i < 42; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 14 + rand() * 34;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(18,20,24,0.16)' : 'rgba(92,98,108,0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine mineral grain (non-grid)
  for (let i = 0; i < 2600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const w = 1 + rand() * 2;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.055)';
    ctx.fillRect(x, y, w, w);
  }
  // Hairline concrete cracks
  ctx.strokeStyle = 'rgba(12,14,18,0.34)';
  ctx.lineWidth = 1;
  for (let c = 0; c < 6; c++) {
    let cx = rand() * 256;
    let cy = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (rand() - 0.5) * 32;
      cy += (rand() - 0.5) * 32;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

function makeDashClusterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#090b0f';
  ctx.fillRect(0, 0, 512, 160);

  // Left Tachometer ring + Right Speedometer ring
  for (const [cx, label] of [
    [130, 'RPM'],
    [382, 'KM/H'],
  ] as const) {
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, 88, 56, Math.PI * 0.78, Math.PI * 2.22);
    ctx.stroke();

    ctx.fillStyle = '#9ca3af';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, 118);
  }

  // Center digital readout frame
  ctx.strokeStyle = '#374151';
  ctx.lineWidth = 2;
  ctx.strokeRect(204, 34, 104, 92);
  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('11:42 PM', 256, 58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStoryIntroScene(
  maxAnisotropy = 4,
  isSoftwareGl = false
): StoryIntroSceneRig {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05070a');
  scene.fog = new THREE.FogExp2('#05070a', 0.032);

  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.08, 180);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const roadTex = trackTex(makeRoadTexture(maxAnisotropy));
  const concreteTex = trackTex(makeConcreteTexture(maxAnisotropy));
  const dashTex = trackTex(makeDashClusterTexture());

  const mats = {
    asphalt: trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: roadTex, roughness: 0.55, metalness: 0.08 })
    ),
    ground: trackMat(new THREE.MeshStandardMaterial({ color: '#141913', roughness: 0.94 })),
    trunk: trackMat(new THREE.MeshStandardMaterial({ color: '#271e17', roughness: 0.92 })),
    pine: trackMat(new THREE.MeshStandardMaterial({ color: '#122217', roughness: 0.88 })),
    metalDark: trackMat(new THREE.MeshStandardMaterial({ color: '#1c2026', roughness: 0.52, metalness: 0.22 })),
    dashVinyl: trackMat(new THREE.MeshStandardMaterial({ color: '#14161a', roughness: 0.82, metalness: 0.05 })),
    dashDial: trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: dashTex, emissive: '#1e293b', emissiveIntensity: 0.7, roughness: 0.4 })),
    carBody: trackMat(new THREE.MeshStandardMaterial({ color: '#2b323b', roughness: 0.28, metalness: 0.24 })),
    brakeLamp: trackMat(new THREE.MeshStandardMaterial({ color: '#7f1d1d', emissive: '#ef4444', emissiveIntensity: 0.05, roughness: 0.35 })),
    sleeve: trackMat(new THREE.MeshStandardMaterial({ color: '#364b68', roughness: 0.84 })),
    jeans: trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.88 })),
    hair: trackMat(new THREE.MeshStandardMaterial({ color: '#181412', roughness: 0.92 })),
    skin: trackMat(new THREE.MeshStandardMaterial({ color: '#c89b82', roughness: 0.72 })),
    concrete: trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: concreteTex, roughness: 0.88, metalness: 0.04 })
    ),
    wallDark: trackMat(new THREE.MeshStandardMaterial({ color: '#26292e', roughness: 0.88 })),
    wood: trackMat(new THREE.MeshStandardMaterial({ color: '#583b27', roughness: 0.76 })),
    blood: trackMat(new THREE.MeshStandardMaterial({ color: '#59080b', roughness: 0.16, metalness: 0.08 })),
    shadowBlob: trackMat(
      new THREE.MeshBasicMaterial({ color: '#020305', transparent: true, opacity: 0.55, depthWrite: false })
    ),
    bulb: trackMat(new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: '#fef08a', emissiveIntensity: 1.7, roughness: 0.2 })),
    spark: trackMat(new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.0 })),
    insulator: trackMat(new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.35, metalness: 0.1 })),
    cable: trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6, metalness: 0.25 })),
    moonGlass: trackMat(new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#60a5fa', emissiveIntensity: 0.5, roughness: 0.25 })),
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
    castShadow = false
  ) => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = !isSoftwareGl && castShadow;
    m.receiveShadow = !isSoftwareGl;
    parent.add(m);
    return m;
  };

  // Global ambient + moon hemisphere contrast
  const hemi = new THREE.HemisphereLight('#7b93b0', '#121821', 1.05);
  scene.add(hemi);

  // ===========================================================================
  // ACT I: DARK ROAD + CAR INTERIOR + BRAKE FAILURE + FALLEN TREE BARRICADE
  // ===========================================================================
  const act1Group = new THREE.Group();
  scene.add(act1Group);

  const act1MoonDir = new THREE.DirectionalLight('#93c5fd', 0.95);
  act1MoonDir.position.set(16, 28, 12);
  act1Group.add(act1MoonDir);

  addBox(act1Group, 140, 0.2, 230, 0, -0.12, -85, mats.ground);
  const roadStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 0.04, 220)), mats.asphalt);
  roadStrip.position.set(0, 0, -85);
  roadStrip.receiveShadow = !isSoftwareGl;
  act1Group.add(roadStrip);

  // Roadside forest trees (InstancedMesh) flanking the dark road
  const treeCoords: [number, number, number][] = [];
  for (let z = 6; z >= -182; z -= 8.5) {
    treeCoords.push([-6.8 - ((Math.abs(z) * 1.7) % 5), z, 0.85 + ((Math.abs(z) * 0.3) % 0.55)]);
    treeCoords.push([6.8 + ((Math.abs(z) * 2.3) % 5), z - 3.5, 0.9 + ((Math.abs(z) * 0.2) % 0.5)]);
  }
  const trunkInst = new THREE.InstancedMesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 3.2, 6)), mats.trunk, treeCoords.length);
  const crownInst = new THREE.InstancedMesh(trackGeo(new THREE.ConeGeometry(1.7, 5.2, 7)), mats.pine, treeCoords.length);
  const dummy = new THREE.Object3D();
  treeCoords.forEach(([tx, tz, sc], idx) => {
    dummy.position.set(tx, 1.5 * sc, tz);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(tx, 4.3 * sc, tz);
    dummy.updateMatrix();
    crownInst.setMatrixAt(idx, dummy.matrix);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  act1Group.add(trunkInst, crownInst);

  // Guardrail posts & rails along both sides
  for (let z = 0; z >= -150; z -= 6) {
    addBox(act1Group, 0.12, 0.72, 0.12, -4.1, 0.36, z, mats.metalDark);
    addBox(act1Group, 0.12, 0.72, 0.12, 4.1, 0.36, z, mats.metalDark);
  }
  addBox(act1Group, 0.08, 0.16, 155, -4.02, 0.58, -76, mats.metalDark);
  addBox(act1Group, 0.08, 0.16, 155, 4.02, 0.58, -76, mats.metalDark);

  // Standing & Fallen Electricity Poles along the dark road + sagging cables & sparks
  const roadPoleShaftGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.15, 6.8, 7));
  const roadPoleStumpGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.155, 1.1, 7));
  const roadPoleFallenGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.145, 5.8, 7));
  const roadArmGeo = trackGeo(new THREE.BoxGeometry(1.75, 0.1, 0.1));
  const roadInsGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.05, 0.14, 6));
  const roadSparks: THREE.Mesh[] = [];

  for (const px of [-4.75, 4.75]) {
    let prevTop: THREE.Vector3 | null = null;
    for (let pz = -14; pz >= -134; pz -= 20) {
      const standing = new THREE.Group();
      standing.position.set(px, 0, pz);
      standing.rotation.z = px < 0 ? -0.05 : 0.06;
      act1Group.add(standing);

      const sShaft = new THREE.Mesh(roadPoleShaftGeo, mats.trunk);
      sShaft.position.y = 3.4;
      standing.add(sShaft);
      const sArm = new THREE.Mesh(roadArmGeo, mats.trunk);
      sArm.position.set(0, 6.25, 0);
      standing.add(sArm);
      for (const ix of [-0.72, 0, 0.72]) {
        const ins = new THREE.Mesh(roadInsGeo, mats.insulator);
        ins.position.set(ix, 6.36, 0);
        standing.add(ins);
      }
      const curTop = new THREE.Vector3(px, 6.4, pz);
      if (prevTop) {
        const mid = new THREE.Vector3().addVectors(prevTop, curTop).multiplyScalar(0.5);
        mid.y -= 1.05;
        const wireCurve = new THREE.QuadraticBezierCurve3(prevTop, mid, curTop);
        act1Group.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(wireCurve, 8, 0.018, 4, false)), mats.cable));
      }
      prevTop = curTop;
    }
  }

  // 3 dramatic snapped / fallen electricity poles leaning diagonally across the guardrail onto the road shoulder
  const roadLampHoodGeo = trackGeo(new THREE.ConeGeometry(0.22, 0.14, 8, 1, true));
  for (const [fx, fz, yawDir] of [
    [-4.65, -39, 1],
    [4.65, -76, -1],
    [-4.65, -123, 1],
  ] as const) {
    const fGroup = new THREE.Group();
    fGroup.position.set(fx, 0, fz);
    fGroup.rotation.y = yawDir * 0.18;
    act1Group.add(fGroup);

    const stump = new THREE.Mesh(roadPoleStumpGeo, mats.trunk);
    stump.position.y = 0.55;
    stump.rotation.z = -yawDir * 0.14;
    fGroup.add(stump);

    // Toppled upper pole crashed diagonally forward-inward onto guardrail & asphalt edge (clear of lane center)
    const fallenPivot = new THREE.Group();
    fallenPivot.position.set(yawDir * 0.18, 0.55, 0.25);
    fallenPivot.rotation.set(1.26, 0, -yawDir * 0.42);
    fGroup.add(fallenPivot);

    const fShaft = new THREE.Mesh(roadPoleFallenGeo, mats.trunk);
    fShaft.position.y = 2.9;
    fallenPivot.add(fShaft);

    const fArm = new THREE.Mesh(roadArmGeo, mats.trunk);
    fArm.position.set(0, 5.25, 0);
    fArm.rotation.z = 0.22;
    fallenPivot.add(fArm);

    for (const ix of [-0.72, 0, 0.72]) {
      const ins = new THREE.Mesh(roadInsGeo, mats.insulator);
      ins.position.set(ix, 5.36, 0);
      fallenPivot.add(ins);
    }

    const hood = new THREE.Mesh(roadLampHoodGeo, mats.metalDark);
    hood.position.set(0, 4.78, 0.42);
    fallenPivot.add(hood);
    const brokenBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 6)), mats.bulb);
    brokenBulb.position.set(0, 4.72, 0.42);
    fallenPivot.add(brokenBulb);

    // Dangling sparking live cables over the asphalt edge
    const sparkWireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(yawDir * 1.45, 1.4, 3.8),
      new THREE.Vector3(yawDir * 1.55, 0.55, 4.4),
      new THREE.Vector3(yawDir * 1.85, 0.08, 4.95),
    ]);
    fGroup.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(sparkWireCurve, 8, 0.018, 4, false)), mats.cable));

    const rSpark = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 6, 6)), mats.spark);
    rSpark.position.set(yawDir * 1.85, 0.14, 4.95);
    fGroup.add(rSpark);
    roadSparks.push(rSpark);
  }

  // Fallen obstacle tree trunk + hazard barrier dead ahead at z = -128 (impact target!)
  const crashSite = new THREE.Group();
  crashSite.position.set(0, 0, -128);
  act1Group.add(crashSite);
  const fallenLog = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.55, 9.2, 10)), mats.trunk);
  fallenLog.rotation.z = Math.PI * 0.5;
  fallenLog.rotation.y = 0.18;
  fallenLog.position.set(0.2, 0.45, 0);
  crashSite.add(fallenLog);
  addBox(crashSite, 3.6, 0.28, 0.16, 0, 0.95, 1.4, mats.brakeLamp);
  addBox(crashSite, 0.18, 1.1, 0.18, -1.4, 0.55, 1.4, mats.wood);
  addBox(crashSite, 0.18, 1.1, 0.18, 1.4, 0.55, 1.4, mats.wood);

  // Peter's Car Rig (Interior cabin + hood + animated steering wheel + headlights + Peter hands)
  const carGroup = new THREE.Group();
  act1Group.add(carGroup);
  addBox(carGroup, 1.85, 0.14, 1.65, 0, 0.88, -1.45, mats.carBody); // Hood
  addBox(carGroup, 1.85, 0.34, 0.65, 0, 0.88, -0.56, mats.dashVinyl); // Dashboard shelf
  addBox(carGroup, 0.09, 0.82, 0.1, -0.84, 1.36, -0.6, mats.dashVinyl); // Left A-pillar
  addBox(carGroup, 0.09, 0.82, 0.1, 0.84, 1.36, -0.6, mats.dashVinyl); // Right A-pillar
  addBox(carGroup, 1.76, 0.08, 0.45, 0, 1.75, -0.4, mats.dashVinyl); // Windshield roof header

  // Glowing instrument cluster + brake failure warning bar + speedometer needle
  const clusterFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.46, 0.15)), mats.dashDial);
  clusterFace.position.set(-0.34, 1.04, -0.23);
  carGroup.add(clusterFace);

  const brakeWarnLight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.032, 0.02)), mats.brakeLamp);
  brakeWarnLight.position.set(-0.34, 1.06, -0.222);
  carGroup.add(brakeWarnLight);

  const speedNeedlePivot = new THREE.Group();
  speedNeedlePivot.position.set(-0.225, 1.025, -0.22);
  carGroup.add(speedNeedlePivot);
  addBox(speedNeedlePivot, 0.008, 0.045, 0.008, 0, 0.022, 0, mats.brakeLamp);

  // Steering Wheel Pivot + Peter's hands gripping wheel (framed cleanly above bottom HUD)
  const steeringPivot = new THREE.Group();
  steeringPivot.position.set(-0.34, 1.02, -0.06);
  steeringPivot.rotation.x = -0.32;
  carGroup.add(steeringPivot);

  const wheelRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.165, 0.022, 10, 24)), mats.metalDark);
  steeringPivot.add(wheelRim);
  addBox(steeringPivot, 0.3, 0.028, 0.02, 0, -0.01, 0, mats.metalDark);
  addBox(steeringPivot, 0.028, 0.15, 0.02, 0, -0.08, 0, mats.metalDark);
  addBox(steeringPivot, 0.085, 0.065, 0.035, 0, 0, 0.01, mats.dashVinyl);

  // Peter's left & right hands/sleeves on steering wheel
  for (const side of [-1, 1]) {
    addBox(steeringPivot, 0.058, 0.068, 0.058, side * 0.155, 0.03, 0.02, mats.skin);
    addBox(steeringPivot, 0.072, 0.076, 0.24, side * 0.185, 0.01, 0.15, mats.sleeve);
  }

  // Car Twin Headlights + forward beam scatter cutting through fog
  for (const hx of [-0.62, 0.62]) {
    const spot = new THREE.SpotLight('#fff7ed', 155, 110, 0.56, 0.65, 1.0);
    spot.position.set(hx, 0.78, -1.85);
    spot.target.position.set(hx * 0.45, 0.05, -28);
    carGroup.add(spot);
    carGroup.add(spot.target);
  }
  const roadScatterFill = new THREE.PointLight('#fef3c7', 7.5, 42, 1.1);
  roadScatterFill.position.set(0, 1.25, -11);
  carGroup.add(roadScatterFill);

  const cabinFill = new THREE.PointLight('#cbd5e1', 1.45, 3.8, 1.2);
  cabinFill.position.set(-0.2, 1.56, -0.02);
  carGroup.add(cabinFill);

  const dashGlow = new THREE.PointLight('#ef4444', 0.65, 1.9, 1.2);
  dashGlow.position.set(-0.34, 1.06, -0.25);
  carGroup.add(dashGlow);

  // ===========================================================================
  // ACT II: CONCRETE CORRIDOR + BUG CARRYING PETER
  // ===========================================================================
  const corridorGroup = new THREE.Group();
  corridorGroup.visible = false;
  scene.add(corridorGroup);

  addBox(corridorGroup, 5.2, 0.2, 32, 0, -0.1, -12, mats.concrete);
  addBox(corridorGroup, 5.2, 0.2, 32, 0, 3.5, -12, mats.wallDark);
  addBox(corridorGroup, 0.24, 3.6, 32, -2.5, 1.7, -12, mats.wallDark);
  addBox(corridorGroup, 0.24, 3.6, 32, 2.5, 1.7, -12, mats.wallDark);
  // End doorway frame
  addBox(corridorGroup, 1.6, 3.5, 0.25, -1.7, 1.75, -26, mats.wallDark);
  addBox(corridorGroup, 1.6, 3.5, 0.25, 1.7, 1.75, -26, mats.wallDark);
  addBox(corridorGroup, 2.0, 1.1, 0.25, 0, 2.95, -26, mats.wallDark);

  // Blood drag marks along hallway floor + overhead pipes + flickering lamps
  for (let i = 0; i < 6; i++) {
    const bz = -2 - i * 3.8;
    addBox(corridorGroup, 0.42, 0.02, 1.8, (i % 2 === 0 ? 1 : -1) * 0.25, 0.015, bz, mats.blood);
  }
  const corridorLights: THREE.PointLight[] = [];
  for (const lz of [-4, -12, -20]) {
    addBox(corridorGroup, 0.9, 0.06, 0.24, 0, 3.36, lz, mats.bulb);
    const pt = new THREE.PointLight('#d9e3d8', 8.5, 16, 1.25);
    pt.position.set(0, 3.05, lz);
    corridorGroup.add(pt);
    corridorLights.push(pt);
  }

  // Bug Creature Rig + Peter's Unconscious Body Slung Over Bug's Shoulder
  const bugCarryGroup = new THREE.Group();
  corridorGroup.add(bugCarryGroup);

  // Tracking rim/key lights attached to Bug so skull, eyes, and Peter are clearly illuminated
  const bugKeyLight = new THREE.PointLight('#fca5a5', 5.2, 7.5, 1.2);
  bugKeyLight.position.set(0.85, 2.05, -1.75);
  bugCarryGroup.add(bugKeyLight);
  const bugCoolRim = new THREE.PointLight('#93c5fd', 3.0, 7.0, 1.25);
  bugCoolRim.position.set(-1.1, 1.85, -1.45);
  bugCarryGroup.add(bugCoolRim);

  const bugRig: CharacterRig = buildHorrorCharacter(
    createInitialDNA('stalker', 4729),
    maxAnisotropy,
    isSoftwareGl
  );
  bugRig.root.rotation.y = Math.PI; // walking toward -Z doorway
  const bugAnimState = createAnimatorState();
  bugCarryGroup.add(bugRig.root);

  // Peter slung over Bug's shoulder (torso, head, hair, jeans legs, shoes, dangling arm)
  const peterSlung = new THREE.Group();
  peterSlung.position.set(-0.34, 1.62, -0.04);
  peterSlung.rotation.set(0.18, 0.16, 0.36);
  bugCarryGroup.add(peterSlung);
  addBox(peterSlung, 0.38, 0.24, 0.56, 0, 0, 0.02, mats.sleeve); // Jacket torso
  addBox(peterSlung, 0.21, 0.22, 0.22, 0, 0.02, 0.38, mats.skin); // Head hanging toward front
  addBox(peterSlung, 0.22, 0.08, 0.23, 0, 0.12, 0.38, mats.hair); // Dark hair
  addBox(peterSlung, 0.14, 0.54, 0.15, -0.1, -0.26, -0.28, mats.jeans); // Leg L
  addBox(peterSlung, 0.14, 0.54, 0.15, 0.1, -0.28, -0.26, mats.jeans); // Leg R
  addBox(peterSlung, 0.14, 0.08, 0.2, -0.1, -0.54, -0.3, mats.metalDark); // Shoe L
  addBox(peterSlung, 0.14, 0.08, 0.2, 0.1, -0.56, -0.28, mats.metalDark); // Shoe R
  addBox(peterSlung, 0.1, 0.44, 0.1, -0.24, -0.18, 0.08, mats.sleeve); // Dangling arm
  addBox(peterSlung, 0.08, 0.1, 0.08, -0.24, -0.42, 0.08, mats.skin); // Hand

  // ===========================================================================
  // ACT III: ISOLATED LOCKED ROOM + DOOR SLAM + CODE ESCAPE MENU STAGE
  // ===========================================================================
  const roomGroup = new THREE.Group();
  roomGroup.visible = false;
  scene.add(roomGroup);

  addBox(roomGroup, 9.2, 0.2, 8.6, 0, -0.1, 0, mats.concrete);
  addBox(roomGroup, 9.2, 0.2, 8.6, 0, 3.5, 0, mats.wallDark);
  addBox(roomGroup, 0.25, 3.6, 8.6, -4.5, 1.7, 0, mats.wallDark);
  addBox(roomGroup, 0.25, 3.6, 8.6, 4.5, 1.7, 0, mats.wallDark);
  // North wall with barred moonlight window
  addBox(roomGroup, 9.2, 1.25, 0.25, 0, 0.625, -4.2, mats.wallDark);
  addBox(roomGroup, 9.2, 0.95, 0.25, 0, 3.05, -4.2, mats.wallDark);
  addBox(roomGroup, 3.4, 1.4, 0.25, -2.9, 1.95, -4.2, mats.wallDark);
  addBox(roomGroup, 3.4, 1.4, 0.25, 2.9, 1.95, -4.2, mats.wallDark);
  addBox(roomGroup, 2.4, 1.35, 0.06, 0, 1.95, -4.22, mats.moonGlass);
  for (const bx of [-0.7, 0, 0.7]) {
    addBox(roomGroup, 0.06, 1.38, 0.09, bx, 1.95, -4.16, mats.metalDark);
  }
  // South wall around heavy steel doorway (z = +4.2)
  addBox(roomGroup, 3.6, 3.6, 0.25, -2.7, 1.7, 4.2, mats.wallDark);
  addBox(roomGroup, 3.6, 3.6, 0.25, 2.7, 1.7, 4.2, mats.wallDark);
  addBox(roomGroup, 2.0, 1.0, 0.25, 0, 3.0, 4.2, mats.wallDark);

  const roomDoorPivot = new THREE.Group();
  roomDoorPivot.position.set(-0.85, 0, 4.2);
  roomGroup.add(roomDoorPivot);
  addBox(roomDoorPivot, 1.7, 2.48, 0.1, 0.85, 1.24, 0, mats.metalDark, true);
  addBox(roomDoorPivot, 0.08, 0.18, 0.18, 1.52, 1.12, 0, mats.wood);

  const addFloorShadow = (x: number, z: number, rx: number, rz: number) => {
    const s = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1, 20)), mats.shadowBlob);
    s.rotation.x = -Math.PI * 0.5;
    s.scale.set(rx, rz, 1);
    s.position.set(x, 0.008, z);
    roomGroup.add(s);
  };

  // Room Horror Props: Study Table, Grounded Tipped Chair, Blood Puddle, Visible Locker Cabinet
  addBox(roomGroup, 1.6, 0.08, 0.88, 2.5, 0.76, -1.6, mats.wood, true);
  for (const lx of [1.8, 3.2]) {
    for (const lz of [-1.95, -1.25]) {
      addBox(roomGroup, 0.08, 0.74, 0.08, lx, 0.37, lz, mats.wood);
    }
  }
  addFloorShadow(2.5, -1.6, 1.1, 0.75);

  const tippedChair = new THREE.Group();
  tippedChair.position.set(1.5, 0.215, -0.82);
  tippedChair.rotation.set(0.08, 0.48, 1.48);
  roomGroup.add(tippedChair);
  addBox(tippedChair, 0.44, 0.05, 0.44, 0, 0, 0, mats.wood);
  addBox(tippedChair, 0.05, 0.48, 0.44, -0.2, 0.24, 0, mats.wood);
  for (const cx of [-0.18, 0.18]) {
    for (const cz of [-0.18, 0.18]) {
      addBox(tippedChair, 0.05, 0.38, 0.05, cx, -0.2, cz, mats.wood);
    }
  }
  addFloorShadow(1.62, -0.82, 0.55, 0.42);

  // School Locker Cabinet visible against back-right corner beside window
  addBox(roomGroup, 1.05, 2.1, 0.75, 2.35, 1.05, -3.72, mats.metalDark, true);
  addBox(roomGroup, 0.44, 1.88, 0.04, 2.11, 1.05, -3.33, mats.wallDark);
  addBox(roomGroup, 0.44, 1.88, 0.04, 2.59, 1.05, -3.33, mats.wallDark);
  addFloorShadow(2.35, -3.72, 0.85, 0.65);

  const bloodDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.95, 20)), mats.blood);
  bloodDisc.rotation.x = -Math.PI * 0.5;
  bloodDisc.position.set(0.3, 0.015, 0.4);
  roomGroup.add(bloodDisc);

  // Hanging bulb + room lighting
  const lampCord = new THREE.Group();
  lampCord.position.set(0.6, 3.4, -0.2);
  roomGroup.add(lampCord);
  addBox(lampCord, 0.03, 0.85, 0.03, 0, -0.42, 0, mats.metalDark);
  const bulbMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.08, 10, 8)), mats.bulb);
  bulbMesh.position.set(0, -0.88, 0);
  lampCord.add(bulbMesh);
  const roomLampLight = new THREE.PointLight('#fbbf24', 11.0, 18, 1.15);
  roomLampLight.position.set(0, -0.96, 0);
  lampCord.add(roomLampLight);

  const roomFillLight = new THREE.PointLight('#93c5fd', 2.4, 14, 1.3);
  roomFillLight.position.set(-1.2, 2.2, 1.5);
  roomGroup.add(roomFillLight);

  const moonSpot = new THREE.SpotLight('#60a5fa', 24, 20, 0.62, 0.65, 1.15);
  moonSpot.position.set(0, 2.3, -5.6);
  moonSpot.target.position.set(0.4, 0, 1.0);
  roomGroup.add(moonSpot);
  roomGroup.add(moonSpot.target);

  // Scratch vectors (zero GC inside frame loop)
  const _look = new THREE.Vector3();

  return {
    scene,
    camera,
    update: (frame: IntroFrameState, elapsedWallSec: number, delta: number) => {
      const t = frame.elapsedSec;

      if (frame.actIndex === 0) {
        act1Group.visible = true;
        corridorGroup.visible = false;
        roomGroup.visible = false;
        scene.fog = new THREE.FogExp2('#05070a', 0.03);

        // Drive car forward smoothly from z = 0 toward fallen barricade at z = -128
        const distTraveled =
          t < 3.2
            ? t * 17.5
            : 3.2 * 17.5 + (t - 3.2) * 26.8;
        const carZ = -Math.min(125.6, distTraveled);
        const swerveX =
          t >= 3.2 && t < 5.85
            ? Math.sin((t - 3.2) * 4.5) * Math.min(1.45, (t - 3.2) * 0.65)
            : 0;
        carGroup.position.set(swerveX, 0, carZ);
        carGroup.rotation.z = -frame.steeringSwerve * 0.09;
        carGroup.rotation.y = -frame.steeringSwerve * 0.14;

        steeringPivot.rotation.z = -frame.steeringSwerve * 1.45;
        speedNeedlePivot.rotation.z = -((frame.speedKmh / 100) * 2.2 - 1.1);
        mats.brakeLamp.emissiveIntensity = frame.brakeWarning
          ? Math.sin(elapsedWallSec * 18) > 0
            ? 2.8
            : 0.35
          : 0.04;

        const jx = Math.sin(elapsedWallSec * 41) * frame.cameraShake;
        const jy = Math.cos(elapsedWallSec * 53) * frame.cameraShake * 0.7;
        camera.position.set(swerveX - 0.34 + jx, 1.28 + jy, carZ + 0.38);
        _look.set(swerveX * 0.9 - 0.14, 0.94 + jy * 0.5, carZ - 14);
        camera.lookAt(_look);
        camera.rotation.z += Math.sin(elapsedWallSec * 29) * frame.cameraShake * 0.35;

        const sparkPulse = Math.sin(elapsedWallSec * 23) * Math.cos(elapsedWallSec * 39);
        mats.spark.opacity = sparkPulse > 0.55 ? 0.95 : 0.0;
        for (let s = 0; s < roadSparks.length; s++) {
          roadSparks[s].visible = (s + Math.floor(elapsedWallSec * 8)) % 2 === 0 && mats.spark.opacity > 0.1;
        }
      } else if (frame.actIndex === 1) {
        act1Group.visible = false;
        corridorGroup.visible = true;
        roomGroup.visible = false;
        scene.fog = new THREE.FogExp2('#07090d', 0.048);

        if (bugCarryGroup.parent !== corridorGroup) {
          corridorGroup.add(bugCarryGroup);
        }
        bugCarryGroup.visible = true;
        peterSlung.visible = true;

        // Move Bug carrying Peter down the corridor toward doorway at z = -26
        const walkProgress = Math.min(1, (t - 6.4) / 6.2);
        const bugZ = -1.5 - walkProgress * 22.0;
        const stepBob = Math.abs(Math.sin(t * 4.5)) * 0.08;
        bugCarryGroup.position.set(Math.sin(t * 2.2) * 0.08, stepBob, bugZ);
        updateCharacterPose(bugRig, t > 9.4 && t < 11.1 ? 'twitch' : 'stalk', t, delta, bugAnimState);

        // Flicker corridor lights
        corridorLights.forEach((pt, idx) => {
          const flk = Math.sin(elapsedWallSec * (17 + idx * 7)) < -0.62 ? 1.2 : 8.5;
          pt.intensity = flk;
        });

        // Disoriented front-3/4 tracking shot looking back at Bug striding down the corridor carrying Peter
        const jx = Math.sin(elapsedWallSec * 19) * frame.cameraShake * 0.4;
        camera.position.set(bugCarryGroup.position.x + 0.95 + jx, 1.34 + stepBob * 0.45, bugZ - 2.15);
        _look.set(bugCarryGroup.position.x - 0.05, 1.34, bugZ + 0.05);
        camera.lookAt(_look);
        camera.rotation.z += 0.14 + Math.sin(t * 2.25) * 0.04;
      } else {
        act1Group.visible = false;
        corridorGroup.visible = false;
        roomGroup.visible = true;
        scene.fog = new THREE.FogExp2('#06080c', 0.052);

        // Reparent Bug briefly into doorway silhouette before stepping away
        if (bugCarryGroup.parent !== roomGroup) {
          roomGroup.add(bugCarryGroup);
        }
        peterSlung.visible = false;
        bugCarryGroup.visible = t < 15.8;
        const retreat = Math.max(0, (t - 13.6) * 0.85);
        bugCarryGroup.position.set(0.15, 0, 4.9 + retreat);
        bugRig.root.rotation.y = Math.PI; // looking inward through closing door
        updateCharacterPose(bugRig, 'twitch', t, delta, bugAnimState);

        // Heavy steel door slams from slightly ajar (-1.1 rad) -> closed (0 rad)
        roomDoorPivot.rotation.y = -1.05 * (1 - frame.doorShutProgress);

        // Sway overhead bulb slightly + flicker light
        lampCord.rotation.z = Math.sin(elapsedWallSec * 1.45) * 0.045;
        const bulbFlicker = Math.sin(elapsedWallSec * 29) * Math.cos(elapsedWallSec * 13) < -0.58 ? 2.8 : 11.0;
        roomLampLight.intensity = bulbFlicker;

        // Wake up off floor -> look toward closed doorway & desk -> settle into calm Menu idle shot
        const standT = Math.min(1, Math.max(0, (t - 12.8) / 3.8));
        const ease = standT * standT * (3 - 2 * standT);
        const idleBreath = frame.phase === 'menu' ? Math.sin(elapsedWallSec * 0.6) * 0.14 : 0;

        camera.position.set(
          -1.4 + ease * 0.45 + idleBreath * 0.4,
          0.35 + ease * 1.15,
          0.8 + ease * 1.45
        );
        _look.set(
          0.35 + idleBreath * 0.25,
          0.55 + ease * 0.72,
          2.2 - ease * 3.8
        );
        camera.lookAt(_look);
        camera.rotation.z += (1 - ease) * 0.42;
      }
    },
    dispose: () => {
      bugRig.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
