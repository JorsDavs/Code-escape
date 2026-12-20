import * as THREE from 'three';
import {
  AnatomyMetrics,
  ARCHETYPE_SPECS,
  CharacterDNA,
  clamp01,
  computeAnatomyMetrics,
  createSeededRng,
} from './dna';
import { CharacterTextureSet, createCharacterTextures } from './textures';

export interface CharacterRig {
  root: THREE.Group;
  pelvisPivot: THREE.Group;
  spineLowerPivot: THREE.Group;
  spineUpperPivot: THREE.Group;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  jawPivot: THREE.Group;
  shoulderLPivot: THREE.Group;
  elbowLPivot: THREE.Group;
  wristLPivot: THREE.Group;
  fingersL: THREE.Group[];
  shoulderRPivot: THREE.Group;
  elbowRPivot: THREE.Group;
  wristRPivot: THREE.Group;
  fingersR: THREE.Group[];
  hipLPivot: THREE.Group;
  kneeLPivot: THREE.Group;
  ankleLPivot: THREE.Group;
  hipRPivot: THREE.Group;
  kneeRPivot: THREE.Group;
  ankleRPivot: THREE.Group;
  fanHubPivot: THREE.Group | null;
  faultLeds: THREE.MeshStandardMaterial[];
  metrics: AnatomyMetrics;
  basePelvisY: number;
  triangleCount: number;
  dispose: () => void;
}

function setUniformVertexColor(geo: THREE.BufferGeometry, r = 1, g = 1, b = 1) {
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function sculptCraniumGeometry(seed: number, asymmetry: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.138, 44, 36);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const rng = createSeededRng(seed + 11);
  const dentSide = rng() > 0.5 ? 1 : -1;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Smoothly elongate upper cranium while cutting/tucking bottom cleanly above the oral gap
    if (y > 0) {
      y *= 1.28;
      x *= 0.88 - Math.min(0.24, y * 0.42);
    } else {
      // Compress lower hemisphere cleanly up to the maxilla gumline (-0.088 max)
      y *= 0.62;
    }

    // Smooth back-skull taper and smooth maxilla pinch (zero hard discontinuity at z=0)
    const backMask = smoothstep01(0.03, -0.06, z);
    z -= backMask * 0.015;
    if (y < 0.02) {
      const lowerT = Math.min(1, (-y + 0.02) / 0.11);
      const frontMask = smoothstep01(-0.04, 0.05, z);
      x *= 1 - lowerT * (0.18 + frontMask * 0.24);
    }

    let aoR = 0.88;
    let aoG = 0.84;
    let aoB = 0.82;

    // Deep pitch-black sunken eye sockets + angry inward-sloped brow overhang
    const eyeY = 0.026;
    const eyeX = 0.045;
    const faceMask = smoothstep01(-0.01, 0.05, z);
    for (const side of [-1, 1]) {
      const dx = x - side * eyeX;
      const dy = y - eyeY;
      if (faceMask > 0.01) {
        const d2 = dx * dx + dy * dy * 1.45;
        const socket = Math.exp(-d2 / 0.00135) * faceMask;
        z -= socket * 0.078;

        aoR *= 1 - socket * 0.92;
        aoG *= 1 - socket * 0.94;
        aoB *= 1 - socket * 0.94;

        // Sharp menacing brow ridge overhanging socket
        const browSlant = eyeY + 0.036 + Math.abs(x) * 0.24;
        const browDy = y - browSlant;
        const brow = Math.exp(-(dx * dx * 0.72 + browDy * browDy * 3.4) / 0.00085) * faceMask;
        z += brow * 0.032;
      }
    }

    // Razor cheekbones + severely starved sunken cheeks
    if (faceMask > 0.01) {
      const cheekDist = Math.abs(Math.abs(x) - 0.064);
      const zygoma = Math.exp(-(cheekDist * cheekDist * 1.5 + (y + 0.002) ** 2 * 4.2) / 0.0011) * faceMask;
      x += Math.sign(x) * zygoma * 0.02;
      z += zygoma * 0.018;

      const hollow = Math.exp(-(cheekDist * cheekDist * 1.3 + (y + 0.042) ** 2 * 2.5) / 0.0015) * faceMask;
      x -= Math.sign(x) * hollow * 0.024;
      z -= hollow * 0.022;
      aoR *= 1 - hollow * 0.45;
      aoG *= 1 - hollow * 0.58;
      aoB *= 1 - hollow * 0.58;
    }

    // Hollowed slit nasal cavity
    if (z > 0.03 && Math.abs(x) < 0.025) {
      const nasalBridge = Math.exp(-((x * x) / 0.00018 + ((y - 0.02) ** 2) / 0.00075));
      z += nasalBridge * 0.014;

      const nasalCavity = Math.exp(-((x * x) / 0.00018 + ((y + 0.016) ** 2) / 0.0005));
      z -= nasalCavity * 0.048;
      aoR *= 1 - nasalCavity * 0.9;
      aoG *= 1 - nasalCavity * 0.94;
      aoB *= 1 - nasalCavity * 0.94;
    }

    // Torn split-cheek Glasgow-smile mouth gash stained dark arterial crimson
    if (faceMask > 0.05 && y < -0.01 && y > -0.085) {
      const smileTargetY = -0.058 + (x * x) * 10.5;
      const gashDist = Math.abs(y - smileTargetY);
      const gashMask = Math.exp(-(gashDist * gashDist) / 0.00028) * (Math.abs(x) < 0.088 ? 1 : 0) * faceMask;
      z -= gashMask * 0.018;
      aoR *= 1 - gashMask * 0.25;
      aoG *= 1 - gashMask * 0.88;
      aoB *= 1 - gashMask * 0.88;
    }

    // Protruding upper maxilla ridge for exposed upper fangs
    if (z > 0.03 && y < -0.035 && y > -0.088 && Math.abs(x) < 0.058) {
      const mouthPull = Math.exp(-((x * x) / 0.0016 + ((y + 0.058) ** 2) / 0.0007));
      z += mouthPull * 0.032;
      // Darken under-palate into pitch-black mouth interior
      if (y < -0.062) {
        const palate = Math.min(1, (-y - 0.062) / 0.022);
        aoR *= 1 - palate * 0.82;
        aoG *= 1 - palate * 0.92;
        aoB *= 1 - palate * 0.92;
      }
    }

    // Cranial fracture / trauma indentation
    const traumaDist = (x - dentSide * 0.06) ** 2 + (y - 0.072) ** 2 + (z - 0.015) ** 2;
    const dent = Math.exp(-traumaDist / 0.0024) * (0.008 + asymmetry * 0.016);
    x -= dentSide * dent;
    y -= dent * 0.6;

    pos.setXYZ(i, x, y, z);
    colors[i * 3] = Math.max(0.03, Math.min(1, aoR));
    colors[i * 3 + 1] = Math.max(0.02, Math.min(1, aoG));
    colors[i * 3 + 2] = Math.max(0.02, Math.min(1, aoB));
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function sculptTorsoSheathGeometry(
  height: number,
  emaciation: number,
  asymmetry: number,
  seed: number
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.164, 0.118, height, 36, 32, false);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const rng = createSeededRng(seed + 31);
  const twistDir = rng() > 0.5 ? 1 : -1;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const ny = (y + height * 0.5) / height;

    let capTaper = 1.0;
    if (ny > 0.8) {
      const topT = (ny - 0.8) / 0.2;
      capTaper = 1.0 - Math.pow(topT, 1.45) * 0.68;
      y += Math.pow(topT, 1.6) * 0.035;
    } else if (ny < 0.14) {
      const botT = (0.14 - ny) / 0.14;
      capTaper = 1.0 - Math.pow(botT, 1.5) * 0.45;
    }

    const waistPinch = Math.exp(-((ny - 0.34) ** 2) / 0.055);
    const chestExpand = Math.exp(-((ny - 0.72) ** 2) / 0.045);
    const scaleX =
      (1.0 - waistPinch * (0.3 + emaciation * 0.22) + chestExpand * 0.26) * capTaper;
    const scaleZ =
      (0.7 - waistPinch * (0.24 + emaciation * 0.18) + chestExpand * 0.08) * capTaper;
    x *= scaleX;
    z *= scaleZ;

    let aoR = 0.92;
    let aoG = 0.88;
    let aoB = 0.86;

    // Deep sunken ribcage valleys & bloody thoracic tear
    if (ny > 0.28 && ny < 0.82) {
      const ribWave = Math.sin(ny * Math.PI * 13);
      const radialFront = z > -0.02 ? 1 : 0.25;
      const hollow = Math.max(0, -ribWave) * (0.01 + emaciation * 0.025) * radialFront;
      const dist = Math.hypot(x, z) || 1;
      x -= (x / dist) * hollow;
      z -= (z / dist) * hollow;
      aoR -= hollow * 6.0;
      aoG -= hollow * 11.0;
      aoB -= hollow * 11.0;
    }

    // Hollowed bloody thoracic cavity behind front ribs
    if (z > 0.03 && ny > 0.38 && ny < 0.78 && Math.abs(x) < 0.09) {
      const cavity = Math.exp(-((x * x) / 0.0032 + ((ny - 0.58) ** 2) / 0.026));
      z -= cavity * 0.048;
      aoR *= 1 - cavity * 0.42;
      aoG *= 1 - cavity * 0.88;
      aoB *= 1 - cavity * 0.88;
    }

    // Sunken diaphragm hollow right below sternum
    if (z > 0.02 && ny > 0.18 && ny < 0.48) {
      const gutHollow = Math.exp(-((x * x) / 0.008 + ((ny - 0.34) ** 2) / 0.022));
      z -= gutHollow * (0.024 + emaciation * 0.035);
      aoR *= 1 - gutHollow * 0.4;
      aoG *= 1 - gutHollow * 0.55;
      aoB *= 1 - gutHollow * 0.55;
    }

    // Kyphotic spinal hunch
    z += Math.sin(ny * Math.PI) * (0.025 + emaciation * 0.03);
    x += twistDir * Math.sin(ny * Math.PI) * asymmetry * 0.02;

    pos.setXYZ(i, x, y, z);
    colors[i * 3] = Math.max(0.12, Math.min(1.0, aoR));
    colors[i * 3 + 1] = Math.max(0.04, Math.min(1.0, aoG));
    colors[i * 3 + 2] = Math.max(0.04, Math.min(1.0, aoB));
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.rotateY(Math.PI);
  return geo;
}

