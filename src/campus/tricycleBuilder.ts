import * as THREE from 'three';
import { createSeededRng } from '../character/dna';
import { isOnCampusRoadSurface, TricyclePlacement } from './campusLayout';

export interface CampusTricyclesRig {
  group: THREE.Group;
  triangleCount: number;
  update: (elapsed: number, isNightLighting: boolean, flicker: boolean) => void;
  dispose: () => void;
}

function createBodyTexture(
  baseHex: string,
  maxAnisotropy: number,
  seed: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rng = createSeededRng(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Damp mold mottling & grime blotches
  for (let i = 0; i < 650; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const r = 2 + rng() * 8;
    ctx.fillStyle =
      rng() < 0.52
        ? 'rgba(14, 16, 12, 0.24)'
        : rng() < 0.82
          ? 'rgba(72, 42, 22, 0.22)'
          : 'rgba(215, 220, 200, 0.08)';
    ctx.fillRect(x, y, r, r * (0.7 + rng()));
  }

  // Vertical rain & rust streaks
  for (let s = 0; s < 24; s++) {
    const sx = rng() * 256;
    const sy = rng() * 110;
    const sh = 50 + rng() * 140;
    const g = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    g.addColorStop(0, 'rgba(58, 28, 14, 0.45)');
    g.addColorStop(0.5, 'rgba(18, 20, 14, 0.28)');
    g.addColorStop(1, 'rgba(18, 20, 14, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx, sy, 2 + rng() * 5, sh);
  }

  // Peeling paint scratches
  ctx.strokeStyle = 'rgba(42, 28, 20, 0.55)';
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 12; k++) {
    const x0 = rng() * 256;
    const y0 = rng() * 256;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + (rng() - 0.5) * 34, y0 + (rng() - 0.5) * 18);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createFrontNoseTexture(
  baseHex: string,
  todaNumber: string,
  maxAnisotropy: number,
  seed: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rng = createSeededRng(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Grime & mud splashes on lower skirt
  const mudGrad = ctx.createLinearGradient(0, 150, 0, 256);
  mudGrad.addColorStop(0, 'rgba(20, 18, 12, 0)');
  mudGrad.addColorStop(1, 'rgba(22, 18, 12, 0.65)');
  ctx.fillStyle = mudGrad;
  ctx.fillRect(0, 150, 256, 106);

  for (let i = 0; i < 420; i++) {
    ctx.fillStyle =
      rng() < 0.6 ? 'rgba(15, 16, 12, 0.25)' : 'rgba(78, 40, 18, 0.22)';
    ctx.fillRect(rng() * 256, rng() * 256, 2 + rng() * 6, 2 + rng() * 7);
  }

  // Distressed white TODA stencil lettering (DEBESMSCAT TODA + body # + MASBATE)
  ctx.save();
  ctx.fillStyle = 'rgba(232, 228, 214, 0.86)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillText('DEBESMSCAT', 128, 46);
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('TODA', 128, 72);

  ctx.font = '900 76px Impact, system-ui, sans-serif';
  ctx.fillText(todaNumber, 128, 144);

  ctx.fillStyle = 'rgba(224, 220, 206, 0.78)';
  ctx.font = 'italic 700 24px Georgia, serif';
  ctx.fillText('Masbate', 128, 204);
  ctx.restore();

  // Grime streaks over the stencil so it looks old & abandoned
  for (let s = 0; s < 14; s++) {
    const sx = rng() * 256;
    ctx.fillStyle = 'rgba(16, 16, 12, 0.28)';
    ctx.fillRect(sx, rng() * 140, 2 + rng() * 4, 40 + rng() * 110);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createCrackedWindshieldTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  const rng = createSeededRng(409);

  ctx.fillStyle = '#1b2c2a';
  ctx.fillRect(0, 0, 256, 192);

  // Dusty film around corners
  const edge = ctx.createRadialGradient(128, 96, 36, 128, 96, 150);
  edge.addColorStop(0, 'rgba(38, 60, 56, 0.35)');
  edge.addColorStop(1, 'rgba(14, 18, 16, 0.85)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, 256, 192);

  // Jagged spiderweb cracks
  const cx = 165;
  const cy = 62;
  ctx.strokeStyle = 'rgba(205, 224, 222, 0.72)';
  ctx.lineWidth = 1.6;
  for (let ray = 0; ray < 9; ray++) {
    const ang = (ray / 9) * Math.PI * 2 + rng() * 0.3;
    let px = cx;
    let py = cy;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let seg = 0; seg < 4; seg++) {
      const step = 18 + rng() * 22;
      px += Math.cos(ang + (rng() - 0.5) * 0.4) * step;
      py += Math.sin(ang + (rng() - 0.5) * 0.4) * step;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function computeLowestCornerY(rx: number, rz: number): number {
  const euler = new THREE.Euler(rx, 0, rz, 'XYZ');
  const vec = new THREE.Vector3();
  let minY = Infinity;
  for (const x of [-0.88, 0.66]) {
    for (const y of [0.0, 1.64]) {
      for (const z of [-0.94, 1.06]) {
        vec.set(x, y, z).applyEuler(euler);
        if (vec.y < minY) minY = vec.y;
      }
    }
  }
  return minY;
}

export function buildCampusTricycles(
  placements: readonly TricyclePlacement[],
  maxAnisotropy: number,
  isSoftwareGl: boolean
): CampusTricyclesRig {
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
  const setShadow = <T extends THREE.Object3D>(obj: T): T => {
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = !isSoftwareGl;
        child.receiveShadow = !isSoftwareGl;
      }
    });
    return obj;
  };

  const windshieldTex = createCrackedWindshieldTexture(maxAnisotropy);
  textures.push(windshieldTex);

  // Shared materials across tricycles
  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.92, metalness: 0.05 })
  );
  const rimChromeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7b8087, roughness: 0.42, metalness: 0.72 })
  );
  const frameSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.65, metalness: 0.48 })
  );
  const rustSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4b2f21, roughness: 0.86, metalness: 0.34 })
  );
  const engineMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x454950, roughness: 0.58, metalness: 0.56 })
  );
  const tankMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5c191d, roughness: 0.52, metalness: 0.25 })
  );
  const seatMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1c1f29, roughness: 0.88, metalness: 0.04 })
  );
  const trimWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb9b8ae, roughness: 0.75, metalness: 0.08 })
  );
  const canopyTopMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x22232c, roughness: 0.9, metalness: 0.04 })
  );
  const canopyVisorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x591b1d,
      roughness: 0.55,
      transparent: true,
      opacity: 0.82,
    })
  );
  const windshieldMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: windshieldTex,
      roughness: 0.32,
      metalness: 0.12,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    })
  );
  const darkHeadlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      emissive: 0x1f242c,
      emissiveIntensity: 0.2,
      roughness: 0.45,
      metalness: 0.2,
    })
  );
  const flickerHeadlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe4b8,
      emissive: 0xffaa44,
      emissiveIntensity: 2.6,
      roughness: 0.25,
    })
  );
  const turnSignalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb45309,
      emissive: 0x78350f,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    })
  );

  // Cache weathered body materials per cabColor to minimize texture allocations
  const bodyMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const getBodyMat = (cabColor: string, seed: number): THREE.MeshStandardMaterial => {
    const existing = bodyMatCache.get(cabColor);
    if (existing) return existing;
    const tex = createBodyTexture(cabColor, maxAnisotropy, seed);
    textures.push(tex);
    const mat = trackMat(
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0.18 })
    );
    bodyMatCache.set(cabColor, mat);
    return mat;
  };

  // Shared composite geometries
  const tireGeo = trackGeo(new THREE.TorusGeometry(0.22, 0.068, 8, 16));
  tireGeo.rotateY(Math.PI * 0.5);
  const rimDiscGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12));
  rimDiscGeo.rotateZ(Math.PI * 0.5);
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.11, 8));
  hubGeo.rotateZ(Math.PI * 0.5);

  // Sidecar cab hull geometries
  const floorPanGeo = trackGeo(new THREE.BoxGeometry(0.84, 0.07, 1.46));
  const apronLowerGeo = trackGeo(new THREE.BoxGeometry(0.84, 0.52, 0.38));
  const noseDecalGeo = trackGeo(new THREE.PlaneGeometry(0.74, 0.5));
  const cowlSlopeGeo = trackGeo(new THREE.BoxGeometry(0.82, 0.22, 0.28));
  const windshieldGeo = trackGeo(new THREE.PlaneGeometry(0.76, 0.44));
  const cabRoofGeo = trackGeo(new THREE.BoxGeometry(0.86, 0.14, 1.12));
  const cabBackGeo = trackGeo(new THREE.BoxGeometry(0.84, 1.12, 0.1));
  const cabSideSolidGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.86, 1.06));
  const cabTrimPostGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.62, 0.07));
  const cabSunTrimGeo = trackGeo(new THREE.BoxGeometry(0.86, 0.13, 0.06));
  const cabBenchGeo = trackGeo(new THREE.BoxGeometry(0.66, 0.14, 0.48));
  const cabBackrestGeo = trackGeo(new THREE.BoxGeometry(0.66, 0.46, 0.12));
  const sideFenderGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 12, 1, false, -Math.PI * 0.48, Math.PI * 0.96));
  sideFenderGeo.rotateZ(Math.PI * 0.5);
  const sideBumperGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.04, 0.72));
  const rackGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.04, 0.22));

  // Motorcycle geometries
  const motoSpineGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.16, 1.24));
  const engineGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.28, 0.34));
  const exhaustGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.044, 0.95, 8));
  exhaustGeo.rotateX(Math.PI * 0.46);
  const tankGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.2, 0.44));
  const seatMotoGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.11, 0.64));
  const forkLegGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.68, 7));
  const frontFenderGeo = trackGeo(new THREE.CylinderGeometry(0.29, 0.29, 0.13, 10, 1, false, -Math.PI * 0.35, Math.PI * 0.7));
  frontFenderGeo.rotateZ(Math.PI * 0.5);
  const handlebarGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.58, 6));
  handlebarGeo.rotateZ(Math.PI * 0.5);
  const gripGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.11, 6));
  gripGeo.rotateZ(Math.PI * 0.5);
  const mirrorStalkGeo = trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 5));
  const mirrorFaceGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.018, 8));
  mirrorFaceGeo.rotateX(Math.PI * 0.5);
  const headlightHousingGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.07, 0.12, 10));
  headlightHousingGeo.rotateX(Math.PI * 0.5);
  const headlightLensGeo = trackGeo(new THREE.CircleGeometry(0.082, 10));
  const blinkerGeo = trackGeo(new THREE.SphereGeometry(0.032, 6, 6));
  const braceTubeGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 5));
  braceTubeGeo.rotateZ(Math.PI * 0.5);

  // Driver overhead canopy geometries
  const canopyStrutGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.52, 5));
  const canopyRoofGeo = trackGeo(new THREE.BoxGeometry(0.84, 0.06, 1.18));
  const canopyVisorGeo = trackGeo(new THREE.BoxGeometry(0.82, 0.18, 0.03));

  const group = new THREE.Group();
  group.name = 'Haunted_Campus_Tricycles';

  const makeWheel = (): THREE.Group => {
    const wg = new THREE.Group();
    wg.add(new THREE.Mesh(tireGeo, tireMat));
    wg.add(new THREE.Mesh(rimDiscGeo, rimChromeMat));
    wg.add(new THREE.Mesh(hubGeo, engineMat));
    return wg;
  };

  for (let i = 0; i < placements.length; i++) {
    const spec = placements[i];
    const seed = 9001 + i * 137;
    const rng = createSeededRng(seed);
    const bodyMat = getBodyMat(spec.cabColor, seed);
    const frontTex = createFrontNoseTexture(spec.cabColor, spec.todaNumber, maxAnisotropy, seed + 17);
    textures.push(frontTex);
    const frontNoseMat = trackMat(
      new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.76, metalness: 0.16 })
    );

    const triPivot = new THREE.Group();
    triPivot.name = `Tricycle_${spec.id}`;
    group.add(triPivot);

    const inner = new THREE.Group();
    triPivot.add(inner);

    // --- 1. SIDECAR CAB (-X side, center X = -0.34) ---
    const sx = -0.34;

    const floorPan = new THREE.Mesh(floorPanGeo, frameSteelMat);
    floorPan.position.set(sx, 0.25, -0.02);
    inner.add(floorPan);

    const apron = new THREE.Mesh(apronLowerGeo, bodyMat);
    apron.position.set(sx, 0.5, 0.56);
    inner.add(apron);

    const noseDecal = new THREE.Mesh(noseDecalGeo, frontNoseMat);
    noseDecal.position.set(sx, 0.51, 0.755);
    inner.add(noseDecal);

    const cowl = new THREE.Mesh(cowlSlopeGeo, bodyMat);
    cowl.position.set(sx, 0.78, 0.54);
    cowl.rotation.x = -0.34;
    inner.add(cowl);

    const windshield = new THREE.Mesh(windshieldGeo, windshieldMat);
    windshield.position.set(sx, 1.07, 0.44);
    windshield.rotation.x = -0.38;
    inner.add(windshield);

    const sunTrim = new THREE.Mesh(cabSunTrimGeo, trimWhiteMat);
    sunTrim.position.set(sx, 1.32, 0.4);
    sunTrim.rotation.x = -0.25;
    inner.add(sunTrim);

    // Left outer white weather pillar (matches reference screenshot!)
    const leftPost = new THREE.Mesh(cabTrimPostGeo, trimWhiteMat);
    leftPost.position.set(sx - 0.39, 1.01, 0.36);
    leftPost.rotation.x = -0.34;
    inner.add(leftPost);

    const cabRoof = new THREE.Mesh(cabRoofGeo, bodyMat);
    cabRoof.position.set(sx, 1.38, -0.14);
    inner.add(cabRoof);

    const cabBack = new THREE.Mesh(cabBackGeo, bodyMat);
    cabBack.position.set(sx, 0.81, -0.71);
    inner.add(cabBack);

    // Inner divider wall (motorcycle side of sidecar)
    const cabInnerWall = new THREE.Mesh(cabSideSolidGeo, bodyMat);
    cabInnerWall.position.set(sx + 0.39, 0.72, -0.18);
    inner.add(cabInnerWall);

    // Rear lower left flank behind entry gap
    const cabLeftRear = new THREE.Mesh(cabSideSolidGeo, bodyMat);
    cabLeftRear.scale.set(1, 0.92, 0.44);
    cabLeftRear.position.set(sx - 0.39, 0.68, -0.45);
    inner.add(cabLeftRear);

    // Interior passenger seat & backrest
    const bench = new THREE.Mesh(cabBenchGeo, seatMat);
    bench.position.set(sx, 0.48, -0.35);
    inner.add(bench);

    const backrest = new THREE.Mesh(cabBackrestGeo, seatMat);
    backrest.position.set(sx, 0.76, -0.58);
    backrest.rotation.x = 0.14;
    inner.add(backrest);

    // Rear luggage wire basket
    const rearRack = new THREE.Mesh(rackGeo, rustSteelMat);
    rearRack.position.set(sx, 0.72, -0.84);
    inner.add(rearRack);

    // Sidecar outer wheel, arch fender & guard rail
    const sideWheel = makeWheel();
    sideWheel.position.set(sx - 0.5, 0.285, -0.26);
    inner.add(sideWheel);

    const sideFender = new THREE.Mesh(sideFenderGeo, bodyMat);
    sideFender.position.set(sx - 0.49, 0.31, -0.26);
    inner.add(sideFender);

    const sideBumper = new THREE.Mesh(sideBumperGeo, bodyMat);
    sideBumper.position.set(sx - 0.58, 0.33, -0.26);
    inner.add(sideBumper);

    // --- 2. MOTORCYCLE (+X side, center X = +0.42) ---
    const mx = 0.42;

    const motoSpine = new THREE.Mesh(motoSpineGeo, frameSteelMat);
    motoSpine.position.set(mx, 0.56, 0.02);
    inner.add(motoSpine);

    // Crossbar braces connecting sidecar chassis to motorcycle frame
    for (const bz of [-0.45, 0.38]) {
      const brace = new THREE.Mesh(braceTubeGeo, rustSteelMat);
      brace.position.set((sx + mx) * 0.5, 0.38, bz);
      inner.add(brace);
    }

    const engine = new THREE.Mesh(engineGeo, engineMat);
    engine.position.set(mx, 0.42, 0.12);
    inner.add(engine);

    const exhaust = new THREE.Mesh(exhaustGeo, rustSteelMat);
    exhaust.position.set(mx + 0.16, 0.28, -0.25);
    inner.add(exhaust);

    const tank = new THREE.Mesh(tankGeo, tankMat);
    tank.position.set(mx, 0.77, 0.26);
    tank.rotation.x = 0.12;
    inner.add(tank);

    const saddle = new THREE.Mesh(seatMotoGeo, seatMat);
    saddle.position.set(mx, 0.72, -0.24);
    inner.add(saddle);

    // Rear motorcycle wheel
    const rearWheel = makeWheel();
    rearWheel.position.set(mx, 0.285, -0.62);
    inner.add(rearWheel);

    // Front forks, fender & wheel
    const forkGroup = new THREE.Group();
    forkGroup.position.set(mx, 0.64, 0.58);
    forkGroup.rotation.x = -0.34;
    inner.add(forkGroup);

    for (const fx of [-0.085, 0.085]) {
      const forkLeg = new THREE.Mesh(forkLegGeo, rimChromeMat);
      forkLeg.position.set(fx, -0.08, 0);
      forkGroup.add(forkLeg);
    }

    const frontFender = new THREE.Mesh(frontFenderGeo, rimChromeMat);
    frontFender.position.set(0, -0.32, 0.02);
    forkGroup.add(frontFender);

    const frontWheel = makeWheel();
    frontWheel.position.set(mx, 0.285, 0.74);
    inner.add(frontWheel);

    // Handlebars, grips & twin mirrors
    const hb = new THREE.Mesh(handlebarGeo, rimChromeMat);
    hb.position.set(mx, 0.96, 0.48);
    inner.add(hb);

    for (const gx of [-0.28, 0.28]) {
      const grip = new THREE.Mesh(gripGeo, tireMat);
      grip.position.set(mx + gx, 0.96, 0.48);
      inner.add(grip);

      const stalk = new THREE.Mesh(mirrorStalkGeo, rimChromeMat);
      stalk.position.set(mx + gx * 0.76, 1.06, 0.48);
      stalk.rotation.z = gx < 0 ? 0.24 : -0.24;
      if (spec.pose !== 'parked' && gx > 0) stalk.rotation.x = 0.45; // bent mirror on crashed bike
      inner.add(stalk);

      const mFace = new THREE.Mesh(mirrorFaceGeo, rimChromeMat);
      mFace.position.set(mx + gx * 0.88, 1.15, 0.47);
      inner.add(mFace);
    }

    // Round headlight + turn signals
    const hlBody = new THREE.Mesh(headlightHousingGeo, rimChromeMat);
    hlBody.position.set(mx, 0.84, 0.66);
    inner.add(hlBody);

    const hlLens = new THREE.Mesh(
      headlightLensGeo,
      spec.flickerHeadlight ? flickerHeadlightMat : darkHeadlightMat
    );
    hlLens.position.set(mx, 0.84, 0.725);
    inner.add(hlLens);

    for (const bx of [-0.15, 0.15]) {
      const blinker = new THREE.Mesh(blinkerGeo, turnSignalMat);
      blinker.position.set(mx + bx, 0.84, 0.64);
      inner.add(blinker);
    }

    // --- 3. DRIVER OVERHEAD CANOPY ---
    const canopyRoof = new THREE.Mesh(canopyRoofGeo, canopyTopMat);
    canopyRoof.position.set(mx - 0.04, 1.62, -0.02);
    inner.add(canopyRoof);

    const canopyVisor = new THREE.Mesh(canopyVisorGeo, canopyVisorMat);
    canopyVisor.position.set(mx - 0.04, 1.52, 0.56);
    canopyVisor.rotation.x = -0.12;
    inner.add(canopyVisor);

    for (const [cx, cz, tiltZ] of [
      [0.02, 0.34, 0.22],
      [0.02, -0.45, 0.22],
      [mx + 0.26, -0.42, -0.15],
    ] as const) {
      const strut = new THREE.Mesh(canopyStrutGeo, frameSteelMat);
      strut.position.set(cx, 1.38, cz);
      strut.rotation.z = tiltZ;
      inner.add(strut);
    }

    // --- 4. POSE & GROUNDING (PARKED VS OVERTURNED / NAKATUMBA) ---
    let rx = 0;
    let rz = 0;
    if (spec.pose === 'parked') {
      rx = (rng() - 0.5) * 0.025;
      rz = (rng() - 0.5) * 0.035;
    } else if (spec.pose === 'toppled-left') {
      // Crashed onto left sidecar flank
      rx = (rng() - 0.5) * 0.14;
      rz = Math.PI * 0.47 + (rng() - 0.5) * 0.08;
    } else if (spec.pose === 'toppled-right') {
      // Crashed onto right motorcycle handlebar/exhaust side
      rx = (rng() - 0.5) * 0.14;
      rz = -Math.PI * 0.48 + (rng() - 0.5) * 0.08;
    } else {
      // Violently flipped nearly upside-down onto roof/canopy!
      rx = (rng() - 0.5) * 0.18;
      rz = Math.PI * 0.88 + (rng() - 0.5) * 0.14;
    }

    inner.rotation.set(rx, 0, rz);
    const groundY = isOnCampusRoadSurface(spec.x, spec.z) ? 0.035 : 0.0;
    const minY = computeLowestCornerY(rx, rz);
    triPivot.position.set(spec.x, groundY - minY + 0.015, spec.z);
    triPivot.rotation.y = spec.yaw;

    setShadow(triPivot);
  }

  let triangleCount = 0;
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) {
      const g = obj.geometry;
      const base = g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
      triangleCount += Math.round(base);
    }
  });

  return {
    group,
    triangleCount,
    update: (elapsed: number, isNightLighting: boolean, flicker: boolean) => {
      if (!isNightLighting) {
        flickerHeadlightMat.emissiveIntensity = 0.15;
        return;
      }
      if (flicker) {
        const w = Math.sin(elapsed * 29.0) * 0.5 + Math.cos(elapsed * 53.0) * 0.4;
        flickerHeadlightMat.emissiveIntensity = w < -0.35 ? 0.12 : 3.2;
      } else {
        flickerHeadlightMat.emissiveIntensity = 2.4;
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