function sculptGauntLimbGeometry(
  topR: number,
  botR: number,
  length: number,
  emaciation: number,
  seed: number
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(topR, botR, length, 20, 18, false);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const rng = createSeededRng(seed);
  const phase = rng() * Math.PI * 2;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const t = (y + length * 0.5) / length;
    let endRound = 1.0;
    if (t > 0.9) {
      endRound = 1.0 - Math.pow((t - 0.9) / 0.1, 1.8) * 0.35;
    } else if (t < 0.1) {
      endRound = 1.0 - Math.pow((0.1 - t) / 0.1, 1.8) * 0.35;
    }

    const shaftPinch = Math.sin(t * Math.PI);
    const pinch = (1 - shaftPinch * (0.2 + emaciation * 0.24)) * endRound;
    const angle = Math.atan2(z, x);
    const tendon = Math.sin(angle * 3 + phase) * 0.004 * (0.5 + emaciation * 0.75);

    x = x * pinch + Math.cos(angle) * tendon;
    z = z * pinch + Math.sin(angle) * tendon;
    pos.setXYZ(i, x, y, z);

    // Bloodied darkening near wrist/ankle extremities & joint hollows
    const jointShade = 0.65 + shaftPinch * 0.32;
    const distalBlood = t < 0.22 ? (0.22 - t) * 1.4 : 0;
    colors[i * 3] = Math.max(0.25, jointShade);
    colors[i * 3 + 1] = Math.max(0.08, jointShade * (1 - distalBlood * 0.65));
    colors[i * 3 + 2] = Math.max(0.08, jointShade * (1 - distalBlood * 0.65));
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.rotateY(Math.PI);
  return geo;
}

function createMandibleGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.064, 0.016, -0.012),
    new THREE.Vector3(-0.056, -0.045, 0.028),
    new THREE.Vector3(-0.034, -0.074, 0.082),
    new THREE.Vector3(0, -0.084, 0.106),
    new THREE.Vector3(0.034, -0.074, 0.082),
    new THREE.Vector3(0.056, -0.045, 0.028),
    new THREE.Vector3(0.064, 0.016, -0.012),
  ]);
  const geo = new THREE.TubeGeometry(curve, 26, 0.017, 10, false);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    if (z > 0.075 && y < -0.05) {
      y -= 0.016 * Math.exp(-((x * x) / 0.0009));
    }
    pos.setXYZ(i, x, y, z);
    const shade = z < 0.04 ? 0.45 : 0.82;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade * 0.36;
    colors[i * 3 + 2] = shade * 0.36;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function createTatteredRagStrip(
  width: number,
  height: number,
  seed: number,
  mat: THREE.Material
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, height, 6, 14);
  const pos = geo.attributes.position;
  const rng = createSeededRng(seed);

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const ny = (y + height * 0.5) / height;
    const taper = 0.52 + ny * 0.48;
    x *= taper;
    if (ny < 0.28) {
      y -= Math.abs(Math.sin(x * 55 + seed)) * 0.065 * (1 - ny / 0.28);
    }
    z += Math.sin(ny * Math.PI * 2.2 + seed) * 0.02 + (rng() - 0.5) * 0.01;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function countGroupTriangles(root: THREE.Object3D): number {
  let tris = 0;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      const geo = mesh.geometry;
      if (geo.index) {
        tris += Math.floor(geo.index.count / 3);
      } else if (geo.attributes.position) {
        tris += Math.floor(geo.attributes.position.count / 3);
      }
    }
  });
  return tris;
}

export function buildHorrorCharacter(
  dna: CharacterDNA,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): CharacterRig {
  const metrics = computeAnatomyMetrics(dna);
  const spec = ARCHETYPE_SPECS[dna.archetype];
  const rng = createSeededRng(dna.seed);

  const textures: CharacterTextureSet = createCharacterTextures(
    dna.archetype,
    dna.seed,
    maxAnisotropy
  );

  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    if (!g.attributes.color) {
      setUniformVertexColor(g, 1, 1, 1);
    }
    geometriesToDispose.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materialsToDispose.push(m);
    return m;
  };

  const wetness = clamp01(dna.wetness);

  const fleshMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: textures.skinAlbedo,
      bumpMap: textures.skinBump,
      bumpScale: 0.016,
      roughnessMap: textures.skinRoughness,
      roughness: Math.max(0.32, spec.baseRoughness - wetness * 0.18),
      metalness: 0.02,
      clearcoat: Math.min(0.65, spec.clearcoatBase * 0.35 + wetness * 0.28),
      clearcoatRoughness: 0.24 + (1 - wetness) * 0.25,
      envMapIntensity: 0.18,
    })
  );

  const boneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.boneAlbedo,
      bumpMap: textures.boneBump,
      bumpScale: 0.012,
      roughness: 0.64 - wetness * 0.14,
      metalness: 0.04,
      envMapIntensity: 0.3,
    })
  );

  const sinewMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: dna.archetype === 'mire' ? 0x361414 : 0x52090a,
      roughness: 0.18,
      metalness: 0.03,
      clearcoat: 0.95,
      clearcoatRoughness: 0.06,
      envMapIntensity: 0.65,
    })
  );

  const clawMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a0808,
      roughness: 0.24,
      metalness: 0.16,
      envMapIntensity: 0.55,
    })
  );

  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b2a24,
      roughness: 0.44,
      metalness: 0.82,
      envMapIntensity: 0.8,
    })
  );

  const eyeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.eyeAlbedo,
      roughness: 0.05,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      emissive: new THREE.Color(spec.eyeEmissiveHex),
      emissiveIntensity: spec.eyeEmissiveIntensity,
      envMapIntensity: 1.0,
    })
  );

  const innerMouthMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x120203,
      roughness: 0.18,
      metalness: 0.0,
    })
  );

  const shroudMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.shroudAlbedo,
      roughness: 0.92,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );

  const pcbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.pcbAlbedo,
      bumpMap: textures.pcbBump,
      bumpScale: 0.008,
      roughness: 0.42,
      metalness: 0.18,
      envMapIntensity: 0.55,
    })
  );

  const copperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb06134,
      roughness: 0.3,
      metalness: 0.88,
      envMapIntensity: 0.85,
    })
  );

  const goldPinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4a43f,
      roughness: 0.24,
      metalness: 0.92,
      envMapIntensity: 0.95,
    })
  );

  const heatsinkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1f24,
      roughness: 0.36,
      metalness: 0.82,
      envMapIntensity: 0.7,
    })
  );

  const siliconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x101216,
      roughness: 0.48,
      metalness: 0.16,
      envMapIntensity: 0.4,
    })
  );

  const cableBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16181c,
      roughness: 0.58,
      metalness: 0.08,
    })
  );

  const cableRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6e1010,
      roughness: 0.46,
      metalness: 0.06,
    })
  );

  const ledMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: new THREE.Color(0xdc2626),
      emissiveIntensity: 1.75,
      roughness: 0.18,
      metalness: 0.0,
    })
  );

  const screenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.glitchScreen,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: textures.glitchScreen,
      emissiveIntensity: 0.75,
      roughness: 0.16,
      metalness: 0.1,
    })
  );

  const root = new THREE.Group();
  root.name = 'BUG_HorrorCharacter';

  const makeShadowed = (mesh: THREE.Mesh, cast = true) => {
    mesh.castShadow = !isSoftwareGl && cast;
    mesh.receiveShadow = !isSoftwareGl;
    return mesh;
  };

  // --- PELVIS ---
  const basePelvisY = metrics.thighLength + metrics.shinLength + 0.07;
  const pelvisPivot = new THREE.Group();
  pelvisPivot.name = 'Pelvis';
  pelvisPivot.position.set(0, basePelvisY, 0);
  root.add(pelvisPivot);

  const pelvisGeo = trackGeo(new THREE.SphereGeometry(0.118, 22, 16));
  const pelvisMesh = makeShadowed(new THREE.Mesh(pelvisGeo, fleshMat));
  pelvisMesh.scale.set(1.16, 0.86, 0.78);
  pelvisPivot.add(pelvisMesh);

  for (const side of [-1, 1]) {
    const crestGeo = trackGeo(new THREE.TorusGeometry(0.068, 0.015, 8, 14, Math.PI * 0.72));
    const crest = makeShadowed(new THREE.Mesh(crestGeo, boneMat));
    crest.position.set(side * 0.072, 0.032, 0.01);
    crest.rotation.set(Math.PI * 0.48, side * 0.45, side * 0.55);
    pelvisPivot.add(crest);
  }

  // --- SPINE LOWER & UPPER ---
  const spineLowerPivot = new THREE.Group();
  spineLowerPivot.name = 'SpineLower';
  spineLowerPivot.position.set(0, 0.04, 0);
  pelvisPivot.add(spineLowerPivot);

  const torsoHeight = metrics.torsoHeight;
  const torsoSheath = makeShadowed(
    new THREE.Mesh(
      trackGeo(
        sculptTorsoSheathGeometry(torsoHeight, dna.emaciation, dna.asymmetry, dna.seed)
      ),
      fleshMat
    )
  );
  torsoSheath.position.set(0, torsoHeight * 0.48, 0.01);
  spineLowerPivot.add(torsoSheath);

  // Recessed wet visceral core + Motherboard PCB + Stuttering PC Cooling Fan inside open chest cavity
  const visceraGeo = trackGeo(new THREE.SphereGeometry(0.072, 16, 12));
  const viscera = makeShadowed(new THREE.Mesh(visceraGeo, sinewMat));
  viscera.scale.set(1.02, 1.4, 0.72);
  viscera.position.set(0, torsoHeight * 0.56, 0.022);
  spineLowerPivot.add(viscera);

  // Embedded Motherboard Backplane
  const moboGeo = trackGeo(new THREE.BoxGeometry(0.118, 0.148, 0.014));
  const moboMesh = makeShadowed(new THREE.Mesh(moboGeo, pcbMat));
  moboMesh.position.set(-0.004, torsoHeight * 0.59, 0.064);
  moboMesh.rotation.set(-0.06, 0.04, -0.05);
  spineLowerPivot.add(moboMesh);

  // Cracked Diagnostic Error OLED Module ("FATAL BUG:// 0xDEAD_CORE")
  const screenBezel = makeShadowed(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.05, 0.012)), heatsinkMat)
  );
  screenBezel.position.set(0.036, torsoHeight * 0.72, 0.092);
  screenBezel.rotation.set(-0.14, 0.24, -0.1);
  spineLowerPivot.add(screenBezel);

  const screenFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.06, 0.042)), screenMat);
  screenFace.position.set(0, 0, 0.007);
  screenBezel.add(screenFace);

  // PC Cooling Fan Housing + Spinning/Stuttering Blades + Fault LED
  const fanHousing = new THREE.Group();
  fanHousing.position.set(-0.016, torsoHeight * 0.55, 0.088);
  fanHousing.rotation.set(-0.08, -0.05, 0.08);
  spineLowerPivot.add(fanHousing);

  const fanRing = makeShadowed(
    new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.038, 0.005, 8, 20)), heatsinkMat)
  );
  fanHousing.add(fanRing);

  const ledDot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0065, 8, 8)), ledMat);
  ledDot.position.set(0.028, 0.03, 0.004);
  fanHousing.add(ledDot);

  const fanHubPivot = new THREE.Group();
  fanHubPivot.name = 'ChestCoolingFanHub';
  fanHousing.add(fanHubPivot);

  const fanCenter = makeShadowed(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 12)), siliconMat)
  );
  fanCenter.rotation.x = Math.PI * 0.5;
  fanHubPivot.add(fanCenter);

  const bladeGeo = trackGeo(new THREE.BoxGeometry(0.009, 0.026, 0.0025));
  for (let b = 0; b < 7; b++) {
    const angle = (b / 7) * Math.PI * 2;
    const bladeHolder = new THREE.Group();
    bladeHolder.rotation.z = angle;
    const blade = makeShadowed(new THREE.Mesh(bladeGeo, siliconMat));
    blade.position.set(0, 0.02, 0);
    blade.rotation.y = 0.48;
    bladeHolder.add(blade);
    fanHubPivot.add(bladeHolder);
  }

  // IDE/SATA Ribbon Cable & Copper Heatpipes looping across lower ribs
  const ribbonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.055, torsoHeight * 0.25, 0.058),
    new THREE.Vector3(-0.082, torsoHeight * 0.42, 0.088),
    new THREE.Vector3(-0.042, torsoHeight * 0.62, 0.082),
  ]);
  const ribbonGeo = trackGeo(new THREE.TubeGeometry(ribbonCurve, 14, 0.012, 4, false));
  ribbonGeo.scale(1.0, 1.0, 0.35);
  const ribbonMesh = makeShadowed(new THREE.Mesh(ribbonGeo, cableBlackMat));
  spineLowerPivot.add(ribbonMesh);

  for (const side of [-1, 1]) {
    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.015, torsoHeight * 0.62, 0.048),
      new THREE.Vector3(side * 0.095, torsoHeight * 0.68, 0.012),
      new THREE.Vector3(side * 0.065, torsoHeight * 0.78, -0.075),
    ]);
    const pipeMesh = makeShadowed(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(pipeCurve, 12, 0.0045, 6, false)), copperMat)
    );
    spineLowerPivot.add(pipeMesh);
  }

  // Exposed spinal column, jagged bone spikes & dorsal server heatsink fins + electrolytic capacitors
  const vertebraCount = 11;
  const vertebraGeo = trackGeo(new THREE.CylinderGeometry(0.023, 0.026, 0.032, 10));
  const spinousGeo = trackGeo(new THREE.ConeGeometry(0.012, 0.076, 6));
  spinousGeo.rotateX(-Math.PI * 0.55);
  const finGeo = trackGeo(new THREE.BoxGeometry(0.068, 0.004, 0.042));
  const capBodyGeo = trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.028, 10));
  capBodyGeo.rotateX(Math.PI * 0.5);

  for (let v = 0; v < vertebraCount; v++) {
    const t = v / (vertebraCount - 1);
    const vy = 0.04 + t * (torsoHeight * 0.9);
    const vz = -0.078 + Math.sin(t * Math.PI) * -0.024;
    const vx = Math.sin(t * Math.PI) * metrics.shoulderAsymmetryRad * 0.08;

    const disc = makeShadowed(new THREE.Mesh(vertebraGeo, boneMat));
    disc.position.set(vx, vy, vz);
    spineLowerPivot.add(disc);

    if (v % 2 === 1 && v >= 3) {
      const fin = makeShadowed(new THREE.Mesh(finGeo, heatsinkMat));
      fin.position.set(vx, vy, vz - 0.03);
      fin.rotation.z = (v % 4 === 1 ? 1 : -1) * 0.14;
      spineLowerPivot.add(fin);
    } else {
      const spike = makeShadowed(new THREE.Mesh(spinousGeo, boneMat));
      spike.position.set(vx, vy, vz - 0.038);
      spineLowerPivot.add(spike);
    }

    if (v === 4 || v === 7) {
      const cap = makeShadowed(new THREE.Mesh(capBodyGeo, siliconMat));
      cap.position.set(vx + (v === 4 ? 0.036 : -0.034), vy, vz - 0.022);
      spineLowerPivot.add(cap);
    }
  }

  // Thoracic Ribcage (7 pairs of arched asymmetric ribs + jagged fractured ribs)
  const ribPairs = 7;
  for (let r = 0; r < ribPairs; r++) {
    const rt = r / (ribPairs - 1);
    const ry = torsoHeight * (0.42 + rt * 0.42);
    const ribWidth = 0.118 + Math.sin(rt * Math.PI * 0.85) * 0.052;
    const ribDepth = 0.095 + Math.sin(rt * Math.PI * 0.85) * 0.025;
    const ribRadius = 0.01 + (1 - Math.abs(rt - 0.5)) * 0.004;

    for (const side of [-1, 1]) {
      const splayed = r >= 1 && r <= 4;
      const fractured = (r === 2 && side === 1) || (r === 4 && side === -1);
      const pts = [
        new THREE.Vector3(side * 0.018, ry, -0.085),
        new THREE.Vector3(side * ribWidth * 0.85, ry - 0.01, -0.03),
        new THREE.Vector3(side * ribWidth, ry - 0.025, 0.042),
        new THREE.Vector3(
          side * (splayed ? 0.076 : fractured ? 0.058 : 0.028),
          ry - (fractured ? 0.018 : 0.032),
          ribDepth * (fractured ? 1.15 : 0.94)
        ),
      ];
      const curve = new THREE.CatmullRomCurve3(pts);
      const ribGeo = trackGeo(new THREE.TubeGeometry(curve, 14, ribRadius, 6, false));
      const ribMesh = makeShadowed(new THREE.Mesh(ribGeo, boneMat));
      spineLowerPivot.add(ribMesh);
    }
  }

  // Sternum plate (shifted up slightly so cooling fan core stays clearly visible)
  const sternumGeo = trackGeo(new THREE.BoxGeometry(0.024, torsoHeight * 0.16, 0.016));
  const sternum = makeShadowed(new THREE.Mesh(sternumGeo, boneMat));
  sternum.position.set(0, torsoHeight * 0.78, 0.096);
  sternum.rotation.x = -0.1;
  spineLowerPivot.add(sternum);

  // Upper spine pivot
  const spineUpperPivot = new THREE.Group();
  spineUpperPivot.name = 'SpineUpper';
  spineUpperPivot.position.set(0, torsoHeight * 0.88, 0.01);
  spineLowerPivot.add(spineUpperPivot);

  const trapGeo = trackGeo(new THREE.SphereGeometry(0.145, 24, 16));
  const trapBridge = makeShadowed(new THREE.Mesh(trapGeo, fleshMat));
  trapBridge.scale.set(1.42, 0.42, 0.72);
  trapBridge.position.set(0, -0.02, -0.005);
  spineUpperPivot.add(trapBridge);

  // Clavicles, Winged Scapulae & Rusted Surgical Collar/Hooks
  for (const side of [-1, 1]) {
    const clavCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.02, 0.005, 0.072),
      new THREE.Vector3(side * 0.11, 0.026, 0.042),
      new THREE.Vector3(side * 0.205, 0.018, -0.01),
    ]);
    const clav = makeShadowed(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(clavCurve, 12, 0.011, 7, false)), boneMat)
    );
    spineUpperPivot.add(clav);

    const scapShape = new THREE.Shape();
    scapShape.moveTo(0, 0);
    scapShape.lineTo(side * 0.1, 0.03);
    scapShape.lineTo(side * 0.055, -0.14);
    scapShape.closePath();
    const scapGeo = trackGeo(
      new THREE.ExtrudeGeometry(scapShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelSize: 0.005,
        bevelThickness: 0.005,
        bevelSegments: 2,
      })
    );
    const scap = makeShadowed(new THREE.Mesh(scapGeo, boneMat));
    scap.position.set(side * 0.045, 0.008, -0.094);
    scap.rotation.y = side * -0.35;
    scap.rotation.x = 0.2;
    spineUpperPivot.add(scap);

    // Driven rusted surgical iron pin/ring through trapezius flesh
    const pinGeo = trackGeo(new THREE.TorusGeometry(0.024, 0.004, 6, 14, Math.PI * 1.45));
    const pin = makeShadowed(new THREE.Mesh(pinGeo, ironMat));
    pin.position.set(side * 0.115, 0.028, 0.02);
    pin.rotation.set(0.4, side * 0.5, side * 0.3);
    spineUpperPivot.add(pin);
  }

  // Exposed Wet Arterial Fascia Ribbons
  if (spec.hasExposedFascia) {
    for (const side of [-1, 1]) {
      const fasciaCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.02, -0.025, 0.095),
        new THREE.Vector3(side * 0.12, 0.012, 0.072),
        new THREE.Vector3(side * 0.205, -0.01, 0.01),
      ]);
      const fascia = makeShadowed(
        new THREE.Mesh(trackGeo(new THREE.TubeGeometry(fasciaCurve, 14, 0.016, 7, false)), sinewMat)
      );
      spineUpperPivot.add(fascia);
    }
  }

  // Bone Spurs (Mire Fiend)
  if (spec.hasBoneSpurs) {
    const spurSpecs = [
      { pos: [-0.11, 0.03, -0.09], rot: [0.35, -0.4, 0.55], len: 0.28 },
      { pos: [-0.07, -0.05, -0.1], rot: [0.55, -0.2, 0.3], len: 0.22 },
      { pos: [0.09, 0.01, -0.095], rot: [0.4, 0.35, -0.45], len: 0.2 },
    ];
    for (const s of spurSpecs) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, s.len * 0.55, -s.len * 0.25),
        new THREE.Vector3(0.02, s.len, -s.len * 0.12),
      ]);
      const spurGeo = trackGeo(new THREE.TubeGeometry(curve, 12, 0.016, 6, false));
      const p = spurGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = Math.max(0, Math.min(1, p.getY(i) / s.len));
        p.setX(i, p.getX(i) * (1 - t * 0.78));
      }
      spurGeo.computeVertexNormals();
      const spur = makeShadowed(new THREE.Mesh(spurGeo, boneMat));
      spur.position.set(s.pos[0], s.pos[1], s.pos[2]);
      spur.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
      spineUpperPivot.add(spur);
    }
  }

  // Tattered Shroud Strips
  if (spec.hasShroud) {
    const shoulderWrapL = createTatteredRagStrip(0.14, 0.44, dna.seed + 71, shroudMat);
    shoulderWrapL.position.set(-0.15, -0.2, -0.06);
    shoulderWrapL.rotation.set(0.14, -0.45, 0.1);
    spineUpperPivot.add(shoulderWrapL);

    const ragOffsets = [
      { x: -0.075, z: 0.085, ry: -0.22, w: 0.085, h: 0.36 },
      { x: 0.0, z: 0.092, ry: 0.05, w: 0.105, h: 0.41 },
      { x: 0.078, z: 0.082, ry: 0.26, w: 0.08, h: 0.33 },
      { x: -0.04, z: -0.088, ry: Math.PI - 0.15, w: 0.11, h: 0.38 },
      { x: 0.05, z: -0.085, ry: Math.PI + 0.18, w: 0.095, h: 0.35 },
    ];
    for (let i = 0; i < ragOffsets.length; i++) {
      const rc = ragOffsets[i];
      const strip = createTatteredRagStrip(rc.w, rc.h, dna.seed + 93 + i * 17, shroudMat);
      strip.position.set(rc.x, -rc.h * 0.46, rc.z);
      strip.rotation.set(-0.06, rc.ry, 0);
      pelvisPivot.add(strip);
    }
  }

  // --- NECK & HEAD ---
  const neckPivot = new THREE.Group();
  neckPivot.name = 'Neck';
  neckPivot.position.set(0, 0.025, 0.01);
  spineUpperPivot.add(neckPivot);

  const neckLen = metrics.neckLength;
  const neckSheath = makeShadowed(
    new THREE.Mesh(
      trackGeo(sculptGauntLimbGeometry(0.041, 0.053, neckLen, dna.emaciation, dna.seed + 19)),
      fleshMat
    )
  );
  neckSheath.position.set(0, neckLen * 0.5, 0);
  neckPivot.add(neckSheath);

  for (let c = 0; c < 4; c++) {
    const cy = (c + 0.5) * (neckLen / 4);
    const cSpike = makeShadowed(new THREE.Mesh(spinousGeo, boneMat));
    cSpike.position.set(0, cy, -0.038);
    neckPivot.add(cSpike);
  }
  for (const side of [-1, 1]) {
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.024, -0.01, 0.048),
      new THREE.Vector3(side * 0.042, neckLen * 0.5, 0.025),
      new THREE.Vector3(side * 0.056, neckLen, -0.005),
    ]);
    const cord = makeShadowed(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(cordCurve, 10, 0.008, 6, false)), sinewMat)
    );
    neckPivot.add(cord);
  }

  const headPivot = new THREE.Group();
  headPivot.name = 'Head';
  headPivot.position.set(0, neckLen + 0.055, 0.025);
  neckPivot.add(headPivot);

  const craniumMesh = makeShadowed(
    new THREE.Mesh(trackGeo(sculptCraniumGeometry(dna.seed, dna.asymmetry)), fleshMat)
  );
  headPivot.add(craniumMesh);

  // Rusted iron suture staples + bent gold CPU pins across torn cheek/forehead trauma
  const stapleGeo = trackGeo(new THREE.BoxGeometry(0.015, 0.0032, 0.006));
  for (let s = 0; s < 5; s++) {
    const staple = new THREE.Mesh(stapleGeo, s % 2 === 0 ? ironMat : goldPinMat);
    const sy = -0.052 + s * 0.008;
    const sx = 0.048 + s * 0.005;
    staple.position.set(sx, sy, 0.088 - s * 0.008);
    staple.rotation.set(0.2, 0.55, 0.65);
    headPivot.add(staple);
  }

  // Jammed RAM DIMM Stick protruding from fractured left cranium + gold edge pins
  const ramGroup = new THREE.Group();
  ramGroup.position.set(-0.074, 0.132, 0.015);
  ramGroup.rotation.set(0.16, -0.22, 0.72);
  ramGroup.scale.setScalar(1.16);
  headPivot.add(ramGroup);

  const ramBoard = makeShadowed(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.125, 0.034, 0.0045)), pcbMat));
  ramGroup.add(ramBoard);
  const ramGoldEdge = makeShadowed(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.005, 0.005)), goldPinMat));
  ramGoldEdge.position.set(0, -0.017, 0);
  ramGroup.add(ramGoldEdge);
  const dramChipGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.02, 0.007));
  for (let d = 0; d < 4; d++) {
    const chip = makeShadowed(new THREE.Mesh(dramChipGeo, siliconMat));
    chip.position.set(-0.042 + d * 0.028, 0.002, 0);
    ramGroup.add(chip);
  }

  // Heatsink fin crest protruding from right temple/crown
  const skullFinGeo = trackGeo(new THREE.BoxGeometry(0.004, 0.032, 0.052));
  for (let f = 0; f < 4; f++) {
    const sFin = makeShadowed(new THREE.Mesh(skullFinGeo, heatsinkMat));
    sFin.position.set(0.042 + f * 0.011, 0.138 - f * 0.01, -0.015);
    sFin.rotation.set(-0.15, 0.1, -0.32 - f * 0.06);
    headPivot.add(sFin);
  }

  if (spec.hasBoneSpurs) {
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.075, 0.1, 0.02),
      new THREE.Vector3(-0.145, 0.18, 0.04),
      new THREE.Vector3(-0.17, 0.27, 0.01),
    ]);
    const horn = makeShadowed(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(hornCurve, 12, 0.014, 6, false)), boneMat)
    );
    headPivot.add(horn);
  }

  // Asymmetric Horror Eyes: Right = sunken staring biological eye, Left = cracked PC webcam/sensor lens + red LED
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.017, 18, 14));
  const lidGeo = trackGeo(new THREE.TorusGeometry(0.022, 0.005, 6, 16));

  // Right biological socket eye
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(-0.045, 0.026, 0.068);
  eyeR.rotation.y = -Math.PI * 0.5 + (rng() - 0.5) * 0.08 * dna.asymmetry;
  eyeR.rotation.x = (rng() - 0.5) * 0.06 * dna.asymmetry;
  headPivot.add(eyeR);

  const lidR = new THREE.Mesh(lidGeo, sinewMat);
  lidR.position.set(-0.045, 0.026, 0.076);
  lidR.rotation.y = -0.2;
  lidR.scale.set(1.12, 0.82, 0.85);
  headPivot.add(lidR);

  // Left grafted optical camera/sensor module
  const camGroup = new THREE.Group();
  camGroup.position.set(0.045, 0.026, 0.076);
  camGroup.rotation.y = 0.16;
  headPivot.add(camGroup);

  const camBarrel = makeShadowed(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.023, 0.026, 16)), heatsinkMat)
  );
  camBarrel.rotation.x = Math.PI * 0.5;
  camGroup.add(camBarrel);

  const camAperture = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.028, 14)),
    siliconMat
  );
  camAperture.rotation.x = Math.PI * 0.5;
  camGroup.add(camAperture);

  const camLed = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0042, 8, 8)), ledMat);
  camLed.position.set(0.013, 0.011, 0.012);
  camGroup.add(camLed);

  // Frayed power/data wires trailing from torn cheek/temple into neck
  for (let w = 0; w < 3; w++) {
    const wireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.062, -0.02 - w * 0.012, 0.045),
      new THREE.Vector3(0.086 + w * 0.008, -0.085, 0.025),
      new THREE.Vector3(0.042, -0.155, -0.01),
    ]);
    const wireMesh = makeShadowed(
      new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(wireCurve, 10, 0.0032, 5, false)),
        w === 1 ? cableRedMat : w === 2 ? copperMat : cableBlackMat
      )
    );
    headPivot.add(wireMesh);
  }

  // Pitch-black gaping oral throat cavity
  const cavityGeo = trackGeo(new THREE.SphereGeometry(0.056, 12, 10));
  const cavity = new THREE.Mesh(cavityGeo, innerMouthMat);
  cavity.scale.set(0.9, 0.72, 0.92);
  cavity.position.set(0, -0.072, 0.05);
  headPivot.add(cavity);

  // Upper Long Razor Needle Fangs (18 irregular fangs hanging clearly from maxilla ridge)
  const toothRng = createSeededRng(metrics.toothJitterSeed);
  const toothGeo = trackGeo(new THREE.ConeGeometry(0.0044, 0.046, 6));
  toothGeo.rotateX(Math.PI);

  for (let t = 0; t < 18; t++) {
    const u = (t / 17) * Math.PI * 1.1 - Math.PI * 0.55;
    const tx = Math.sin(u) * 0.045;
    const tz = 0.06 + Math.cos(u) * 0.048;
    const tooth = new THREE.Mesh(toothGeo, boneMat);
    const scaleH = 0.65 + toothRng() * 0.9;
    tooth.position.set(tx, -0.084, tz);
    tooth.scale.set(0.75 + toothRng() * 0.3, scaleH, 0.75);
    tooth.rotation.z = (toothRng() - 0.5) * 0.3;
    tooth.rotation.x = 0.14 + (toothRng() - 0.5) * 0.18;
    headPivot.add(tooth);
  }

  // --- UNHINGED MANDIBLE (JAW) ---
  const jawPivot = new THREE.Group();
  jawPivot.name = 'Jaw';
  jawPivot.position.set(0, -0.042, 0.012);
  headPivot.add(jawPivot);

  const mandibleMesh = makeShadowed(
    new THREE.Mesh(trackGeo(createMandibleGeometry()), fleshMat)
  );
  jawPivot.add(mandibleMesh);

  // Lower Long Razor Needle Fangs (16 irregular fangs erupting upward from mandible arch)
  const lowerToothGeo = trackGeo(new THREE.ConeGeometry(0.004, 0.04, 6));
  for (let t = 0; t < 16; t++) {
    const u = (t / 15) * Math.PI * 1.08 - Math.PI * 0.54;
    const tx = Math.sin(u) * 0.042;
    const tz = 0.056 + Math.cos(u) * 0.046;
    const archY = -0.042 - Math.cos(u) * 0.026;
    const tooth = new THREE.Mesh(lowerToothGeo, boneMat);
    const scaleH = 0.65 + toothRng() * 0.85;
    tooth.position.set(tx, archY + 0.014, tz);
    tooth.scale.set(0.72, scaleH, 0.72);
    tooth.rotation.z = (toothRng() - 0.5) * 0.34;
    tooth.rotation.x = -0.1 + (toothRng() - 0.5) * 0.18;
    jawPivot.add(tooth);
  }

  // Stretched bloody cheek sinew & vertical saliva/tendon strands inside gaping maw
  for (const side of [-1, 1]) {
    const cheekTendonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.046, -0.006, 0.032),
      new THREE.Vector3(side * 0.042, -0.036, 0.048),
      new THREE.Vector3(side * 0.04, -0.06, 0.055),
    ]);
    const cheekTendon = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(cheekTendonCurve, 8, 0.0052, 5, false)),
      sinewMat
    );
    jawPivot.add(cheekTendon);
  }
  for (let s = 0; s < 4; s++) {
    const sx = (s - 1.5) * 0.016;
    const strandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, -0.008, 0.074),
      new THREE.Vector3(sx * 0.8, -0.038, 0.068),
      new THREE.Vector3(sx, -0.068, 0.078),
    ]);
    const strand = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(strandCurve, 6, 0.0022, 4, false)),
      sinewMat
    );
    jawPivot.add(strand);
  }

  // --- ARMS & SICKLE-LENGTH RAZOR CLAWS ---
  const buildArm = (side: -1 | 1, suffix: 'L' | 'R') => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.name = `Shoulder_${suffix}`;
    shoulderPivot.position.set(side * 0.21, 0.012, -0.01);
    spineUpperPivot.add(shoulderPivot);

    const deltGeo = trackGeo(new THREE.SphereGeometry(0.052, 16, 12));
    const delt = makeShadowed(new THREE.Mesh(deltGeo, fleshMat));
    delt.scale.set(0.95, 1.15, 0.88);
    shoulderPivot.add(delt);

    // HDD Spindle / Stepper-Motor Shoulder Actuator Disc bolted into joint
    const servoDisc = makeShadowed(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.018, 16)), heatsinkMat)
    );
    servoDisc.rotation.z = Math.PI * 0.5;
    servoDisc.position.set(side * 0.036, 0.005, 0);
    shoulderPivot.add(servoDisc);

    const upperArmLen = metrics.upperArmLength;
    const upperArm = makeShadowed(
      new THREE.Mesh(
        trackGeo(sculptGauntLimbGeometry(0.043, 0.032, upperArmLen, dna.emaciation, dna.seed + side * 41)),
        fleshMat
      )
    );
    upperArm.position.set(0, -upperArmLen * 0.5, 0);
    shoulderPivot.add(upperArm);

    // Exposed copper wire conduit along upper arm
    const armWireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.028, -0.02, 0.02),
      new THREE.Vector3(side * 0.04, -upperArmLen * 0.5, 0.028),
      new THREE.Vector3(side * 0.022, -upperArmLen + 0.02, 0.015),
    ]);
    const armWire = makeShadowed(
      new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(armWireCurve, 10, 0.0038, 5, false)),
        side === -1 ? cableRedMat : copperMat
      )
    );
    shoulderPivot.add(armWire);

    const elbowPivot = new THREE.Group();
    elbowPivot.name = `Elbow_${suffix}`;
    elbowPivot.position.set(0, -upperArmLen, 0);
    shoulderPivot.add(elbowPivot);

    const elbowKnob = makeShadowed(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.044, 12)), heatsinkMat)
    );
    elbowKnob.rotation.z = Math.PI * 0.5;
    elbowPivot.add(elbowKnob);

    const forearmLen = metrics.forearmLength;
    const forearm = makeShadowed(
      new THREE.Mesh(
        trackGeo(sculptGauntLimbGeometry(0.033, 0.022, forearmLen, dna.emaciation, dna.seed + side * 67)),
        fleshMat
      )
    );
    forearm.position.set(0, -forearmLen * 0.5, 0);
    elbowPivot.add(forearm);

    const wristPivot = new THREE.Group();
    wristPivot.name = `Wrist_${suffix}`;
    wristPivot.position.set(0, -forearmLen, 0);
    elbowPivot.add(wristPivot);

    const palmLen = 0.09 * metrics.fingerScale * 0.72;
    const palmGeo = trackGeo(new THREE.BoxGeometry(0.058, palmLen, 0.022));
    const palm = makeShadowed(new THREE.Mesh(palmGeo, fleshMat));
    palm.position.set(0, -palmLen * 0.5, 0);
    wristPivot.add(palm);

    // Grafted PCB circuit plate on back of palm
    const palmPcb = makeShadowed(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.048, palmLen * 0.72, 0.006)), pcbMat)
    );
    palmPcb.position.set(0, -palmLen * 0.45, -0.013);
    wristPivot.add(palmPcb);

    const fingerOffsets = [
      { x: -side * 0.025, y: -palmLen * 0.45, z: 0.012, len: 0.078, spreadZ: 0.38 * -side },
      { x: -side * 0.021, y: -palmLen, z: 0.004, len: 0.125, spreadZ: 0.14 * -side },
      { x: -side * 0.006, y: -palmLen - 0.006, z: 0.002, len: 0.14, spreadZ: 0.02 * -side },
      { x: side * 0.01, y: -palmLen, z: 0.0, len: 0.128, spreadZ: -0.07 * -side },
      { x: side * 0.023, y: -palmLen * 0.92, z: -0.003, len: 0.1, spreadZ: -0.2 * -side },
    ];

    const fingers: THREE.Group[] = [];
    const phalanx1Geo = trackGeo(new THREE.CylinderGeometry(0.0062, 0.0045, 1, 7));
    const clawTipGeo = trackGeo(new THREE.ConeGeometry(0.0052, 0.072, 6));
    clawTipGeo.rotateX(Math.PI);

    for (let f = 0; f < fingerOffsets.length; f++) {
      const cfg = fingerOffsets[f];
      const fLen = cfg.len * metrics.fingerScale;
      const fingerPivot = new THREE.Group();
      fingerPivot.position.set(cfg.x, cfg.y, cfg.z);
      fingerPivot.rotation.z = cfg.spreadZ;
      wristPivot.add(fingerPivot);

      const seg1 = makeShadowed(new THREE.Mesh(phalanx1Geo, fleshMat));
      seg1.scale.set(1, fLen * 0.55, 1);
      seg1.position.set(0, -fLen * 0.275, 0);
      fingerPivot.add(seg1);

      const seg2Pivot = new THREE.Group();
      seg2Pivot.position.set(0, -fLen * 0.55, 0);
      seg2Pivot.rotation.x = 0.48;
      fingerPivot.add(seg2Pivot);

      const seg2 = makeShadowed(new THREE.Mesh(phalanx1Geo, boneMat));
      seg2.scale.set(0.82, fLen * 0.45, 0.82);
      seg2.position.set(0, -fLen * 0.225, 0);
      seg2Pivot.add(seg2);

      // Alternating gold-pin hardware probes and blackened razor claws
      const claw = makeShadowed(new THREE.Mesh(clawTipGeo, f % 2 === 1 ? goldPinMat : clawMat));
      claw.position.set(0, -fLen * 0.45 - 0.028, 0.01);
      claw.rotation.x = 0.42;
      seg2Pivot.add(claw);

      fingers.push(fingerPivot);
    }

    return { shoulderPivot, elbowPivot, wristPivot, fingers };
  };

  const armL = buildArm(-1, 'L');
  const armR = buildArm(1, 'R');

  // --- LEGS & CLAWED FEET ---
  const buildLeg = (side: -1 | 1, suffix: 'L' | 'R') => {
    const hipPivot = new THREE.Group();
    hipPivot.name = `Hip_${suffix}`;
    hipPivot.position.set(side * 0.095, -0.025, 0);
    pelvisPivot.add(hipPivot);

    const hipCap = makeShadowed(
      new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.068, 14, 12)), fleshMat)
    );
    hipCap.scale.set(0.95, 1.05, 0.92);
    hipPivot.add(hipCap);

    const thighLen = metrics.thighLength;
    const thigh = makeShadowed(
      new THREE.Mesh(
        trackGeo(sculptGauntLimbGeometry(0.066, 0.044, thighLen, dna.emaciation, dna.seed + side * 83)),
        fleshMat
      )
    );
    thigh.position.set(0, -thighLen * 0.5, 0);
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.name = `Knee_${suffix}`;
    kneePivot.position.set(0, -thighLen, 0);
    hipPivot.add(kneePivot);

    const patellaGeo = new THREE.SphereGeometry(0.034, 12, 10);
    setUniformVertexColor(patellaGeo, 0.72, 0.58, 0.54);
    geometriesToDispose.push(patellaGeo);
    const patella = makeShadowed(new THREE.Mesh(patellaGeo, fleshMat));
    patella.scale.set(0.95, 0.9, 0.82);
    patella.position.set(0, 0, 0.014);
    kneePivot.add(patella);

    const shinLen = metrics.shinLength;
    const shin = makeShadowed(
      new THREE.Mesh(
        trackGeo(sculptGauntLimbGeometry(0.042, 0.026, shinLen, dna.emaciation, dna.seed + side * 107)),
        fleshMat
      )
    );
    shin.position.set(0, -shinLen * 0.5, 0);
    kneePivot.add(shin);

    const anklePivot = new THREE.Group();
    anklePivot.name = `Ankle_${suffix}`;
    anklePivot.position.set(0, -shinLen, 0);
    kneePivot.add(anklePivot);

    const footLen = 0.18;
    const footBody = makeShadowed(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.042, footLen)), fleshMat)
    );
    footBody.position.set(0, -0.021, footLen * 0.28);
    anklePivot.add(footBody);

    const toeGeo = trackGeo(new THREE.ConeGeometry(0.0085, 0.075, 6));
    toeGeo.rotateX(Math.PI * 0.5);
    for (let t = 0; t < 4; t++) {
      const tx = (t - 1.5) * 0.019;
      const toe = makeShadowed(new THREE.Mesh(toeGeo, clawMat));
      toe.position.set(tx, -0.032, footLen * 0.9);
      toe.rotation.y = (t - 1.5) * 0.12;
      anklePivot.add(toe);
    }

    return { hipPivot, kneePivot, anklePivot };
  };

  const legL = buildLeg(-1, 'L');
  const legR = buildLeg(1, 'R');

  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const groundLift = -box.min.y;
  const calibratedBasePelvisY = basePelvisY + groundLift;
  pelvisPivot.position.y = calibratedBasePelvisY;

  const triangleCount = countGroupTriangles(root);

  return {
    root,
    pelvisPivot,
    spineLowerPivot,
    spineUpperPivot,
    neckPivot,
    headPivot,
    jawPivot,
    shoulderLPivot: armL.shoulderPivot,
    elbowLPivot: armL.elbowPivot,
    wristLPivot: armL.wristPivot,
    fingersL: armL.fingers,
    shoulderRPivot: armR.shoulderPivot,
    elbowRPivot: armR.elbowPivot,
    wristRPivot: armR.wristPivot,
    fingersR: armR.fingers,
    hipLPivot: legL.hipPivot,
    kneeLPivot: legL.kneePivot,
    ankleLPivot: legL.anklePivot,
    hipRPivot: legR.hipPivot,
    kneeRPivot: legR.kneePivot,
    ankleRPivot: legR.anklePivot,
    fanHubPivot,
    faultLeds: [ledMat],
    metrics,
    basePelvisY: calibratedBasePelvisY,
    triangleCount,
    dispose: () => {
      for (const g of geometriesToDispose) g.dispose();
      for (const m of materialsToDispose) m.dispose();
      textures.dispose();
    },
  };
}
