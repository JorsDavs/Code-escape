// src/sdk/campusWorld.ts
import * as THREE20 from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// src/campus/campusBuilder.ts
import * as THREE3 from "three";

// src/character/dna.ts
var ARCHETYPE_SPECS = {
  stalker: {
    id: "stalker",
    name: "BUG // Kernel Stalker",
    subtitle: "Corrupted PC Husk",
    baseColorHex: "#54504a",
    bruiseColorHex: "#1f2229",
    veinColorHex: "#2e070a",
    boneColorHex: "#948874",
    eyeScleraHex: "#cfc0b9",
    eyeIrisHex: "#0a0202",
    eyeEmissiveHex: "#330606",
    eyeEmissiveIntensity: 0.16,
    baseRoughness: 0.72,
    clearcoatBase: 0.24,
    hasBoneSpurs: false,
    hasShroud: true,
    hasExposedFascia: true,
    defaultDNA: {
      emaciation: 0.88,
      elongation: 0.78,
      jawUnhinge: 0.72,
      wetness: 0.74,
      asymmetry: 0.72
    }
  },
  flayed: {
    id: "flayed",
    name: "BUG // Raw Bus",
    subtitle: "Exposed Hardware Sinew",
    baseColorHex: "#470c0e",
    bruiseColorHex: "#1c0406",
    veinColorHex: "#0e0203",
    boneColorHex: "#ab987d",
    eyeScleraHex: "#d6b6b0",
    eyeIrisHex: "#240202",
    eyeEmissiveHex: "#4a0808",
    eyeEmissiveIntensity: 0.22,
    baseRoughness: 0.42,
    clearcoatBase: 0.62,
    hasBoneSpurs: false,
    hasShroud: false,
    hasExposedFascia: true,
    defaultDNA: {
      emaciation: 0.94,
      elongation: 0.66,
      jawUnhinge: 0.86,
      wetness: 0.94,
      asymmetry: 0.58
    }
  },
  mire: {
    id: "mire",
    name: "BUG // Dead Sector",
    subtitle: "Rusted Mainframe Corpse",
    baseColorHex: "#23221e",
    bruiseColorHex: "#0e100d",
    veinColorHex: "#1c0707",
    boneColorHex: "#877c66",
    eyeScleraHex: "#9c9b8e",
    eyeIrisHex: "#080806",
    eyeEmissiveHex: "#2b3019",
    eyeEmissiveIntensity: 0.14,
    baseRoughness: 0.76,
    clearcoatBase: 0.22,
    hasBoneSpurs: true,
    hasShroud: true,
    hasExposedFascia: false,
    defaultDNA: {
      emaciation: 0.84,
      elongation: 0.88,
      jawUnhinge: 0.64,
      wetness: 0.64,
      asymmetry: 0.86
    }
  }
};
function clamp01(value) {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}
function createSeededRng(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = state + 1831565813 >>> 0;
    let t = Math.imul(state ^ state >>> 15, 1 | state);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function createInitialDNA(archetype = "stalker", seed = 4729) {
  const preset = ARCHETYPE_SPECS[archetype];
  return {
    archetype,
    seed: Math.abs(Math.floor(seed)) || 1,
    ...preset.defaultDNA
  };
}
function computeAnatomyMetrics(rawDNA) {
  const emaciation = clamp01(rawDNA.emaciation);
  const elongation = clamp01(rawDNA.elongation);
  const jawUnhinge = clamp01(rawDNA.jawUnhinge);
  const asymmetry = clamp01(rawDNA.asymmetry);
  const rng = createSeededRng(rawDNA.seed);
  const signA = rng() > 0.5 ? 1 : -1;
  const signB = rng() > 0.5 ? 1 : -1;
  const neckLength = 0.16 + elongation * 0.14;
  const torsoHeight = 0.53 + elongation * 0.08;
  const upperArmLength = 0.37 + elongation * 0.21;
  const forearmLength = 0.38 + elongation * 0.26;
  const fingerScale = 1.15 + elongation * 0.95;
  const thighLength = 0.45 + elongation * 0.13;
  const shinLength = 0.46 + elongation * 0.16;
  const ribHollowDepth = 0.018 + emaciation * 0.032;
  const jawDropAngleRad = 0.16 + jawUnhinge * 0.54;
  const jawStretchY = 1 + jawUnhinge * 0.34;
  const hunchForwardRad = 0.28 + emaciation * 0.24 + asymmetry * 0.16;
  const shoulderAsymmetryRad = signA * (0.08 + asymmetry * 0.24);
  const headTiltRad = signB * (0.14 + asymmetry * 0.36);
  const legHeight = thighLength + shinLength;
  const craniumHeight = 0.27;
  const totalHeightMeters = Number(
    (legHeight + torsoHeight + neckLength + craniumHeight - hunchForwardRad * 0.22).toFixed(2)
  );
  const spec = ARCHETYPE_SPECS[rawDNA.archetype];
  const baseTris = 24200;
  const extraTris = (spec.hasBoneSpurs ? 1850 : 0) + (spec.hasShroud ? 1200 : 0) + (spec.hasExposedFascia ? 1600 : 0);
  return {
    totalHeightMeters,
    neckLength,
    torsoHeight,
    upperArmLength,
    forearmLength,
    fingerScale,
    thighLength,
    shinLength,
    ribHollowDepth,
    jawDropAngleRad,
    jawStretchY,
    hunchForwardRad,
    shoulderAsymmetryRad,
    headTiltRad,
    toothJitterSeed: Math.floor(rng() * 1e5),
    estimatedTriangles: baseTris + extraTris
  };
}

// src/utils/meshBatcher.ts
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
function mergeStaticMeshesByMaterial(root, skipObjects, trackGeo, options) {
  root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMat = new THREE.Matrix4();
  const allowNoDepthTransparent = options?.includeTransparentDepthWriteFalse ?? false;
  const buckets = /* @__PURE__ */ new Map();
  const toRemove = [];
  const visit = (obj) => {
    if (obj !== root && skipObjects.has(obj)) return;
    if (!obj.visible) return;
    if (obj instanceof THREE.Mesh && !(obj instanceof THREE.InstancedMesh) && obj.children.length === 0 && !Array.isArray(obj.material) && obj.geometry) {
      const mat = obj.material;
      if (mat.transparent && !(allowNoDepthTransparent && mat.depthWrite === false)) {
        return;
      }
      const baseGeo = obj.geometry;
      const nonIndexed = baseGeo.index ? baseGeo.toNonIndexed() : baseGeo.clone();
      const attrNames = Object.keys(nonIndexed.attributes).sort();
      const attrKey = attrNames.join(",");
      if (!attrKey.includes("position") || !attrKey.includes("normal")) {
        nonIndexed.dispose();
        return;
      }
      relMat.multiplyMatrices(invRoot, obj.matrixWorld);
      nonIndexed.applyMatrix4(relMat);
      const key = `${mat.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}|${obj.renderOrder}|${attrKey}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          material: mat,
          castShadow: obj.castShadow,
          receiveShadow: obj.receiveShadow,
          renderOrder: obj.renderOrder,
          geometries: []
        };
        buckets.set(key, bucket);
      }
      bucket.geometries.push(nonIndexed);
      toRemove.push({ mesh: obj, key });
      return;
    }
    const children = obj.children;
    for (let i = 0; i < children.length; i++) {
      visit(children[i]);
    }
  };
  visit(root);
  if (toRemove.length === 0) return;
  const mergedMeshes = [];
  const mergedKeys = /* @__PURE__ */ new Set();
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.geometries.length < 2) {
      bucket.geometries[0].dispose();
      continue;
    }
    const merged = mergeGeometries(bucket.geometries, false);
    for (let i = 0; i < bucket.geometries.length; i++) {
      bucket.geometries[i].dispose();
    }
    if (!merged) continue;
    merged.computeBoundingSphere();
    trackGeo(merged);
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    mesh.renderOrder = bucket.renderOrder;
    mergedMeshes.push(mesh);
    mergedKeys.add(key);
  }
  for (let i = 0; i < toRemove.length; i++) {
    const entry = toRemove[i];
    if (mergedKeys.has(entry.key) && entry.mesh.parent) {
      entry.mesh.parent.remove(entry.mesh);
    }
  }
  for (let i = 0; i < mergedMeshes.length; i++) {
    root.add(mergedMeshes[i]);
  }
}

// src/campusBuildings/campusBuildingLayout.ts
var EXTRA_CAMPUS_LOTS = [
  // --- PAGE 1: WEST MAIN ROAD & INNER ACCESS ROAD (facing East +X, rotY = +PI/2) ---
  {
    key: "classroom-south",
    label: "Classroom (Gate West)",
    x: -33,
    z: 305,
    rotY: Math.PI * 0.5,
    width: 13,
    depth: 7.6,
    floors: 1,
    doorX: 0,
    openDoor: true
  },
  {
    key: "annex",
    label: "Annex Building",
    x: -33,
    z: 281.5,
    rotY: Math.PI * 0.5,
    width: 22,
    depth: 8.6,
    floors: 1,
    doorX: 2.05
  },
  {
    key: "student-center",
    label: "Student Center",
    x: -33,
    z: 256,
    rotY: Math.PI * 0.5,
    width: 18,
    depth: 8.2,
    floors: 1,
    doorX: 0
  },
  {
    key: "classroom-row",
    label: "Classroom (Rice Field North)",
    x: -31.5,
    z: 229,
    rotY: Math.PI * 0.5,
    width: 22,
    depth: 8.2,
    floors: 1,
    doorX: 0,
    openDoor: true
  },
  // --- PAGE 2: NORTH OF RIVER & BRIDGE ---
  {
    key: "classroom-2f",
    label: "Classroom Building (2F)",
    x: -19.5,
    z: 173,
    rotY: Math.PI * 0.5,
    width: 17,
    depth: 8.2,
    floors: 2,
    doorX: 0,
    openDoor: true
  },
  {
    key: "sciencelab",
    label: "Science Lab Building",
    x: -19.5,
    z: 150,
    rotY: Math.PI * 0.5,
    width: 20,
    depth: 8.8,
    floors: 2,
    doorX: 0
  },
  {
    key: "abe",
    label: "ABE Building",
    x: 19.5,
    z: 156,
    rotY: -Math.PI * 0.5,
    width: 19,
    depth: 8.6,
    floors: 2,
    doorX: 0
  },
  // --- PAGE 3: ACADEMIC CORRIDOR SOUTH OF ROUNDABOUT ---
  {
    key: "ccit",
    label: "CCIT Building",
    x: -19.5,
    z: 126,
    rotY: Math.PI * 0.5,
    width: 19,
    depth: 9.2,
    floors: 2,
    doorX: -2.5
  },
  {
    key: "blue-bldg",
    label: "Blue Building",
    x: -19.5,
    z: 95,
    rotY: Math.PI * 0.5,
    width: 21,
    depth: 8.8,
    floors: 2,
    doorX: 0
  },
  {
    key: "function-hall",
    label: "Function Hall",
    x: -19.5,
    z: 67.5,
    rotY: Math.PI * 0.5,
    width: 18,
    depth: 8.6,
    floors: 2,
    doorX: 0
  },
  {
    key: "yellow-bldg",
    label: "Yellow Building",
    x: 19.5,
    z: 113,
    rotY: -Math.PI * 0.5,
    width: 21,
    depth: 8.4,
    floors: 2,
    doorX: 1.25
  },
  {
    key: "old-library",
    label: "Old Library",
    x: 19.5,
    z: 70,
    rotY: -Math.PI * 0.5,
    width: 19,
    depth: 8.5,
    floors: 2,
    doorX: 0
  },
  // --- PAGE 4: ROW ACROSS INNER CROSS ROAD (Z = -31.5, facing South +Z, rotY = 0) ---
  {
    key: "library",
    label: "General Library",
    x: -26.5,
    z: -31.5,
    rotY: 0,
    width: 23,
    depth: 9.2,
    floors: 1,
    doorX: 0
  },
  {
    key: "registrar",
    label: "Registration Office",
    x: 0,
    z: -31.5,
    rotY: 0,
    width: 24,
    depth: 9,
    floors: 1,
    doorX: 0
  },
  {
    key: "cit",
    label: "CIT Building",
    x: 24.5,
    z: -31.5,
    rotY: 0,
    width: 20,
    depth: 8.8,
    floors: 2,
    doorX: 0
  },
  // --- PAGE 4: CENTER ATHLETIC SPINE (Bleacher & B-Court -> Field -> Gymnasium) ---
  {
    key: "bcourt-bleacher",
    label: "B-Court & Bleachers",
    x: 0,
    z: -53,
    rotY: 0,
    width: 24,
    depth: 20,
    floors: 1,
    doorX: 0,
    openAir: true
  },
  {
    key: "gymnasium",
    label: "DEBESMSCAT Gymnasium",
    x: 0,
    z: -97,
    rotY: 0,
    width: 28,
    depth: 13.5,
    floors: 1,
    doorX: 0,
    openDoor: true
  },
  // --- PAGE 4: WEST INNER WING (facing West -X toward West Loop Road, rotY = -PI/2) ---
  {
    key: "nstp",
    label: "NSTP Building",
    x: -41,
    z: -58,
    rotY: -Math.PI * 0.5,
    width: 16,
    depth: 8,
    floors: 1,
    doorX: 0,
    openDoor: true
  },
  {
    key: "hostel",
    label: "Campus Hostel",
    x: -70,
    z: -22,
    rotY: Math.PI * 0.5,
    width: 17,
    depth: 8.6,
    floors: 2,
    doorX: 0
  },
  {
    key: "clinic",
    label: "Campus Clinic",
    x: -70,
    z: -68,
    rotY: Math.PI * 0.5,
    width: 15,
    depth: 8.2,
    floors: 1,
    doorX: 0
  },
  // --- PAGE 4: EAST INNER WING (facing East +X toward East Loop Road, rotY = +PI/2) ---
  {
    key: "computer-lab",
    label: "Computer Lab",
    x: 40.5,
    z: -57.5,
    rotY: Math.PI * 0.5,
    width: 28,
    depth: 13.8,
    floors: 1,
    doorX: 0
  },
  {
    key: "foodtech",
    label: "Foodtech Building",
    x: 40.5,
    z: -87,
    rotY: Math.PI * 0.5,
    width: 21,
    depth: 8.8,
    floors: 1,
    doorX: 7.65
  },
  {
    key: "classroom-east",
    label: "Classroom (East Wing)",
    x: 70,
    z: -20,
    rotY: -Math.PI * 0.5,
    width: 15,
    depth: 8,
    floors: 1,
    doorX: 0,
    openDoor: true
  },
  {
    key: "engineering",
    label: "College of Engineering",
    x: 70,
    z: -54,
    rotY: -Math.PI * 0.5,
    width: 22,
    depth: 8.8,
    floors: 1,
    doorX: 6.2
  },
  {
    key: "graduate-school",
    label: "Graduate School",
    x: 70,
    z: -90,
    rotY: -Math.PI * 0.5,
    width: 19,
    depth: 8.8,
    floors: 2,
    doorX: 0
  },
  // --- PAGE 4: NORTH APEX (East beside Education COE, matching Fourth Page) ---
  {
    key: "classroom-educ",
    label: "Classroom (North Apex)",
    x: 15.6,
    z: -126.5,
    rotY: 0,
    width: 16,
    depth: 8.4,
    floors: 1,
    doorX: 0,
    openDoor: true
  }
];
function localToWorldPoint(lot, lx, lz) {
  const c = Math.cos(lot.rotY);
  const s = Math.sin(lot.rotY);
  return [lot.x + lx * c + lz * s, lot.z - lx * s + lz * c];
}
function worldToLocalPoint(lot, wx, wz) {
  const dx = wx - lot.x;
  const dz = wz - lot.z;
  const c = Math.cos(lot.rotY);
  const s = Math.sin(lot.rotY);
  return [dx * c - dz * s, dx * s + dz * c];
}
function addLocalBoxCollider(out, lot, suffix, minLx, maxLx, minLz, maxLz, floor = 0) {
  const [ax, az] = localToWorldPoint(lot, minLx, minLz);
  const [bx, bz] = localToWorldPoint(lot, maxLx, maxLz);
  out.push({
    id: `extra-${lot.key}-${suffix}`,
    floor,
    minX: Math.min(ax, bx),
    maxX: Math.max(ax, bx),
    minZ: Math.min(az, bz),
    maxZ: Math.max(az, bz)
  });
}
function makeFiveRoomPlan(cfg) {
  const [d0, d1] = cfg.frontDividersX;
  const bd = cfg.backDividerX;
  return {
    minX: cfg.minX,
    maxX: cfg.maxX,
    backZ: cfg.backZ,
    frontZ: cfg.frontZ,
    hallBackZ: cfg.hallBackZ,
    hallFrontZ: cfg.hallFrontZ,
    frontDividersX: [d0, d1],
    backDividerX: bd,
    rooms: [
      {
        id: cfg.frontLeft.id,
        label: cfg.frontLeft.label,
        plaqueTitle: cfg.frontLeft.title,
        plaqueSub: cfg.frontLeft.sub,
        kind: cfg.frontLeft.kind,
        minX: cfg.minX,
        maxX: d0,
        minZ: cfg.hallFrontZ,
        maxZ: cfg.frontZ,
        doorX: (cfg.minX + d0) * 0.5,
        doorW: 1.65,
        wallEdge: "front-to-hall"
      },
      {
        id: cfg.frontCenter.id,
        label: cfg.frontCenter.label,
        plaqueTitle: cfg.frontCenter.title,
        plaqueSub: cfg.frontCenter.sub,
        kind: cfg.frontCenter.kind,
        minX: d0,
        maxX: d1,
        minZ: cfg.hallFrontZ,
        maxZ: cfg.frontZ,
        doorX: cfg.entryPos === "center" ? cfg.entryDoorX : (d0 + d1) * 0.5,
        doorW: cfg.entryPos === "center" ? 1.85 : 1.65,
        wallEdge: cfg.entryPos === "center" ? "front-entry" : "front-to-hall"
      },
      {
        id: cfg.frontRight.id,
        label: cfg.frontRight.label,
        plaqueTitle: cfg.frontRight.title,
        plaqueSub: cfg.frontRight.sub,
        kind: cfg.frontRight.kind,
        minX: d1,
        maxX: cfg.maxX,
        minZ: cfg.hallFrontZ,
        maxZ: cfg.frontZ,
        doorX: cfg.entryPos === "right" ? cfg.entryDoorX : (d1 + cfg.maxX) * 0.5,
        doorW: cfg.entryPos === "right" ? 1.85 : 1.65,
        wallEdge: cfg.entryPos === "right" ? "front-entry" : "front-to-hall"
      },
      {
        id: cfg.backLeft.id,
        label: cfg.backLeft.label,
        plaqueTitle: cfg.backLeft.title,
        plaqueSub: cfg.backLeft.sub,
        kind: cfg.backLeft.kind,
        minX: cfg.minX,
        maxX: bd,
        minZ: cfg.backZ,
        maxZ: cfg.hallBackZ,
        doorX: (cfg.minX + bd) * 0.5,
        doorW: 1.75,
        wallEdge: "hall-to-back"
      },
      {
        id: cfg.backRight.id,
        label: cfg.backRight.label,
        plaqueTitle: cfg.backRight.title,
        plaqueSub: cfg.backRight.sub,
        kind: cfg.backRight.kind,
        minX: bd,
        maxX: cfg.maxX,
        minZ: cfg.backZ,
        maxZ: cfg.hallBackZ,
        doorX: (bd + cfg.maxX) * 0.5,
        doorW: 1.75,
        wallEdge: "hall-to-back"
      }
    ]
  };
}
var FIVE_ROOM_BUILDING_PLANS = {
  ccit: makeFiveRoomPlan({
    minX: -9.2,
    maxX: 4.2,
    backZ: -4.2,
    frontZ: 3.4,
    hallBackZ: -1.3,
    hallFrontZ: 0.25,
    frontDividersX: [-4.8, -0.2],
    backDividerX: -2.5,
    entryPos: "center",
    entryDoorX: -2.5,
    frontLeft: { id: "r1", label: "IT Faculty Office", title: "IT FACULTY", sub: "FACULTY OFFICE", kind: "office" },
    frontCenter: { id: "r2", label: "CCIT Lobby", title: "CCIT LOBBY", sub: "DEAN & INFO DESK", kind: "office" },
    frontRight: { id: "r3", label: "Multimedia Studio", title: "MULTIMEDIA", sub: "EDITING & GRAPHICS", kind: "lab" },
    backLeft: { id: "r4", label: "Networking Lab", title: "NETWORK LAB", sub: "CISCO & SERVERS", kind: "lab" },
    backRight: { id: "r5", label: "Capstone Dev Room", title: "CAPSTONE RM", sub: "SOFTWARE DEV", kind: "lab" }
  }),
  cit: makeFiveRoomPlan({
    minX: -9.8,
    maxX: 9.8,
    backZ: -4.05,
    frontZ: 3.15,
    hallBackZ: -1.3,
    hallFrontZ: 0.2,
    frontDividersX: [-2.6, 2.6],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Electronics Lab", title: "ELECTRONICS", sub: "CIRCUIT WORKBENCH", kind: "lab" },
    frontCenter: { id: "r2", label: "CIT Admin Lobby", title: "CIT OFFICE", sub: "DEAN & RECORDS", kind: "office" },
    frontRight: { id: "r3", label: "CAD & Drafting Room", title: "CAD ROOM", sub: "TECH DRAWING", kind: "lab" },
    backLeft: { id: "r4", label: "Industrial Tech Shop", title: "TECH SHOP", sub: "WORKSHOP TOOLS", kind: "lab" },
    backRight: { id: "r5", label: "Mechatronics Room", title: "MECHATRONICS", sub: "AUTOMATION LECTURE", kind: "classroom" }
  }),
  foodtech: makeFiveRoomPlan({
    minX: -5.5,
    maxX: 10.3,
    backZ: -4.2,
    frontZ: 3.4,
    hallBackZ: -1.3,
    hallFrontZ: 0.25,
    frontDividersX: [-0.2, 5.2],
    backDividerX: 2.4,
    entryPos: "right",
    entryDoorX: 7.65,
    frontLeft: { id: "r1", label: "Bakery & Pastry Lab", title: "BAKERY LAB", sub: "PASTRY & OVENS", kind: "kitchen" },
    frontCenter: { id: "r2", label: "Sensory & Dining Hall", title: "DINING HALL", sub: "FOOD SERVICE", kind: "kitchen" },
    frontRight: { id: "r3", label: "Foodtech Reception", title: "RECEPTION", sub: "FOOD SERVICE OFFICE", kind: "office" },
    backLeft: { id: "r4", label: "Culinary Kitchen", title: "CULINARY LAB", sub: "HOT KITCHEN PREP", kind: "kitchen" },
    backRight: { id: "r5", label: "Pantry & Cold Storage", title: "PANTRY ROOM", sub: "DRY & COLD STORAGE", kind: "storage" }
  }),
  "function-hall": makeFiveRoomPlan({
    minX: -8.7,
    maxX: 8.7,
    backZ: -3.95,
    frontZ: 3.25,
    hallBackZ: -1.3,
    hallFrontZ: 0.25,
    frontDividersX: [-2.5, 2.5],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "VIP & Speaker Lounge", title: "VIP LOUNGE", sub: "GUEST WAITING", kind: "office" },
    frontCenter: { id: "r2", label: "Function Hall Foyer", title: "MAIN FOYER", sub: "EVENTS REGISTRATION", kind: "office" },
    frontRight: { id: "r3", label: "AV & Sound Control", title: "AV CONTROL", sub: "AUDIO & LIGHTING", kind: "lab" },
    backLeft: { id: "r4", label: "Main Banquet & Stage", title: "STAGE HALL", sub: "ASSEMBLY PAVILION", kind: "stage" },
    backRight: { id: "r5", label: "Events Prep & Catering", title: "PREP ROOM", sub: "BANQUET & STORAGE", kind: "storage" }
  }),
  engineering: makeFiveRoomPlan({
    minX: -10.8,
    maxX: 10.8,
    backZ: -4.15,
    frontZ: 3.45,
    hallBackZ: -1.3,
    hallFrontZ: 0.25,
    frontDividersX: [-3.4, 3.8],
    backDividerX: 0,
    entryPos: "right",
    entryDoorX: 6.2,
    frontLeft: { id: "r1", label: "Dean's Office", title: "DEAN OFFICE", sub: "ENGINEERING ADMIN", kind: "office" },
    frontCenter: { id: "r2", label: "Drafting Studio", title: "DRAFTING RM", sub: "BLUEPRINTS & PLATES", kind: "lab" },
    frontRight: { id: "r3", label: "Engineering Lobby", title: "COE LOBBY", sub: "STUDENT COUNTER", kind: "office" },
    backLeft: { id: "r4", label: "Civil & Surveying Lab", title: "SURVEYING", sub: "CIVIL ENGINEERING", kind: "lab" },
    backRight: { id: "r5", label: "AutoCAD & Materials Lab", title: "AUTOCAD LAB", sub: "MATERIALS TESTING", kind: "lab" }
  }),
  library: makeFiveRoomPlan({
    minX: -11.2,
    maxX: 11.2,
    backZ: -4.35,
    frontZ: 3.45,
    hallBackZ: -1.35,
    hallFrontZ: 0.25,
    frontDividersX: [-2.8, 2.8],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Periodicals & Serials", title: "PERIODICALS", sub: "JOURNALS & MAGAZINES", kind: "library" },
    frontCenter: { id: "r2", label: "Circulation Desk", title: "CIRCULATION", sub: "CHECK-IN & BAGGAGE", kind: "office" },
    frontRight: { id: "r3", label: "E-Library & OPAC", title: "E-LIBRARY", sub: "DIGITAL CATALOG", kind: "lab" },
    backLeft: { id: "r4", label: "General Book Stacks", title: "BOOK STACKS", sub: "READING COLLECTION", kind: "library" },
    backRight: { id: "r5", label: "Reference & Archives", title: "REFERENCE", sub: "THESES & ARCHIVES", kind: "library" }
  }),
  "old-library": makeFiveRoomPlan({
    minX: -9.3,
    maxX: 9.3,
    backZ: -4.05,
    frontZ: 3.15,
    hallBackZ: -1.3,
    hallFrontZ: 0.2,
    frontDividersX: [-2.5, 2.5],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Filipiniana Section", title: "FILIPINIANA", sub: "HERITAGE BOOKS", kind: "library" },
    frontCenter: { id: "r2", label: "Heritage Lobby", title: "ARCHIVE DESK", sub: "OLD LIBRARY HALL", kind: "office" },
    frontRight: { id: "r3", label: "Capstone & Theses Rm", title: "THESIS ROOM", sub: "BOUND RESEARCH", kind: "library" },
    backLeft: { id: "r4", label: "Quiet Study Room A", title: "STUDY RM A", sub: "READING TABLES", kind: "classroom" },
    backRight: { id: "r5", label: "Quiet Study Room B", title: "STUDY RM B", sub: "GROUP STUDY", kind: "classroom" }
  }),
  "yellow-bldg": makeFiveRoomPlan({
    minX: -10.3,
    maxX: 10.3,
    backZ: -3.9,
    frontZ: 2.9,
    hallBackZ: -1.35,
    hallFrontZ: 0.1,
    frontDividersX: [-1.3, 3.8],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 1.25,
    frontLeft: { id: "r1", label: "Classroom 101", title: "ROOM 101", sub: "LECTURE ROOM", kind: "classroom" },
    frontCenter: { id: "r2", label: "Yellow Bldg Lobby", title: "MAIN ENTRY", sub: "YELLOW BUILDING", kind: "office" },
    frontRight: { id: "r3", label: "Classroom 102", title: "ROOM 102", sub: "LECTURE ROOM", kind: "classroom" },
    backLeft: { id: "r4", label: "Classroom 103", title: "ROOM 103", sub: "SEMINAR CLASS", kind: "classroom" },
    backRight: { id: "r5", label: "Faculty Workroom", title: "FACULTY RM", sub: "INSTRUCTOR DESKS", kind: "office" }
  }),
  "student-center": makeFiveRoomPlan({
    minX: -8.6,
    maxX: 8.6,
    backZ: -3.8,
    frontZ: 2.9,
    hallBackZ: -1.3,
    hallFrontZ: 0.15,
    frontDividersX: [-2.6, 2.6],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Student Council Office", title: "SSC OFFICE", sub: "STUDENT GOVT", kind: "office" },
    frontCenter: { id: "r2", label: "Student Lounge", title: "MAIN LOUNGE", sub: "STUDENT CENTER", kind: "office" },
    frontRight: { id: "r3", label: "Clubs & Orgs Room", title: "ORGS ROOM", sub: "CAMPUS CLUBS", kind: "classroom" },
    backLeft: { id: "r4", label: "Activity & Study Hall", title: "STUDY HALL", sub: "GROUP WORK", kind: "classroom" },
    backRight: { id: "r5", label: "Supply & Locker Room", title: "SUPPLY RM", sub: "EVENTS GEAR", kind: "storage" }
  }),
  sciencelab: makeFiveRoomPlan({
    minX: -8.2,
    maxX: 8.2,
    backZ: -4.05,
    frontZ: 3.15,
    hallBackZ: -1.3,
    hallFrontZ: 0.2,
    frontDividersX: [-2.4, 2.4],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Chemistry Lab", title: "CHEMISTRY", sub: "WET LAB BENCHES", kind: "lab" },
    frontCenter: { id: "r2", label: "Science Lab Reception", title: "LAB OFFICE", sub: "SAFETY & LOGBOOK", kind: "office" },
    frontRight: { id: "r3", label: "Biology Lab", title: "BIOLOGY LAB", sub: "MICROSCOPY", kind: "lab" },
    backLeft: { id: "r4", label: "Physics Lab", title: "PHYSICS LAB", sub: "OPTICS & MECHANICS", kind: "lab" },
    backRight: { id: "r5", label: "Apparatus & Stockroom", title: "STOCKROOM", sub: "REAGENTS & GLASSWARE", kind: "storage" }
  }),
  registrar: makeFiveRoomPlan({
    minX: -11.8,
    maxX: 11.8,
    backZ: -4,
    frontZ: 3,
    hallBackZ: -1.3,
    hallFrontZ: 0.2,
    frontDividersX: [-2.8, 2.8],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Admissions & Enrollment", title: "ADMISSIONS", sub: "ENROLLMENT COUNTER", kind: "office" },
    frontCenter: { id: "r2", label: "Transactions Lobby", title: "TRANSACTIONS", sub: "STUDENT QUEUE", kind: "office" },
    frontRight: { id: "r3", label: "Assessment & Windows", title: "ASSESSMENT", sub: "CLEARANCE & FEES", kind: "office" },
    backLeft: { id: "r4", label: "Student Records Vault", title: "RECORDS VAULT", sub: "TRANSCRIPTS & FILES", kind: "storage" },
    backRight: { id: "r5", label: "University Registrar", title: "REGISTRAR", sub: "CHIEF REGISTRAR", kind: "office" }
  }),
  "blue-bldg": makeFiveRoomPlan({
    minX: -10.3,
    maxX: 10.3,
    backZ: -4.05,
    frontZ: 3.15,
    hallBackZ: -1.3,
    hallFrontZ: 0.2,
    frontDividersX: [-2.6, 2.6],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Lecture Room A", title: "ROOM A", sub: "GEN-ED LECTURE", kind: "classroom" },
    frontCenter: { id: "r2", label: "Blue Bldg Lobby", title: "MAIN LOBBY", sub: "BLUE BUILDING", kind: "office" },
    frontRight: { id: "r3", label: "Lecture Room B", title: "ROOM B", sub: "GEN-ED LECTURE", kind: "classroom" },
    backLeft: { id: "r4", label: "Seminar Hall", title: "SEMINAR RM", sub: "AUDIO-VISUAL CLASS", kind: "classroom" },
    backRight: { id: "r5", label: "Department Office", title: "DEPT OFFICE", sub: "FACULTY & ADMIN", kind: "office" }
  }),
  annex: makeFiveRoomPlan({
    minX: -11.3,
    maxX: 11.1,
    backZ: -4.1,
    frontZ: 2.5,
    hallBackZ: -1.5,
    hallFrontZ: -0.05,
    frontDividersX: [-0.4, 4.6],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 2.05,
    frontLeft: { id: "r1", label: "Lecture Room 1", title: "LECTURE RM 1", sub: "ANNEX WEST WING", kind: "classroom" },
    frontCenter: { id: "r2", label: "Annex Lobby (Rm 2)", title: "ANNEX LOBBY", sub: "LECTURE RM 2 ENTRY", kind: "office" },
    frontRight: { id: "r3", label: "Lecture Room 3", title: "LECTURE RM 3", sub: "ANNEX EAST WING", kind: "classroom" },
    backLeft: { id: "r4", label: "Tutorial & Study Hall", title: "STUDY HALL", sub: "GROUP LEARNING", kind: "classroom" },
    backRight: { id: "r5", label: "Annex Faculty Office", title: "FACULTY RM", sub: "INSTRUCTOR OFFICE", kind: "office" }
  }),
  abe: makeFiveRoomPlan({
    minX: -9.3,
    maxX: 9.3,
    backZ: -3.95,
    frontZ: 3.05,
    hallBackZ: -1.3,
    hallFrontZ: 0.15,
    frontDividersX: [-2.5, 2.5],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Hydraulics Lab", title: "HYDRAULICS", sub: "IRRIGATION SYSTEMS", kind: "lab" },
    frontCenter: { id: "r2", label: "ABE Main Lobby", title: "ABE LOBBY", sub: "BIOSYSTEMS ENG.", kind: "office" },
    frontRight: { id: "r3", label: "Farm Machinery Lab", title: "FARM POWER", sub: "AGRI MACHINERY", kind: "lab" },
    backLeft: { id: "r4", label: "Surveying & CAD Room", title: "ABE CAD RM", sub: "FARM STRUCTURES", kind: "classroom" },
    backRight: { id: "r5", label: "ABE Faculty Office", title: "ABE FACULTY", sub: "DEPARTMENT HEAD", kind: "office" }
  }),
  hostel: makeFiveRoomPlan({
    minX: -8.3,
    maxX: 8.3,
    backZ: -4,
    frontZ: 3.2,
    hallBackZ: -1.3,
    hallFrontZ: 0.2,
    frontDividersX: [-2.4, 2.4],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Guest Suite 101", title: "SUITE 101", sub: "DOUBLE BEDROOM", kind: "dorm" },
    frontCenter: { id: "r2", label: "Hostel Front Desk", title: "FRONT DESK", sub: "CHECK-IN & LOUNGE", kind: "office" },
    frontRight: { id: "r3", label: "Guest Suite 102", title: "SUITE 102", sub: "DOUBLE BEDROOM", kind: "dorm" },
    backLeft: { id: "r4", label: "Guest Dorm 103", title: "DORM 103", sub: "VISITOR QUARTERS", kind: "dorm" },
    backRight: { id: "r5", label: "Hostel Dining & Pantry", title: "DINING RM", sub: "BREAKFAST NOOK", kind: "kitchen" }
  }),
  clinic: makeFiveRoomPlan({
    minX: -7.3,
    maxX: 7.3,
    backZ: -3.8,
    frontZ: 3,
    hallBackZ: -1.3,
    hallFrontZ: 0.15,
    frontDividersX: [-2.2, 2.2],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Consultation Room", title: "DOCTOR RM", sub: "MEDICAL CHECKUP", kind: "clinic" },
    frontCenter: { id: "r2", label: "Triage & Nurse Desk", title: "TRIAGE DESK", sub: "CLINIC RECEPTION", kind: "office" },
    frontRight: { id: "r3", label: "Dental Clinic", title: "DENTAL RM", sub: "DENTAL CARE", kind: "clinic" },
    backLeft: { id: "r4", label: "Treatment & Ward", title: "PATIENT WARD", sub: "OBSERVATION BEDS", kind: "clinic" },
    backRight: { id: "r5", label: "Pharmacy & Records", title: "PHARMACY", sub: "MEDICINE DISPENSARY", kind: "storage" }
  }),
  "graduate-school": makeFiveRoomPlan({
    minX: -9.3,
    maxX: 9.3,
    backZ: -4,
    frontZ: 3.2,
    hallBackZ: -1.3,
    hallFrontZ: 0.2,
    frontDividersX: [-2.5, 2.5],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Thesis Defense Room", title: "DEFENSE RM", sub: "PANEL CONFERENCE", kind: "classroom" },
    frontCenter: { id: "r2", label: "Grad School Lobby", title: "GRAD LOBBY", sub: "ADVANCED STUDIES", kind: "office" },
    frontRight: { id: "r3", label: "Grad Dean Office", title: "DEAN OFFICE", sub: "GRADUATE ADMIN", kind: "office" },
    backLeft: { id: "r4", label: "Seminar Hall A", title: "SEMINAR A", sub: "MASTERS & PHD", kind: "classroom" },
    backRight: { id: "r5", label: "Research Library", title: "RESEARCH LIB", sub: "THESES ARCHIVE", kind: "library" }
  }),
  nstp: makeFiveRoomPlan({
    minX: -7.7,
    maxX: 7.7,
    backZ: -3.7,
    frontZ: 2.9,
    hallBackZ: -1.25,
    hallFrontZ: 0.15,
    frontDividersX: [-2.4, 2.4],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "ROTC HQ", title: "ROTC HQ", sub: "CADET TRAINING", kind: "office" },
    frontCenter: { id: "r2", label: "NSTP Command Lobby", title: "NSTP OFFICE", sub: "CWTS & LTS DESK", kind: "office" },
    frontRight: { id: "r3", label: "DRRM Training Room", title: "DRRM ROOM", sub: "FIRST AID & RESCUE", kind: "clinic" },
    backLeft: { id: "r4", label: "Civic Lecture Room", title: "CWTS HALL", sub: "CIVIC WELFARE", kind: "classroom" },
    backRight: { id: "r5", label: "Gear & Supply Room", title: "ARMORY/GEAR", sub: "DRILL EQUIPMENT", kind: "storage" }
  }),
  "classroom-south": makeFiveRoomPlan({
    minX: -6.9,
    maxX: 6.9,
    backZ: -3.45,
    frontZ: 2.75,
    hallBackZ: -1.2,
    hallFrontZ: 0.1,
    frontDividersX: [-2.2, 2.2],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Room G-101", title: "RM G-101", sub: "FIRST YEAR CLASS", kind: "classroom" },
    frontCenter: { id: "r2", label: "Classroom Hallway", title: "ENTRY HALL", sub: "GATE WEST WING", kind: "office" },
    frontRight: { id: "r3", label: "Room G-102", title: "RM G-102", sub: "LECTURE ROOM", kind: "classroom" },
    backLeft: { id: "r4", label: "Room G-103", title: "RM G-103", sub: "GEN-ED LECTURE", kind: "classroom" },
    backRight: { id: "r5", label: "Faculty Nook", title: "FACULTY RM", sub: "CLASSROOM ANNEX", kind: "office" }
  }),
  "classroom-row": makeFiveRoomPlan({
    minX: -10.6,
    maxX: 10.6,
    backZ: -3.8,
    frontZ: 2.9,
    hallBackZ: -1.3,
    hallFrontZ: 0.15,
    frontDividersX: [-3.4, 3.4],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Classroom A", title: "CLASSROOM A", sub: "LECTURE BLOCK", kind: "classroom" },
    frontCenter: { id: "r2", label: "Center Corridor", title: "CORRIDOR", sub: "CLASSROOM ROW", kind: "office" },
    frontRight: { id: "r3", label: "Classroom B", title: "CLASSROOM B", sub: "LECTURE BLOCK", kind: "classroom" },
    backLeft: { id: "r4", label: "Classroom C", title: "CLASSROOM C", sub: "SEMINAR CLASS", kind: "classroom" },
    backRight: { id: "r5", label: "Classroom D", title: "CLASSROOM D", sub: "SEMINAR CLASS", kind: "classroom" }
  }),
  "classroom-2f": makeFiveRoomPlan({
    minX: -8.2,
    maxX: 8.2,
    backZ: -3.8,
    frontZ: 2.9,
    hallBackZ: -1.3,
    hallFrontZ: 0.15,
    frontDividersX: [-2.4, 2.4],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Room N-101", title: "RM N-101", sub: "BRIDGE LECTURE", kind: "classroom" },
    frontCenter: { id: "r2", label: "Staircase Lobby", title: "LOBBY", sub: "2F CLASSROOM BLDG", kind: "office" },
    frontRight: { id: "r3", label: "Room N-102", title: "RM N-102", sub: "BRIDGE LECTURE", kind: "classroom" },
    backLeft: { id: "r4", label: "Room N-103", title: "RM N-103", sub: "STUDY ROOM", kind: "classroom" },
    backRight: { id: "r5", label: "Room N-104", title: "RM N-104", sub: "FACULTY OFFICE", kind: "office" }
  }),
  "classroom-east": makeFiveRoomPlan({
    minX: -7.2,
    maxX: 7.2,
    backZ: -3.7,
    frontZ: 2.9,
    hallBackZ: -1.25,
    hallFrontZ: 0.15,
    frontDividersX: [-2.3, 2.3],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Room E-101", title: "RM E-101", sub: "EAST LECTURE", kind: "classroom" },
    frontCenter: { id: "r2", label: "East Classroom Lobby", title: "ENTRY HALL", sub: "EAST WING", kind: "office" },
    frontRight: { id: "r3", label: "Room E-102", title: "RM E-102", sub: "EAST LECTURE", kind: "classroom" },
    backLeft: { id: "r4", label: "Room E-103", title: "RM E-103", sub: "WORKSHOP CLASS", kind: "classroom" },
    backRight: { id: "r5", label: "Room E-104", title: "RM E-104", sub: "FACULTY ROOM", kind: "office" }
  }),
  "classroom-educ": makeFiveRoomPlan({
    minX: -7.7,
    maxX: 7.7,
    backZ: -3.9,
    frontZ: 3,
    hallBackZ: -1.3,
    hallFrontZ: 0.15,
    frontDividersX: [-2.4, 2.4],
    backDividerX: 0,
    entryPos: "center",
    entryDoorX: 0,
    frontLeft: { id: "r1", label: "Educ Room 1", title: "EDUC RM 1", sub: "PEDAGOGY LAB", kind: "classroom" },
    frontCenter: { id: "r2", label: "Educ Classroom Lobby", title: "CLASSROOM HALL", sub: "NORTH CLASSROOM", kind: "office" },
    frontRight: { id: "r3", label: "Educ Room 2", title: "EDUC RM 2", sub: "DEMO TEACHING", kind: "classroom" },
    backLeft: { id: "r4", label: "Educ Room 3", title: "EDUC RM 3", sub: "CURRICULUM LAB", kind: "classroom" },
    backRight: { id: "r5", label: "Micro-Teaching Room", title: "MICRO-TEACH", sub: "OBSERVATION ROOM", kind: "classroom" }
  })
};
var COMPUTER_LAB_LAYOUT = {
  minX: -13.8,
  maxX: 13.8,
  backZ: -6.5,
  frontZ: 4.1,
  verandaZ: 6.2,
  hallBackZ: -1.2,
  hallFrontZ: 0.5,
  officeMinX: -4.6,
  officeMaxX: 4.6,
  backMidX: 0,
  doors: {
    mainX: 0,
    mainW: 2.5,
    officeRearX: 0,
    officeRearW: 2.2,
    lab1X: -9.2,
    lab2X: 9.2,
    frontLabW: 2,
    lab3X: -6.9,
    lab4X: 6.9,
    backLabW: 2.2
  }
};
var GYMNASIUM_LAYOUT = {
  minX: -13.4,
  maxX: 13.4,
  backZ: -6,
  frontZ: 5.2,
  doorW: 3.4
};
var TWO_STORY_HEIGHTS = {
  ccit: { cyBase1: 0.22, wallH1: 2.95, wallH2: 2.85 },
  "yellow-bldg": { cyBase1: 0.22, wallH1: 3, wallH2: 3 },
  "function-hall": { cyBase1: 0.24, wallH1: 3.2, wallH2: 2.9 },
  cit: { cyBase1: 0.22, wallH1: 3, wallH2: 3 },
  sciencelab: { cyBase1: 0.22, wallH1: 3, wallH2: 3 },
  "blue-bldg": { cyBase1: 0.24, wallH1: 2.95, wallH2: 2.95 },
  abe: { cyBase1: 0.24, wallH1: 3.2, wallH2: 2.85 },
  "old-library": { cyBase1: 0.22, wallH1: 3.1, wallH2: 2.85 },
  "classroom-2f": { cyBase1: 0.22, wallH1: 3, wallH2: 2.85 },
  hostel: { cyBase1: 0.22, wallH1: 2.95, wallH2: 2.95 },
  "graduate-school": { cyBase1: 0.24, wallH1: 3.1, wallH2: 3 }
};
function getTwoStoryStairSpec(lot) {
  if (lot.floors !== 2 || lot.openAir || lot.key === "computer-lab" || lot.key === "gymnasium") return null;
  const plan = FIVE_ROOM_BUILDING_PLANS[lot.key];
  const dims = TWO_STORY_HEIGHTS[lot.key];
  if (!plan || !dims) return null;
  const r5DoorX = plan.rooms[4]?.doorX ?? plan.backDividerX + 4;
  const stairMinX = plan.backDividerX + 0.9;
  const stairMaxX = Math.max(plan.backDividerX + 3.1, Math.min(plan.backDividerX + 3.55, r5DoorX - 0.48));
  return {
    cyBase1: dims.cyBase1,
    wallH1: dims.wallH1,
    cyBase2: Number((dims.cyBase1 + dims.wallH1).toFixed(3)),
    wallH2: dims.wallH2,
    stairMinX,
    stairMaxX,
    stairMinZ: plan.backZ + 0.2,
    stairMaxZ: plan.backZ + 1.1
  };
}
function getSchoolCabinetsForLot(lot) {
  if (lot.openAir) return [];
  if (lot.key === "computer-lab") {
    return [
      {
        id: "comlab-office-cab",
        floor: 0,
        yBase: 0.22,
        roomLabel: "Computer Lab \xB7 Front Office",
        label: "Steel Server Cabinet",
        lx: 4.1,
        lz: 1.45,
        faceDirX: -1,
        steel: true
      },
      {
        id: "comlab-lab3-cab",
        floor: 0,
        yBase: 0.22,
        roomLabel: "Computer Lab \xB7 Room 3 (Computers)",
        label: "Lab Locker Cabinet",
        lx: -0.52,
        lz: -3.92,
        faceDirX: -1,
        steel: true
      },
      {
        id: "comlab-lab4-cab",
        floor: 0,
        yBase: 0.22,
        roomLabel: "Computer Lab \xB7 Room 4 (Computers)",
        label: "Lab Locker Cabinet",
        lx: 0.52,
        lz: -3.92,
        faceDirX: 1,
        steel: true
      }
    ];
  }
  if (lot.key === "gymnasium") {
    return [
      {
        id: "gym-cab-w",
        floor: 0,
        yBase: 0.22,
        roomLabel: "DEBESMSCAT Gymnasium \xB7 Main Court",
        label: "Sports Gear Locker",
        lx: -12.6,
        lz: 2.6,
        faceDirX: 1,
        steel: true
      },
      {
        id: "gym-cab-e",
        floor: 0,
        yBase: 0.22,
        roomLabel: "DEBESMSCAT Gymnasium \xB7 Main Court",
        label: "Sports Gear Locker",
        lx: 12.6,
        lz: -2.6,
        faceDirX: -1,
        steel: true
      },
      {
        id: "gym-cab-nw",
        floor: 0,
        yBase: 0.22,
        roomLabel: "DEBESMSCAT Gymnasium \xB7 Main Court",
        label: "Sports Gear Locker",
        lx: -12.6,
        lz: -2.6,
        faceDirX: 1,
        steel: true
      }
    ];
  }
  const plan = FIVE_ROOM_BUILDING_PLANS[lot.key];
  if (!plan) return [];
  const stairSpec = getTwoStoryStairSpec(lot);
  const y1 = stairSpec ? stairSpec.cyBase1 : 0.22;
  const cabs = [];
  const r1 = plan.rooms[0];
  const r3 = plan.rooms[2];
  const r4 = plan.rooms[3];
  const r5 = plan.rooms[4];
  const pushCabinetsForFloor = (floor, yBase) => {
    const tag = floor === 1 ? "2f-" : "";
    const roomPrefix = floor === 1 ? "2F " : "";
    if (r4) {
      cabs.push({
        id: `${lot.key}-${tag}${r4.id}-cab`,
        floor,
        yBase,
        roomLabel: `${lot.label} \xB7 ${roomPrefix}${r4.label}`,
        label: "School Locker Cabinet",
        lx: r4.minX + 0.5,
        lz: (r4.minZ + r4.maxZ) * 0.5 + 0.16,
        faceDirX: 1,
        steel: r4.kind === "lab" || r4.kind === "clinic" || r4.kind === "storage"
      });
    }
    if (r5) {
      cabs.push({
        id: `${lot.key}-${tag}${r5.id}-cab`,
        floor,
        yBase,
        roomLabel: `${lot.label} \xB7 ${roomPrefix}${r5.label}`,
        label: "School Locker Cabinet",
        lx: r5.maxX - 0.5,
        lz: stairSpec ? r5.maxZ - 0.62 : (r5.minZ + r5.maxZ) * 0.5 + 0.16,
        faceDirX: -1,
        steel: r5.kind === "lab" || r5.kind === "clinic" || r5.kind === "storage"
      });
    }
    if (r1 && r1.wallEdge !== "front-entry") {
      cabs.push({
        id: `${lot.key}-${tag}${r1.id}-cab`,
        floor,
        yBase,
        roomLabel: `${lot.label} \xB7 ${roomPrefix}${r1.label}`,
        label: "Tall Storage Cabinet",
        lx: r1.minX + 0.5,
        lz: (r1.minZ + r1.maxZ) * 0.5 - 0.1,
        faceDirX: 1,
        steel: r1.kind === "lab" || r1.kind === "clinic" || r1.kind === "kitchen"
      });
    } else if (r3 && r3.wallEdge !== "front-entry") {
      cabs.push({
        id: `${lot.key}-${tag}${r3.id}-cab`,
        floor,
        yBase,
        roomLabel: `${lot.label} \xB7 ${roomPrefix}${r3.label}`,
        label: "Tall Storage Cabinet",
        lx: r3.maxX - 0.5,
        lz: (r3.minZ + r3.maxZ) * 0.5 - 0.1,
        faceDirX: -1,
        steel: r3.kind === "lab" || r3.kind === "clinic" || r3.kind === "kitchen"
      });
    }
  };
  pushCabinetsForFloor(0, y1);
  if (stairSpec) {
    pushCabinetsForFloor(1, stairSpec.cyBase2);
  }
  return cabs;
}
var CAMPUS_HIDE_CABINETS = EXTRA_CAMPUS_LOTS.flatMap(
  (lot) => getSchoolCabinetsForLot(lot).map((cab) => {
    const [wx, wz] = localToWorldPoint(lot, cab.lx, cab.lz);
    const [lookX, lookZ] = localToWorldPoint(lot, cab.lx + cab.faceDirX * 2.6, cab.lz);
    const [exitX, exitZ] = localToWorldPoint(lot, cab.lx + cab.faceDirX * 0.92, cab.lz);
    return {
      id: cab.id,
      kind: "cabinet",
      floor: cab.floor,
      label: cab.label,
      roomLabel: cab.roomLabel,
      position: [wx, cab.yBase + 0.9, wz],
      canHide: true,
      hideMode: "wardrobe",
      hidePosition: [wx, cab.yBase + 1.38, wz],
      hideLookTarget: [lookX, cab.yBase + 1.38, lookZ],
      exitHidePosition: [exitX, cab.yBase, exitZ]
    };
  })
);
function addSegmentedPartitionWall(out, lot, prefix, z, minX, maxX, openings, floor = 0) {
  const sorted = [...openings].sort((a, b) => a.cx - b.cx);
  let cursor = minX;
  let idx = 0;
  for (const op of sorted) {
    const gapMin = op.cx - op.w * 0.5;
    const gapMax = op.cx + op.w * 0.5;
    if (gapMin > cursor + 0.1) {
      addLocalBoxCollider(out, lot, `${prefix}-${idx++}`, cursor, gapMin, z - 0.14, z + 0.14, floor);
    }
    cursor = Math.max(cursor, gapMax);
  }
  if (maxX > cursor + 0.1) {
    addLocalBoxCollider(out, lot, `${prefix}-${idx++}`, cursor, maxX, z - 0.14, z + 0.14, floor);
  }
}
function buildExtraBuildingColliders() {
  const c = [];
  for (const lot of EXTRA_CAMPUS_LOTS) {
    const hw = lot.width * 0.5;
    const hd = lot.depth * 0.5;
    if (lot.openAir) {
      if (lot.key === "bcourt-bleacher") {
        addLocalBoxCollider(c, lot, "bleacher-w", -8, -1.4, 7.2, 9.8);
        addLocalBoxCollider(c, lot, "bleacher-e", 1.4, 8, 7.2, 9.8);
      }
      continue;
    }
    if (lot.key === "gymnasium") {
      const gm = GYMNASIUM_LAYOUT;
      addSegmentedPartitionWall(c, lot, "back", gm.backZ, gm.minX, gm.maxX, [{ cx: 0, w: gm.doorW }]);
      addSegmentedPartitionWall(c, lot, "front", gm.frontZ, gm.minX, gm.maxX, [{ cx: 0, w: gm.doorW }]);
      addLocalBoxCollider(c, lot, "west", gm.minX - 0.18, gm.minX + 0.18, gm.backZ, gm.frontZ);
      addLocalBoxCollider(c, lot, "east", gm.maxX - 0.18, gm.maxX + 0.18, gm.backZ, gm.frontZ);
      addLocalBoxCollider(c, lot, "bleacher-n", -8.2, 8.2, gm.backZ + 0.4, gm.backZ + 1.55);
      addLocalBoxCollider(c, lot, "bleacher-s-w", -9.2, -3.2, gm.frontZ - 1.55, gm.frontZ - 0.4);
      addLocalBoxCollider(c, lot, "bleacher-s-e", 3.2, 9.2, gm.frontZ - 1.55, gm.frontZ - 0.4);
      for (const cab of getSchoolCabinetsForLot(lot)) {
        addLocalBoxCollider(c, lot, cab.id, cab.lx - 0.27, cab.lx + 0.27, cab.lz - 0.44, cab.lz + 0.44);
      }
      continue;
    }
    if (lot.key === "computer-lab") {
      const cl = COMPUTER_LAB_LAYOUT;
      addLocalBoxCollider(c, lot, "back", cl.minX, cl.maxX, cl.backZ - 0.18, cl.backZ + 0.18);
      addLocalBoxCollider(c, lot, "west", cl.minX - 0.18, cl.minX + 0.18, cl.backZ, cl.frontZ);
      addLocalBoxCollider(c, lot, "east", cl.maxX - 0.18, cl.maxX + 0.18, cl.backZ, cl.frontZ);
      addSegmentedPartitionWall(c, lot, "front", cl.frontZ, cl.minX, cl.maxX, [
        { cx: cl.doors.mainX, w: cl.doors.mainW }
      ]);
      addSegmentedPartitionWall(c, lot, "hall-front", cl.hallFrontZ, cl.minX, cl.maxX, [
        { cx: cl.doors.lab1X, w: cl.doors.frontLabW },
        { cx: cl.doors.officeRearX, w: cl.doors.officeRearW },
        { cx: cl.doors.lab2X, w: cl.doors.frontLabW }
      ]);
      addSegmentedPartitionWall(c, lot, "hall-back", cl.hallBackZ, cl.minX, cl.maxX, [
        { cx: cl.doors.lab3X, w: cl.doors.backLabW },
        { cx: cl.doors.lab4X, w: cl.doors.backLabW }
      ]);
      addLocalBoxCollider(c, lot, "div-office-w", cl.officeMinX - 0.14, cl.officeMinX + 0.14, cl.hallFrontZ, cl.frontZ);
      addLocalBoxCollider(c, lot, "div-office-e", cl.officeMaxX - 0.14, cl.officeMaxX + 0.14, cl.hallFrontZ, cl.frontZ);
      addLocalBoxCollider(c, lot, "div-back-mid", cl.backMidX - 0.14, cl.backMidX + 0.14, cl.backZ, cl.hallBackZ);
      addLocalBoxCollider(c, lot, "office-desk-w", -3.9, -1.8, 1.8, 2.8);
      addLocalBoxCollider(c, lot, "office-desk-e", 1.8, 3.9, 1.8, 2.8);
      addLocalBoxCollider(c, lot, "lab1-desk-w", -13.3, -12.1, 1, 3.6);
      addLocalBoxCollider(c, lot, "lab1-desk-e", -6.3, -5.1, 1, 3.6);
      addLocalBoxCollider(c, lot, "lab2-desk-w", 5.1, 6.3, 1, 3.6);
      addLocalBoxCollider(c, lot, "lab2-desk-e", 12.1, 13.3, 1, 3.6);
      for (const zBank of [-2.9, -4.95]) {
        addLocalBoxCollider(c, lot, `lab3-w-${zBank}`, -12.9, -8.3, zBank - 0.38, zBank + 0.38);
        addLocalBoxCollider(c, lot, `lab3-e-${zBank}`, -5.5, -0.9, zBank - 0.38, zBank + 0.38);
        addLocalBoxCollider(c, lot, `lab4-w-${zBank}`, 0.9, 5.5, zBank - 0.38, zBank + 0.38);
        addLocalBoxCollider(c, lot, `lab4-e-${zBank}`, 8.3, 12.9, zBank - 0.38, zBank + 0.38);
      }
      for (const cab of getSchoolCabinetsForLot(lot)) {
        addLocalBoxCollider(c, lot, cab.id, cab.lx - 0.27, cab.lx + 0.27, cab.lz - 0.44, cab.lz + 0.44);
      }
      continue;
    }
    const plan = FIVE_ROOM_BUILDING_PLANS[lot.key];
    const stairSpec = getTwoStoryStairSpec(lot);
    const doorHalf = 1.15;
    const addFiveRoomLevelColliders = (floor) => {
      const fTag = floor === 1 ? "2f-" : "";
      addLocalBoxCollider(c, lot, `${fTag}back`, plan.minX, plan.maxX, plan.backZ - 0.18, plan.backZ + 0.18, floor);
      addLocalBoxCollider(c, lot, `${fTag}west`, plan.minX - 0.18, plan.minX + 0.18, plan.backZ, plan.frontZ, floor);
      addLocalBoxCollider(c, lot, `${fTag}east`, plan.maxX - 0.18, plan.maxX + 0.18, plan.backZ, plan.frontZ, floor);
      if (floor === 0) {
        addSegmentedPartitionWall(
          c,
          lot,
          `${fTag}front`,
          plan.frontZ,
          plan.minX,
          plan.maxX,
          [{ cx: lot.doorX, w: doorHalf * 2 }],
          floor
        );
      } else {
        addLocalBoxCollider(c, lot, `${fTag}front`, plan.minX, plan.maxX, plan.frontZ - 0.18, plan.frontZ + 0.18, floor);
      }
      const frontOpenings = plan.rooms.slice(0, 3).map((r) => ({ cx: r.doorX, w: r.doorW }));
      const backOpenings = plan.rooms.slice(3, 5).map((r) => ({ cx: r.doorX, w: r.doorW }));
      addSegmentedPartitionWall(c, lot, `${fTag}hall-front`, plan.hallFrontZ, plan.minX, plan.maxX, frontOpenings, floor);
      addSegmentedPartitionWall(c, lot, `${fTag}hall-back`, plan.hallBackZ, plan.minX, plan.maxX, backOpenings, floor);
      addLocalBoxCollider(
        c,
        lot,
        `${fTag}div-front-0`,
        plan.frontDividersX[0] - 0.12,
        plan.frontDividersX[0] + 0.12,
        plan.hallFrontZ,
        plan.frontZ,
        floor
      );
      addLocalBoxCollider(
        c,
        lot,
        `${fTag}div-front-1`,
        plan.frontDividersX[1] - 0.12,
        plan.frontDividersX[1] + 0.12,
        plan.hallFrontZ,
        plan.frontZ,
        floor
      );
      addLocalBoxCollider(
        c,
        lot,
        `${fTag}div-back-0`,
        plan.backDividerX - 0.12,
        plan.backDividerX + 0.12,
        plan.backZ,
        plan.hallBackZ,
        floor
      );
      for (const r of plan.rooms) {
        const rw = r.maxX - r.minX;
        const rcx = (r.minX + r.maxX) * 0.5;
        if (r.wallEdge === "front-entry") {
          const deskW = Math.min(1.4, Math.max(0.95, rw * 0.28));
          addLocalBoxCollider(c, lot, `${fTag}${r.id}-desk`, r.minX + 0.35, r.minX + 0.35 + deskW, r.minZ + 0.65, r.minZ + 1.35, floor);
        } else if (r.wallEdge === "front-to-hall") {
          const itemW = Math.min(2.6, rw * 0.44);
          addLocalBoxCollider(c, lot, `${fTag}${r.id}-furn`, rcx - itemW * 0.5, rcx + itemW * 0.5, r.maxZ - 0.9, r.maxZ - 0.25, floor);
        } else {
          const wingW = Math.min(2.4, rw * 0.28);
          if (!(stairSpec && r.id === "r5")) {
            addLocalBoxCollider(c, lot, `${fTag}${r.id}-furn-w`, r.minX + 0.45, r.minX + 0.45 + wingW, r.minZ + 0.25, r.minZ + 0.95, floor);
          }
          addLocalBoxCollider(c, lot, `${fTag}${r.id}-furn-e`, r.maxX - 0.45 - wingW, r.maxX - 0.45, r.minZ + 0.25, r.minZ + 0.95, floor);
        }
      }
    };
    addFiveRoomLevelColliders(0);
    if (stairSpec) {
      addFiveRoomLevelColliders(1);
      addLocalBoxCollider(
        c,
        lot,
        "stair-rail-s",
        stairSpec.stairMinX,
        stairSpec.stairMaxX + 0.1,
        stairSpec.stairMaxZ - 0.04,
        stairSpec.stairMaxZ + 0.1,
        0
      );
      addLocalBoxCollider(
        c,
        lot,
        "stair-under-east",
        stairSpec.stairMaxX - 0.14,
        stairSpec.stairMaxX + 0.1,
        stairSpec.stairMinZ,
        stairSpec.stairMaxZ + 0.08,
        0
      );
      addLocalBoxCollider(
        c,
        lot,
        "2f-stair-rail-s",
        stairSpec.stairMinX - 0.1,
        stairSpec.stairMaxX + 0.08,
        stairSpec.stairMaxZ - 0.04,
        stairSpec.stairMaxZ + 0.1,
        1
      );
      addLocalBoxCollider(
        c,
        lot,
        "2f-stair-rail-w",
        stairSpec.stairMinX - 0.14,
        stairSpec.stairMinX + 0.02,
        stairSpec.stairMinZ,
        stairSpec.stairMaxZ + 0.08,
        1
      );
    }
    for (const cab of getSchoolCabinetsForLot(lot)) {
      addLocalBoxCollider(c, lot, cab.id, cab.lx - 0.27, cab.lx + 0.27, cab.lz - 0.44, cab.lz + 0.44, cab.floor);
    }
  }
  return c;
}
function getExtraBuildingLabelAt(x, z, floor = 0) {
  for (const lot of EXTRA_CAMPUS_LOTS) {
    const [lx, lz] = worldToLocalPoint(lot, x, z);
    const hw = lot.width * 0.5 + 1.5;
    const hd = lot.depth * 0.5 + 2.5;
    if (Math.abs(lx) <= hw && Math.abs(lz) <= hd) {
      if (lot.key === "computer-lab") {
        const cl = COMPUTER_LAB_LAYOUT;
        if (lx >= cl.minX && lx <= cl.maxX && lz >= cl.backZ && lz <= cl.frontZ) {
          if (lz >= cl.hallFrontZ) {
            if (lx < cl.officeMinX) return "Computer Lab \xB7 Room 1 (Computers)";
            if (lx > cl.officeMaxX) return "Computer Lab \xB7 Room 2 (Computers)";
            return "Computer Lab \xB7 Front Office";
          }
          if (lz >= cl.hallBackZ) {
            return "Computer Lab \xB7 Interior Hallway";
          }
          return lx < cl.backMidX ? "Computer Lab \xB7 Room 3 (Computers)" : "Computer Lab \xB7 Room 4 (Computers)";
        }
        if (Math.abs(lx) <= lot.width * 0.5 && lz > cl.frontZ && lz <= lot.depth * 0.5) {
          return "Computer Lab \xB7 Front Veranda";
        }
        return "Computer Lab \xB7 Approach";
      }
      if (lot.key === "gymnasium") {
        const gm = GYMNASIUM_LAYOUT;
        if (lx >= gm.minX && lx <= gm.maxX && lz >= gm.backZ && lz <= gm.frontZ) {
          return "DEBESMSCAT Gymnasium \xB7 Main Court";
        }
        return "DEBESMSCAT Gymnasium \xB7 Entrance";
      }
      if (lot.openAir) {
        if (Math.abs(lx) <= lot.width * 0.5 && Math.abs(lz) <= lot.depth * 0.5) {
          return `${lot.label} \xB7 Grounds`;
        }
        return `${lot.label} \xB7 Approach`;
      }
      const plan = FIVE_ROOM_BUILDING_PLANS[lot.key];
      const floorPrefix = lot.floors === 2 && floor === 1 ? "2F " : "";
      if (lx >= plan.minX && lx <= plan.maxX && lz >= plan.backZ && lz <= plan.frontZ) {
        if (lz > plan.hallBackZ && lz < plan.hallFrontZ) {
          return `${lot.label} \xB7 ${floorPrefix}Interior Hallway`;
        }
        const matched = plan.rooms.find(
          (r) => lx >= r.minX && lx <= r.maxX && lz >= r.minZ && lz <= r.maxZ
        );
        if (matched) {
          return `${lot.label} \xB7 ${floorPrefix}${matched.label}`;
        }
        return `${lot.label} \xB7 ${floorPrefix}Interior Hall`;
      }
      return `${lot.label} \xB7 Front Approach`;
    }
  }
  return null;
}

// src/house/layout.ts
var HOUSE_CONSTANTS = {
  minX: -6,
  maxX: 6,
  minZ: -5.6,
  maxZ: 5.6,
  floorHeight: 3,
  wallThickness: 0.16,
  doorWidth: 1.2,
  doorHeight: 2.22,
  playerHeight: 1.62,
  playerRadius: 0.28,
  // Spawn on 3rd Floor Upper Bedroom facing East (+X) through open doorway
  spawnFloor: 2,
  spawnPosition: [-3.5, 6 + 1.62, -0.78],
  spawnYaw: -Math.PI * 0.5
};
var HOUSE_STAIRS = [
  {
    id: "stairs-3f-to-2f",
    fromFloor: 2,
    toFloor: 1,
    minX: -1.25,
    maxX: -0.06,
    topZ: -1.5,
    // Y = 6.0m
    bottomZ: -4.3,
    // Y = 3.0m
    steps: 12
  },
  {
    id: "stairs-2f-to-1f",
    fromFloor: 1,
    toFloor: 0,
    minX: 0.06,
    maxX: 1.25,
    topZ: 1.2,
    // Y = 3.0m
    bottomZ: 4,
    // Y = 0.0m
    steps: 12
  }
];
var FLOOR_CUTOUTS = {
  0: null,
  // 1F ground floor is solid everywhere
  1: { minX: 0, maxX: 1.32, minZ: 1.15, maxZ: 4.15 },
  // Opening for 2F->1F stairs
  2: { minX: -1.32, maxX: 0, minZ: -5.6, maxZ: -1.45 }
  // Opening for 3F->2F stairs
};
var ROOM_VIEWS = [
  {
    id: "overview",
    floor: "all",
    label: "Full 3-Story",
    position: [12.4, 13, 15.2],
    target: [0, 3.8, 1.2]
  },
  {
    id: "exterior",
    floor: "all",
    label: "Exterior Woods",
    position: [-2.8, 4.6, 18.8],
    target: [0.2, 3.8, 2.2]
  },
  {
    id: "3f-bedroom",
    floor: "2",
    floorNum: 2,
    label: "3F Bedroom",
    position: [-2.35, 6 + 1.62, -1.75],
    target: [-5.35, 6 + 1.04, -2.05],
    bounds: { minX: -6, maxX: -1.35, minZ: -5.6, maxZ: 0 }
  },
  {
    id: "3f-study",
    floor: "2",
    floorNum: 2,
    label: "3F Attic Study",
    position: [1.8, 6 + 1.56, -0.8],
    target: [4.6, 6 + 1, -3.6],
    bounds: { minX: 1.35, maxX: 6, minZ: -5.6, maxZ: 0 }
  },
  {
    id: "3f-storage",
    floor: "2",
    floorNum: 2,
    label: "3F Storage",
    position: [1.8, 6 + 1.56, 1.4],
    target: [4.5, 6 + 1, 3.8],
    bounds: { minX: 1.35, maxX: 6, minZ: 0, maxZ: 5.6 }
  },
  {
    id: "3f-stairs",
    floor: "2",
    floorNum: 2,
    label: "3F Stairs Down",
    position: [0.18, 6 + 1.65, -0.65],
    target: [-0.65, 4.4, -3.5],
    bounds: { minX: -1.35, maxX: 1.35, minZ: -5.6, maxZ: 5.6 }
  },
  {
    id: "2f-master",
    floor: "1",
    floorNum: 1,
    label: "2F Master Bed",
    position: [-1.8, 3 + 1.56, -3.5],
    target: [-4.8, 3 + 0.95, -2.1],
    bounds: { minX: -6, maxX: -1.35, minZ: -5.6, maxZ: 0 }
  },
  {
    id: "2f-library",
    floor: "1",
    floorNum: 1,
    label: "2F Library",
    position: [1.8, 3 + 1.56, -4.2],
    target: [4.6, 3 + 1.1, -2.1],
    bounds: { minX: 1.35, maxX: 6, minZ: -5.6, maxZ: 0 }
  },
  {
    id: "2f-bath",
    floor: "1",
    floorNum: 1,
    label: "2F Bath & Locker",
    position: [-1.8, 3 + 1.56, 1.6],
    target: [-4.7, 3 + 0.95, 3.5],
    bounds: { minX: -6, maxX: -1.35, minZ: 0, maxZ: 5.6 }
  },
  {
    id: "2f-archive",
    floor: "1",
    floorNum: 1,
    label: "2F Archive",
    position: [1.8, 3 + 1.56, 4.4],
    target: [4.6, 3 + 0.95, 2.3],
    bounds: { minX: 1.35, maxX: 6, minZ: 0, maxZ: 5.6 }
  },
  {
    id: "1f-foyer",
    floor: "0",
    floorNum: 0,
    label: "1F Foyer & Exit",
    position: [-0.2, 1.56, 1.5],
    target: [0, 1.35, 5.5],
    bounds: { minX: -1.35, maxX: 1.35, minZ: 1, maxZ: 5.6 }
  },
  {
    id: "1f-kitchen",
    floor: "0",
    floorNum: 0,
    label: "1F Kitchen",
    position: [-1.8, 1.56, 4.4],
    target: [-4.4, 0.95, 2.5],
    bounds: { minX: -6, maxX: -1.35, minZ: 0, maxZ: 5.6 }
  },
  {
    id: "1f-parlor",
    floor: "0",
    floorNum: 0,
    label: "1F Parlor",
    position: [1.8, 1.56, 4.4],
    target: [4.5, 1, 2.3],
    bounds: { minX: 1.35, maxX: 6, minZ: 0, maxZ: 5.6 }
  },
  {
    id: "1f-quarters",
    floor: "0",
    floorNum: 0,
    label: "1F Quarters",
    position: [-1.8, 1.56, -4.3],
    target: [-4.6, 0.9, -2.4],
    bounds: { minX: -6, maxX: -1.35, minZ: -5.6, maxZ: 0 }
  }
];
function spanWallAlongZ(prefix, floor, x, zStart, zEnd, openings) {
  const { floorHeight: H, wallThickness: T, doorHeight: DH } = HOUSE_CONSTANTS;
  const baseY = floor * H;
  const sorted = [...openings].sort((a, b) => a[0] - b[0]);
  const segments = [];
  let cursor = zStart;
  for (let i = 0; i < sorted.length; i++) {
    const [oStart, oEnd] = sorted[i];
    if (oStart > cursor + 0.01) {
      const len = oStart - cursor;
      segments.push({
        id: `${prefix}-f${floor}-seg-${i}`,
        floor,
        x,
        y: baseY + H * 0.5,
        z: cursor + len * 0.5,
        w: T,
        h: H,
        d: len,
        solidCollision: true
      });
    }
    const oLen = oEnd - oStart;
    segments.push({
      id: `${prefix}-f${floor}-lintel-${i}`,
      floor,
      x,
      y: baseY + DH + (H - DH) * 0.5,
      z: oStart + oLen * 0.5,
      w: T,
      h: H - DH,
      d: oLen,
      solidCollision: false
    });
    cursor = oEnd;
  }
  if (zEnd > cursor + 0.01) {
    const len = zEnd - cursor;
    segments.push({
      id: `${prefix}-f${floor}-tail`,
      floor,
      x,
      y: baseY + H * 0.5,
      z: cursor + len * 0.5,
      w: T,
      h: H,
      d: len,
      solidCollision: true
    });
  }
  return segments;
}
function spanWallAlongX(prefix, floor, z, xStart, xEnd, openings) {
  const { floorHeight: H, wallThickness: T, doorHeight: DH } = HOUSE_CONSTANTS;
  const baseY = floor * H;
  const sorted = [...openings].sort((a, b) => a[0] - b[0]);
  const segments = [];
  let cursor = xStart;
  for (let i = 0; i < sorted.length; i++) {
    const [oStart, oEnd] = sorted[i];
    if (oStart > cursor + 0.01) {
      const len = oStart - cursor;
      segments.push({
        id: `${prefix}-f${floor}-seg-${i}`,
        floor,
        x: cursor + len * 0.5,
        y: baseY + H * 0.5,
        z,
        w: len,
        h: H,
        d: T,
        solidCollision: true
      });
    }
    const oLen = oEnd - oStart;
    segments.push({
      id: `${prefix}-f${floor}-lintel-${i}`,
      floor,
      x: oStart + oLen * 0.5,
      y: baseY + DH + (H - DH) * 0.5,
      z,
      w: oLen,
      h: H - DH,
      d: T,
      solidCollision: false
    });
    cursor = oEnd;
  }
  if (xEnd > cursor + 0.01) {
    const len = xEnd - cursor;
    segments.push({
      id: `${prefix}-f${floor}-tail`,
      floor,
      x: cursor + len * 0.5,
      y: baseY + H * 0.5,
      z,
      w: len,
      h: H,
      d: T,
      solidCollision: true
    });
  }
  return segments;
}
function getHouseWallSegments() {
  const T = HOUSE_CONSTANTS.wallThickness;
  const all = [];
  for (const floor of [0, 1, 2]) {
    all.push(...spanWallAlongX("north", floor, -5.6, -6 - T * 0.5, 6 + T * 0.5, []));
    all.push(
      ...spanWallAlongX(
        "south",
        floor,
        5.6,
        -6 - T * 0.5,
        6 + T * 0.5,
        floor === 0 ? [[-0.6, 0.6]] : []
      )
    );
    all.push(...spanWallAlongZ("west", floor, -6, -5.6, 5.6, []));
    all.push(...spanWallAlongZ("east", floor, 6, -5.6, 5.6, []));
    const westOpenings = floor === 2 ? [
      [-1.38, -0.18],
      // 3F NW Bedroom door (right before stairs)
      [1.6, 2.8]
      // 3F SW Nursery door
    ] : floor === 1 ? [
      [-5.48, -4.28],
      // 2F NW Master Bed door on North Landing
      [1.6, 2.8]
      // 2F SW Bathroom door
    ] : [
      [-5.48, -4.28],
      // 1F NW Quarters door
      [4.28, 5.48]
      // 1F SW Kitchen door into Foyer
    ];
    const eastOpenings = floor === 2 ? [
      [-4.8, -3.6],
      // 3F NE Attic Study door (East walkway alongside stairs is solid on 3F!)
      [1.6, 2.8]
      // 3F SE Storage door
    ] : floor === 1 ? [
      [-5.48, -4.28],
      // 2F NE Library door on North Landing
      [4.28, 5.48]
      // 2F SE Archive door on South Landing
    ] : [
      [-5.48, -4.28],
      // 1F NE Utility door
      [4.28, 5.48]
      // 1F SE Parlor door into Foyer
    ];
    all.push(...spanWallAlongZ("west-corr", floor, -1.35, -5.6, 5.6, westOpenings));
    all.push(...spanWallAlongZ("east-corr", floor, 1.35, -5.6, 5.6, eastOpenings));
    all.push(...spanWallAlongX("west-cross", floor, 0, -5.92, -1.43, [[-4.2, -3]]));
    all.push(...spanWallAlongX("east-cross", floor, 0, 1.43, 5.92, [[3, 4.2]]));
  }
  return all;
}
var HOUSE_DOORS = [
  // 3rd Floor
  { id: "door-3f-bed", floor: 2, x: -1.35, z: -0.78, rotY: Math.PI * 0.5, openAngle: -1.32, width: 1.2, height: 2.22 },
  { id: "door-3f-nursery", floor: 2, x: -1.35, z: 2.2, rotY: Math.PI * 0.5, openAngle: 1.28, width: 1.2, height: 2.22 },
  { id: "door-3f-study", floor: 2, x: 1.35, z: -4.2, rotY: -Math.PI * 0.5, openAngle: 1.3, width: 1.2, height: 2.22 },
  { id: "door-3f-storage", floor: 2, x: 1.35, z: 2.2, rotY: -Math.PI * 0.5, openAngle: -1.28, width: 1.2, height: 2.22 },
  { id: "door-3f-wcross", floor: 2, x: -3.6, z: 0, rotY: 0, openAngle: 1.25, width: 1.2, height: 2.22 },
  { id: "door-3f-ecross", floor: 2, x: 3.6, z: 0, rotY: 0, openAngle: -1.25, width: 1.2, height: 2.22 },
  // 2nd Floor
  { id: "door-2f-master", floor: 1, x: -1.35, z: -4.88, rotY: Math.PI * 0.5, openAngle: -1.28, width: 1.2, height: 2.22 },
  { id: "door-2f-bath", floor: 1, x: -1.35, z: 2.2, rotY: Math.PI * 0.5, openAngle: 1.28, width: 1.2, height: 2.22 },
  { id: "door-2f-library", floor: 1, x: 1.35, z: -4.88, rotY: -Math.PI * 0.5, openAngle: 1.28, width: 1.2, height: 2.22 },
  { id: "door-2f-archive", floor: 1, x: 1.35, z: 4.88, rotY: -Math.PI * 0.5, openAngle: -1.28, width: 1.2, height: 2.22 },
  { id: "door-2f-wcross", floor: 1, x: -3.6, z: 0, rotY: 0, openAngle: 1.25, width: 1.2, height: 2.22 },
  { id: "door-2f-ecross", floor: 1, x: 3.6, z: 0, rotY: 0, openAngle: -1.25, width: 1.2, height: 2.22 },
  // 1st Floor
  { id: "door-1f-quarters", floor: 0, x: -1.35, z: -4.88, rotY: Math.PI * 0.5, openAngle: -1.28, width: 1.2, height: 2.22 },
  { id: "door-1f-kitchen", floor: 0, x: -1.35, z: 4.88, rotY: Math.PI * 0.5, openAngle: -1.28, width: 1.2, height: 2.22 },
  { id: "door-1f-utility", floor: 0, x: 1.35, z: -4.88, rotY: -Math.PI * 0.5, openAngle: 1.28, width: 1.2, height: 2.22 },
  { id: "door-1f-parlor", floor: 0, x: 1.35, z: 4.88, rotY: -Math.PI * 0.5, openAngle: -1.28, width: 1.2, height: 2.22 },
  { id: "door-1f-wcross", floor: 0, x: -3.6, z: 0, rotY: 0, openAngle: 1.25, width: 1.2, height: 2.22 },
  { id: "door-1f-ecross", floor: 0, x: 3.6, z: 0, rotY: 0, openAngle: -1.25, width: 1.2, height: 2.22 },
  { id: "door-main-exit", floor: 0, x: 0, z: 5.6, rotY: 0, openAngle: 0, width: 1.2, height: 2.22, isExitDoor: true }
];
var HOUSE_INTERACTABLES = [
  // --- 3RD FLOOR (Y = 6.0) ---
  {
    id: "3f-wardrobe-bed",
    kind: "wardrobe",
    floor: 2,
    label: "3F Bedroom Wardrobe",
    roomLabel: "3F Bedroom",
    position: [-5.48, 6 + 1.05, -1.6],
    canHide: true,
    hidePosition: [-5.48, 6 + 1.48, -1.6],
    hideLookTarget: [-2.8, 6 + 1.42, -1.6],
    exitHidePosition: [-4.45, 6 + 1.62, -1.6],
    interiorBounds: { minX: -5.85, maxX: -5.08, minZ: -2.18, maxZ: -1.02 },
    hideMode: "wardrobe"
  },
  {
    id: "3f-bed-hide",
    kind: "bed-hide",
    floor: 2,
    label: "Under 3F Iron Bed",
    roomLabel: "3F Bedroom",
    position: [-4.85, 6 + 0.45, -3.7],
    canHide: true,
    hidePosition: [-4.85, 6 + 0.34, -3.7],
    hideLookTarget: [-2.4, 6 + 0.36, -3.7],
    exitHidePosition: [-3.75, 6 + 1.62, -3.7],
    hideMode: "underbed"
  },
  {
    id: "3f-wardrobe-nursery",
    kind: "wardrobe",
    floor: 2,
    label: "3F Nursery Wardrobe",
    roomLabel: "3F Nursery",
    position: [-5.48, 6 + 1.05, 3.6],
    canHide: true,
    hidePosition: [-5.48, 6 + 1.48, 3.6],
    hideLookTarget: [-2.8, 6 + 1.42, 3.6],
    exitHidePosition: [-4.45, 6 + 1.62, 3.6],
    interiorBounds: { minX: -5.85, maxX: -5.08, minZ: 3.02, maxZ: 4.18 },
    hideMode: "wardrobe",
    clueIndex: 0
  },
  {
    id: "3f-crt-study",
    kind: "crt",
    floor: 2,
    label: "3F Attic CRT Terminal",
    roomLabel: "3F Attic Study",
    position: [4.6, 6 + 1, -4.1],
    canHide: false,
    clueIndex: 1
  },
  {
    id: "3f-locker-storage",
    kind: "locker",
    floor: 2,
    label: "3F Storage Hiding Locker",
    roomLabel: "3F Storage Loft",
    position: [5.48, 6 + 1.05, 3.9],
    canHide: true,
    hidePosition: [5.48, 6 + 1.48, 3.9],
    hideLookTarget: [2.8, 6 + 1.42, 3.9],
    exitHidePosition: [4.45, 6 + 1.62, 3.9],
    interiorBounds: { minX: 5.08, maxX: 5.85, minZ: 3.32, maxZ: 4.48 },
    hideMode: "wardrobe"
  },
  // --- 2ND FLOOR (Y = 3.0) ---
  {
    id: "2f-bed-hide",
    kind: "bed-hide",
    floor: 1,
    label: "Under 2F Master Bed",
    roomLabel: "2F Master Bed",
    position: [-4.85, 3 + 0.45, -3.4],
    canHide: true,
    hidePosition: [-4.85, 3 + 0.34, -3.4],
    hideLookTarget: [-2.4, 3 + 0.36, -3.4],
    exitHidePosition: [-3.75, 3 + 1.62, -3.4],
    hideMode: "underbed"
  },
  {
    id: "2f-wardrobe-library",
    kind: "wardrobe",
    floor: 1,
    label: "2F Library Armoire",
    roomLabel: "2F Library",
    position: [5.48, 3 + 1.05, -2.1],
    canHide: true,
    hidePosition: [5.48, 3 + 1.48, -2.1],
    hideLookTarget: [2.8, 3 + 1.42, -2.1],
    exitHidePosition: [4.45, 3 + 1.62, -2.1],
    interiorBounds: { minX: 5.08, maxX: 5.85, minZ: -2.68, maxZ: -1.52 },
    hideMode: "wardrobe",
    clueIndex: 2
  },
  {
    id: "2f-locker-bath",
    kind: "locker",
    floor: 1,
    label: "2F Linen Hiding Cabinet",
    roomLabel: "2F Bathroom",
    position: [-2.5, 3 + 1.05, 5.1],
    canHide: true,
    hidePosition: [-2.5, 3 + 1.48, 5.1],
    hideLookTarget: [-2.5, 3 + 1.42, 2.5],
    exitHidePosition: [-2.5, 3 + 1.62, 4.1],
    interiorBounds: { minX: -3.08, maxX: -1.92, minZ: 4.7, maxZ: 5.45 },
    hideMode: "wardrobe"
  },
  {
    id: "2f-cabinet-archive",
    kind: "cabinet",
    floor: 1,
    label: "2F Archive Filing Cabinet",
    roomLabel: "2F Archive",
    position: [5.45, 3 + 0.85, 2.2],
    canHide: false
  },
  // --- 1ST FLOOR (Y = 0.0) ---
  {
    id: "1f-wardrobe-pantry",
    kind: "wardrobe",
    floor: 0,
    label: "1F Pantry Wardrobe",
    roomLabel: "1F Kitchen",
    position: [-2.5, 1.05, 5.1],
    canHide: true,
    hidePosition: [-2.5, 1.48, 5.1],
    hideLookTarget: [-2.5, 1.42, 2.5],
    exitHidePosition: [-2.5, 1.62, 4.1],
    interiorBounds: { minX: -3.08, maxX: -1.92, minZ: 4.7, maxZ: 5.45 },
    hideMode: "wardrobe",
    clueIndex: 3
  },
  {
    id: "1f-wardrobe-parlor",
    kind: "wardrobe",
    floor: 0,
    label: "1F Parlor Antique Armoire",
    roomLabel: "1F Parlor",
    position: [2.5, 1.1, 5.1],
    canHide: true,
    hidePosition: [2.5, 1.48, 5.1],
    hideLookTarget: [2.5, 1.42, 2.5],
    exitHidePosition: [2.5, 1.62, 4.1],
    interiorBounds: { minX: 1.92, maxX: 3.08, minZ: 4.7, maxZ: 5.45 },
    hideMode: "wardrobe"
  },
  {
    id: "1f-locker-utility",
    kind: "locker",
    floor: 0,
    label: "1F Utility Hiding Locker",
    roomLabel: "1F Quarters",
    position: [-5.48, 1.05, -2],
    canHide: true,
    hidePosition: [-5.48, 1.48, -2],
    hideLookTarget: [-2.8, 1.42, -2],
    exitHidePosition: [-4.45, 1.62, -2],
    interiorBounds: { minX: -5.85, maxX: -5.08, minZ: -2.58, maxZ: -1.42 },
    hideMode: "wardrobe"
  },
  {
    id: "exit-keypad",
    kind: "keypad",
    floor: 0,
    label: "1F Exit Door Keypad",
    roomLabel: "1F Foyer",
    position: [0.78, 1.34, 5.45],
    canHide: false
  }
];
function buildHouseColliders() {
  const colliders = [];
  for (const seg of getHouseWallSegments()) {
    if (!seg.solidCollision) continue;
    colliders.push({
      id: seg.id,
      floor: seg.floor,
      minX: seg.x - seg.w * 0.5,
      maxX: seg.x + seg.w * 0.5,
      minZ: seg.z - seg.d * 0.5,
      maxZ: seg.z + seg.d * 0.5
    });
  }
  colliders.push({
    id: "exit-door-lock",
    floor: 0,
    minX: -0.65,
    maxX: 0.65,
    minZ: 5.48,
    maxZ: 5.72,
    isExitDoor: true
  });
  colliders.push(
    // 3F guardrail east of Stairs 3F->2F
    { id: "rail-3f-stairs", floor: 2, minX: -0.06, maxX: 0.06, minZ: -5.55, maxZ: -1.45 },
    // 2F guardrail west of Stairs 2F->1F
    { id: "rail-2f-stairs", floor: 1, minX: -0.06, maxX: 0.06, minZ: 1.15, maxZ: 4.15 },
    // 2F block against walking under 3F->2F stair underside on West half
    { id: "stair-3f-block-2f", floor: 1, minX: -1.32, maxX: -0.04, minZ: -4.1, maxZ: -1.45 },
    // 1F block against walking under low underside of 2F->1F stair on East half
    { id: "stair-2f-block-1f", floor: 0, minX: 0.04, maxX: 1.32, minZ: 1.2, maxZ: 3.7 }
  );
  const addHollowWardrobe = (id, floor, cx, cz, facing) => {
    const hw = 0.68;
    const hd = 0.42;
    const wallT = 0.08;
    if (facing === "+x") {
      return [
        { id: `${id}-back`, floor, minX: cx - hd, maxX: cx - hd + wallT, minZ: cz - hw, maxZ: cz + hw },
        { id: `${id}-left`, floor, minX: cx - hd, maxX: cx + hd, minZ: cz - hw, maxZ: cz - hw + wallT },
        { id: `${id}-right`, floor, minX: cx - hd, maxX: cx + hd, minZ: cz + hw - wallT, maxZ: cz + hw }
      ];
    }
    if (facing === "-x") {
      return [
        { id: `${id}-back`, floor, minX: cx + hd - wallT, maxX: cx + hd, minZ: cz - hw, maxZ: cz + hw },
        { id: `${id}-left`, floor, minX: cx - hd, maxX: cx + hd, minZ: cz - hw, maxZ: cz - hw + wallT },
        { id: `${id}-right`, floor, minX: cx - hd, maxX: cx + hd, minZ: cz + hw - wallT, maxZ: cz + hw }
      ];
    }
    return [
      { id: `${id}-back`, floor, minX: cx - hw, maxX: cx + hw, minZ: cz + hd - wallT, maxZ: cz + hd },
      { id: `${id}-left`, floor, minX: cx - hw, maxX: cx - hw + wallT, minZ: cz - hd, maxZ: cz + hd },
      { id: `${id}-right`, floor, minX: cx + hw - wallT, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd }
    ];
  };
  const furniture = [
    // 3F
    { id: "3f-bed", floor: 2, minX: -5.5, maxX: -4.2, minZ: -4.8, maxZ: -2.65 },
    ...addHollowWardrobe("3f-wardrobe-bed", 2, -5.48, -1.6, "+x"),
    ...addHollowWardrobe("3f-wardrobe-nursery", 2, -5.48, 3.6, "+x"),
    { id: "3f-crib-nursery", floor: 2, minX: -5.2, maxX: -3.8, minZ: 0.9, maxZ: 2.1 },
    { id: "3f-desk-study", floor: 2, minX: 3.9, maxX: 5.3, minZ: -4.85, maxZ: -3.35 },
    { id: "3f-bookcase-study", floor: 2, minX: 1.8, maxX: 3.1, minZ: -5.45, maxZ: -4.75 },
    ...addHollowWardrobe("3f-locker-storage", 2, 5.48, 3.9, "-x"),
    { id: "3f-crates-storage", floor: 2, minX: 3.4, maxX: 4.8, minZ: 1.85, maxZ: 2.95 },
    // 2F
    { id: "2f-bed", floor: 1, minX: -5.5, maxX: -4.2, minZ: -4.5, maxZ: -2.3 },
    { id: "2f-vanity", floor: 1, minX: -5.8, maxX: -5, minZ: -1.6, maxZ: -0.5 },
    { id: "2f-library-table", floor: 1, minX: 2.65, maxX: 3.85, minZ: -3.4, maxZ: -2.1 },
    ...addHollowWardrobe("2f-wardrobe-library", 1, 5.48, -2.1, "-x"),
    { id: "2f-bath-tub", floor: 1, minX: -5.75, maxX: -4.75, minZ: 1.8, maxZ: 3.8 },
    ...addHollowWardrobe("2f-locker-bath", 1, -2.5, 5.1, "-z"),
    { id: "2f-archive-cab", floor: 1, minX: 5.05, maxX: 5.85, minZ: 1.75, maxZ: 2.65 },
    { id: "2f-archive-desk", floor: 1, minX: 3.4, maxX: 4.8, minZ: 1.2, maxZ: 2.3 },
    // 1F
    { id: "1f-quarters-bed", floor: 0, minX: -5.4, maxX: -4.2, minZ: -4.9, maxZ: -2.9 },
    ...addHollowWardrobe("1f-locker-utility", 0, -5.48, -2, "+x"),
    { id: "1f-utility-table", floor: 0, minX: 3.3, maxX: 4.8, minZ: -3.4, maxZ: -2.2 },
    { id: "1f-kitchen-counter", floor: 0, minX: -5.85, maxX: -4.95, minZ: 1.2, maxZ: 3.9 },
    { id: "1f-kitchen-table", floor: 0, minX: -4.2, maxX: -2.9, minZ: 1.9, maxZ: 3 },
    ...addHollowWardrobe("1f-wardrobe-pantry", 0, -2.5, 5.1, "-z"),
    { id: "1f-parlor-sofa", floor: 0, minX: 4.45, maxX: 5.65, minZ: 1.4, maxZ: 3.5 },
    { id: "1f-parlor-coffee", floor: 0, minX: 3.3, maxX: 4.1, minZ: 1.9, maxZ: 3 },
    ...addHollowWardrobe("1f-wardrobe-parlor", 0, 2.5, 5.1, "-z"),
    { id: "1f-parlor-clock", floor: 0, minX: 5.05, maxX: 5.85, minZ: 4.3, maxZ: 5.15 }
  ];
  colliders.push(...furniture);
  return colliders;
}
function resolvePlayerVerticalState(x, z, currentFloor) {
  const FH = HOUSE_CONSTANTS.floorHeight;
  const s32 = HOUSE_STAIRS[0];
  if ((currentFloor === 2 || currentFloor === 1) && x >= s32.minX - 0.15 && x <= s32.maxX + 0.15 && z <= s32.topZ + 0.12 && z >= s32.bottomZ - 0.12) {
    const t = Math.max(0, Math.min(1, (s32.topZ - z) / (s32.topZ - s32.bottomZ)));
    const y = 6 - 3 * t;
    const floorNow = t > 0.5 ? 1 : 2;
    return { floorY: y, activeFloor: floorNow, onStairs: true };
  }
  const s21 = HOUSE_STAIRS[1];
  if ((currentFloor === 1 || currentFloor === 0) && x >= s21.minX - 0.15 && x <= s21.maxX + 0.15 && z >= s21.topZ - 0.12 && z <= s21.bottomZ + 0.12) {
    const t = Math.max(0, Math.min(1, (z - s21.topZ) / (s21.bottomZ - s21.topZ)));
    const y = 3 - 3 * t;
    const floorNow = t > 0.5 ? 0 : 1;
    return { floorY: y, activeFloor: floorNow, onStairs: true };
  }
  return { floorY: currentFloor * FH, activeFloor: currentFloor, onStairs: false };
}
function resolveCircleCollision(x, z, floor, radius, colliders, exitUnlocked, onStairs = false) {
  let px = x;
  let pz = z;
  for (let pass = 0; pass < 3; pass++) {
    for (const box of colliders) {
      if (box.floor !== floor) continue;
      if (box.isExitDoor && exitUnlocked) continue;
      if (onStairs && box.id.includes("-block-")) continue;
      const closestX = Math.max(box.minX, Math.min(px, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(pz, box.maxZ));
      const dx = px - closestX;
      const dz = pz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          px += dx / dist * overlap;
          pz += dz / dist * overlap;
        } else {
          const leftPen = Math.abs(px - box.minX);
          const rightPen = Math.abs(box.maxX - px);
          const topPen = Math.abs(pz - box.minZ);
          const bottomPen = Math.abs(box.maxZ - pz);
          const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
          if (minPen === leftPen) px = box.minX - radius;
          else if (minPen === rightPen) px = box.maxX + radius;
          else if (minPen === topPen) pz = box.minZ - radius;
          else pz = box.maxZ + radius;
        }
      }
    }
  }
  return { x: px, z: pz };
}
function getRoomLabelAt(x, z, floor, onStairs) {
  if (floor === 0 && z > 5.65) return "Front Porch (Escaped)";
  if (onStairs) return floor >= 1 ? "3F -> 2F Staircase" : "2F -> 1F Staircase";
  const fPrefix = floor === 2 ? "3F" : floor === 1 ? "2F" : "1F";
  for (const room of ROOM_VIEWS) {
    if (room.floorNum !== floor || !room.bounds) continue;
    const b = room.bounds;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      return room.label;
    }
  }
  return `${fPrefix} Hallway`;
}

// src/coe/coeLayout.ts
var COE_CONSTANTS = {
  playerHeight: 1.62,
  playerRadius: 0.28,
  porchY: 0.34,
  stepY: 0.17,
  groundY: 0,
  // Spawn on the front lawn facing straight toward the COLLEGE OF EDUCATION canopy & open double door
  spawnPosition: [-0.2, 1.62, 6.8],
  spawnYaw: 0
};
function buildCoeColliders() {
  const c = [];
  const add = (id, minX, maxX, minZ, maxZ) => {
    c.push({ id, floor: 0, minX, maxX, minZ, maxZ });
  };
  add("coe-back-wall", -13, 13, -5.05, -4.78);
  add("coe-west-wall", -13.05, -12.78, -4.9, 1.15);
  add("coe-east-wall", 12.78, 13.05, -4.9, 1.15);
  add("coe-front-west", -12.9, -3.35, 0.95, 1.22);
  add("coe-front-east", 3.25, 12.9, 0.95, 1.22);
  add("coe-front-center-l", -3.35, -0.95, 0.95, 1.22);
  add("coe-front-center-r", 0.55, 3.25, 0.95, 1.22);
  add("coe-part-w2-n", -8.62, -8.38, -4.85, -2.6);
  add("coe-part-w2-s", -8.62, -8.38, -1.1, 1.05);
  add("coe-part-w-n", -4.25, -4.02, -4.85, -2.6);
  add("coe-part-w-s", -4.25, -4.02, -1.1, 1.05);
  add("coe-part-e-n", 3.45, 3.68, -4.85, -2.6);
  add("coe-part-e-s", 3.45, 3.68, -1.1, 1.05);
  add("coe-part-e2-n", 8.08, 8.32, -4.85, -2.6);
  add("coe-part-e2-s", 8.08, 8.32, -1.1, 1.05);
  for (const px of [-2.4, -1.15, 1.15, 2.4]) {
    add(`coe-col-${px}`, px - 0.28, px + 0.28, 2.55, 3.15);
  }
  add("coe-planter-west", -12.6, -3.1, 1.25, 2.35);
  add("coe-planter-east", 2.8, 12.6, 1.25, 2.35);
  add("coe-lobby-desk", -2.6, -1.35, -3.5, -2.65);
  add("coe-lobby-cab", 1.45, 2.7, -4.7, -4.1);
  add("coe-west-podium-1", -11.4, -9.9, -4.1, -3.4);
  add("coe-west-podium-2", -7.1, -5.5, -4.1, -3.4);
  add("coe-east-office-desk", 5.05, 6.75, -4.1, -3.4);
  add("coe-east-podium-2", 9.75, 11.35, -4.1, -3.4);
  return c;
}
function getCoeRoomLabelAt(x, z) {
  if (z > 3.25) return "COE Campus Lawn";
  if (z > 1.1 && Math.abs(x) <= 3.6) return "College of Education Portico";
  if (x < -8.5) return "EdTech & Microteaching Lab";
  if (x < -4.15) return "West Lecture Room 1";
  if (x > 8.2) return "East Lecture Room 2";
  if (x > 3.55) return "COE Faculty Office";
  return "COE Dean Lobby & Hallway";
}

// src/osas/osasLayout.ts
var OSAS_CONSTANTS = {
  playerHeight: 1.62,
  playerRadius: 0.28,
  porchY: 0.14,
  groundY: 0,
  // Spawn right on the front stepping-stone lawn facing the STUDENT SERVICES entrance
  spawnPosition: [-2.5, 1.62, 6.2],
  spawnYaw: 0
  // Looking -Z straight toward Left Glass Entrance Door
};
function buildOsasColliders() {
  const c = [];
  const add = (id, minX, maxX, minZ, maxZ) => {
    c.push({ id, floor: 0, minX, maxX, minZ, maxZ });
  };
  add("osas-back-wall", -10.9, 10.9, -4.42, -4.18);
  add("osas-west-wall", -10.95, -10.7, -4.3, 1);
  add("osas-east-wall", 10.7, 10.95, -4.3, 1);
  add("osas-wing-front-w", -10.85, -4.9, 0.8, 1.02);
  add("osas-wing-front-e", 4.9, 10.85, 0.8, 1.02);
  add("osas-front-far-l", -4.95, -3.4, 0.8, 1.04);
  add("osas-front-center", -1.65, 1.65, 0.8, 1.04);
  add("osas-front-far-r", 3.4, 4.95, 0.8, 1.04);
  add("osas-part-w2-n", -7.95, -7.75, -4.25, -1.9);
  add("osas-part-w2-s", -7.95, -7.75, -0.5, 0.92);
  add("osas-part-w-n", -5, -4.8, -4.25, -1.9);
  add("osas-part-w-s", -5, -4.8, -0.5, 0.92);
  add("osas-part-e-n", 4.8, 5, -4.25, -1.9);
  add("osas-part-e-s", 4.8, 5, -0.5, 0.92);
  add("osas-part-e2-n", 7.75, 7.95, -4.25, -1.9);
  add("osas-part-e2-s", 7.75, 7.95, -0.5, 0.92);
  for (const px of [-4.65, -1.35, 1.35, 4.65]) {
    add(`osas-col-${px}`, px - 0.14, px + 0.14, 2.31, 2.59);
  }
  add("osas-urn-l", -1.55, -1.25, 2.05, 2.35);
  add("osas-urn-r", 1.25, 1.55, 2.05, 2.35);
  add("osas-arch-bed-l", -9.4, -4.85, 1.05, 2.75);
  add("osas-arch-bed-r", 4.85, 9.4, 1.05, 2.75);
  add("osas-reception-desk", -2.5, 2.5, -2.15, -1.45);
  add("osas-bench-w", -4.6, -4.05, -3.5, -2.1);
  add("osas-bench-e", 4.05, 4.6, -3.5, -2.1);
  add("osas-wing-desk-w1", -10.05, -8.55, -3.35, -2.45);
  add("osas-wing-desk-w2", -7.15, -5.65, -3.35, -2.45);
  add("osas-wing-desk-e1", 5.65, 7.15, -3.35, -2.45);
  add("osas-wing-desk-e2", 8.55, 10.05, -3.35, -2.45);
  return c;
}
function getOsasRoomLabelAt(x, z) {
  if (z > 2.65) return "OSAS Lawn & Stepping Path";
  if (z > 0.95 && Math.abs(x) <= 4.9) return "Student Services Porch";
  if (x < -7.85) return "Scholarship & Grants";
  if (x < -4.9) return "Guidance & Counseling";
  if (x > 7.85) return "Student Welfare & Discipline";
  if (x > 4.9) return "Student Orgs & Council";
  return "OSAS Student Services Lobby";
}

// src/plaza/plazaLayout.ts
var PLAZA_CONSTANTS = {
  playerHeight: 1.62,
  playerRadius: 0.28,
  groundY: 0,
  slab1Y: 0.22,
  floor2Y: 3.65,
  stairMinX: -7.6,
  stairMaxX: -3.2,
  stairMinZ: -5.8,
  stairMaxZ: -3.8,
  // Spawn on front ceremonial terracotta walkway facing the monument & wide 2-story building
  spawnPosition: [0.4, 1.62, 16.5],
  spawnYaw: 0
};
var PLAZA_FLAGPOLES = [
  // 10-pole ceremonial row along central E-W cross-promenade (Z = 11.0, bisecting 4 quadrants)
  { id: "mid-w5", x: -14, z: 11, height: 5.8, flagKind: 2 },
  { id: "mid-w4", x: -11.4, z: 11, height: 5.8, flagKind: 3 },
  { id: "mid-w3", x: -8.8, z: 11, height: 5.8, flagKind: 4 },
  { id: "mid-w2", x: -6.2, z: 11, height: 5.8, flagKind: 5 },
  { id: "mid-w1", x: -3.6, z: 11, height: 5.8, flagKind: 6 },
  { id: "mid-e1", x: 3.6, z: 11, height: 5.8, flagKind: 2 },
  { id: "mid-e2", x: 6.2, z: 11, height: 5.8, flagKind: 3 },
  { id: "mid-e3", x: 8.8, z: 11, height: 5.8, flagKind: 4 },
  { id: "mid-e4", x: 11.4, z: 11, height: 5.8, flagKind: 5 },
  { id: "mid-e5", x: 14, z: 11, height: 5.8, flagKind: 6 },
  // 3 taller honor poles flanking the front curved shrine & main promenade
  { id: "front-ph", x: -3.8, z: 18, height: 7.4, flagKind: 0 },
  { id: "front-inst-w", x: 5.2, z: 18.2, height: 6.6, flagKind: 1 },
  { id: "front-inst-e", x: 11.6, z: 18.2, height: 6.6, flagKind: 2 }
];
function buildPlazaColliders() {
  const c = [];
  const add = (id, floor, minX, maxX, minZ, maxZ) => {
    c.push({ id, floor, minX, maxX, minZ, maxZ });
  };
  add("p1-back", 0, -17.9, 17.9, -7.95, -7.68);
  add("p1-west", 0, -17.95, -17.65, -7.8, 2.9);
  add("p1-east", 0, 17.65, 17.95, -7.8, 2.9);
  add("p1-front-w1", 0, -17.7, -12.2, 0.12, 0.38);
  add("p1-front-w2", 0, -10.2, -0.6, 0.12, 0.38);
  add("p1-front-c", 0, 1.6, 12.8, 0.12, 0.38);
  add("p1-front-e", 0, 15, 17.7, 0.12, 0.38);
  for (const px of [-9.6, -5.6, -1.6, 2.4, 6.4, 10.4]) {
    add(`p1-pier-${px}`, 0, px - 0.36, px + 0.36, 2.28, 3.02);
  }
  add("p0-monument", 0, -2.35, 2.35, 6.25, 10.95);
  add("p1-landbank-atm", 0, -14.35, -13.35, 0.35, 1.26);
  add("p0-bed-w", 0, -9.2, -2, 2.45, 3.15);
  add("p0-bed-e", 0, 2.8, 10, 2.45, 3.15);
  for (const fp of PLAZA_FLAGPOLES) {
    add(`p0-flag-${fp.id}`, 0, fp.x - 0.24, fp.x + 0.24, fp.z - 0.24, fp.z + 0.24);
  }
  add("p0-memorial-stage", 0, 6.2, 10.6, 17.5, 19.3);
  add("p1-stair-n", 0, -7.8, -3.1, -6.05, -5.82);
  add("p1-stair-s", 0, -7.8, -3.1, -3.78, -3.55);
  add("p1-stair-back", 0, -7.9, -7.62, -5.9, -3.7);
  add("p1-desk-c", 0, -1.5, 2.5, -4.65, -3.75);
  add("p1-desk-w1", 0, -16.3, -13.1, -6.2, -5.3);
  add("p1-desk-w2", 0, -16.3, -13.1, -3.4, -2.5);
  add("p1-desk-m1", 0, 4.9, 7.1, -6, -5.1);
  add("p1-desk-m2", 0, 8.1, 10.3, -6, -5.1);
  add("p1-desk-e", 0, 11.8, 15.6, -4.85, -3.85);
  add("p2-back", 1, -17.9, 17.9, -7.95, -7.68);
  add("p2-west", 1, -17.95, -17.65, -7.8, 2.8);
  add("p2-east", 1, 17.65, 17.95, -7.8, 2.8);
  add("p2-balcony-rail", 1, -17.7, 17.7, 2.55, 2.85);
  add("p2-wall-w1", 1, -17.7, -8.4, 0.12, 0.38);
  add("p2-wall-w2", 1, -6.6, -0.6, 0.12, 0.38);
  add("p2-wall-c", 1, 1.6, 7.2, 0.12, 0.38);
  add("p2-wall-e", 1, 9, 17.7, 0.12, 0.38);
  add("p2-stair-n", 1, -7.5, -2.9, -6.05, -5.82);
  add("p2-stair-s", 1, -7.5, -2.9, -3.78, -3.55);
  add("p2-stair-e", 1, -3.15, -2.9, -5.9, -3.7);
  for (const px of [-9.6, -5.6, -1.6, 2.4, 6.4, 10.4]) {
    add(`p2-pier-${px}`, 1, px - 0.36, px + 0.36, 2.28, 2.85);
  }
  add("p2-pres-part-n", 1, 9.7, 9.95, -7.75, -2.6);
  add("p2-pres-part-s", 1, 9.7, 9.95, -0.3, 0.2);
  add("p2-conf-table", 1, -15.6, -10.6, -4.9, -3);
  add("p2-worker-1", 1, -1.4, 0.8, -6.1, -5.1);
  add("p2-worker-2", 1, 2.1, 4.3, -6.1, -5.1);
  add("p2-worker-3", 1, 5.6, 7.8, -6.1, -5.1);
  add("p2-pres-desk", 1, 12.2, 15.6, -5.6, -4.45);
  add("p2-pres-cred", 1, 16.8, 17.65, -6.4, -3.4);
  return c;
}
function getPlazaRoomLabelAt(x, z, floor, onStairs) {
  if (onStairs) return "Grand Atrium Staircase (1F <-> 2F)";
  if (floor === 1) {
    if (z > 0.3) return "2F Spacious Balcony Gallery";
    if (x < -9.5) return "2F West Conference Room";
    if (x >= 9.95) return "2F Office of the President";
    return "2F Staff Workstations & Hall";
  }
  if (z > 2.9) {
    if (Math.hypot(x, z - 8.6) < 4.5) return "Monument Ceremonial Plaza";
    return "Spacious Campus Front Lawn";
  }
  if (z > 0.3) return "1F Covered Colonnade Walkway";
  if (x < -9.5) return "1F West Green Atrium";
  if (x > 10.2) return "1F East Reception & Staff Office";
  return "1F Grand Service Hall";
}

// src/campus/campusLayout.ts
var CAMPUS_LOT_TRANSFORMS = {
  plaza: { x: 0, y: 0, z: -2, rotY: 0 },
  coe: { x: -6, y: 0, z: -126.5, rotY: 0 },
  osas: { x: -41, y: 0, z: -85, rotY: -Math.PI * 0.5 },
  house: { x: 52, y: 0.16, z: 91, rotY: Math.PI }
};
function makeLockedDoorSpec(cfg) {
  return {
    id: cfg.id,
    buildingKey: cfg.buildingKey,
    buildingLabel: cfg.buildingLabel,
    keyId: cfg.keyId,
    keyName: cfg.keyName,
    floor: 0,
    yBase: cfg.yBase,
    doorX: cfg.doorX,
    doorZ: cfg.doorZ,
    doorWidth: cfg.doorWidth,
    doorHeight: cfg.doorHeight,
    rotY: cfg.rotY,
    collider: {
      id: `lock-${cfg.id}`,
      floor: 0,
      minX: cfg.minX,
      maxX: cfg.maxX,
      minZ: cfg.minZ,
      maxZ: cfg.maxZ,
      lockedDoorId: cfg.id
    }
  };
}
var BUILDING_KEY_META = {
  "student-center": { keyId: "key-student-center", keyName: "Student Center Key" },
  annex: { keyId: "key-annex", keyName: "Annex Building Key" },
  abe: { keyId: "key-abe", keyName: "ABE Building Key" },
  "yellow-bldg": { keyId: "key-yellow-bldg", keyName: "Yellow Building Key" },
  sciencelab: { keyId: "key-sciencelab", keyName: "Science Lab Key" },
  "blue-bldg": { keyId: "key-blue-bldg", keyName: "Blue Building Key" },
  ccit: { keyId: "key-ccit", keyName: "CCIT Building Key" },
  "old-library": { keyId: "key-old-library", keyName: "Old Library Key" },
  plaza: { keyId: "key-plaza", keyName: "2F Campus Plaza Key" },
  library: { keyId: "key-library", keyName: "General Library Key" },
  registrar: { keyId: "key-registrar", keyName: "Registration Office Key" },
  cit: { keyId: "key-cit", keyName: "CIT Building Key" },
  "function-hall": { keyId: "key-function-hall", keyName: "Function Hall Key" },
  hostel: { keyId: "key-hostel", keyName: "Campus Hostel Key" },
  clinic: { keyId: "key-clinic", keyName: "Campus Clinic Key" },
  foodtech: { keyId: "key-foodtech", keyName: "Foodtech Building Key" },
  coe: { keyId: "key-coe", keyName: "College of Education Key" },
  osas: { keyId: "key-osas", keyName: "OSAS Building Key" },
  "graduate-school": { keyId: "key-graduate-school", keyName: "Graduate School Key" },
  engineering: { keyId: "key-engineering", keyName: "Engineering Building Key" },
  "computer-lab": { keyId: "key-computer-lab", keyName: "Computer Lab Key" },
  house: { keyId: "key-house", keyName: "3F House Master Key" }
};
function buildLockedBuildingDoorSpecs() {
  const specs = [];
  for (const lot of EXTRA_CAMPUS_LOTS) {
    if (lot.openAir || lot.openDoor) continue;
    const bKey = lot.key;
    const meta = BUILDING_KEY_META[bKey];
    const stairSpec = getTwoStoryStairSpec(lot);
    const yBase = stairSpec ? stairSpec.cyBase1 : 0.22;
    if (lot.key === "computer-lab") {
      const cl = COMPUTER_LAB_LAYOUT;
      const [dx2, dz2] = localToWorldPoint(lot, cl.doors.mainX, cl.frontZ);
      const [ax2, az2] = localToWorldPoint(lot, cl.doors.mainX - cl.doors.mainW * 0.5, cl.frontZ - 0.14);
      const [bx2, bz2] = localToWorldPoint(lot, cl.doors.mainX + cl.doors.mainW * 0.5, cl.frontZ + 0.14);
      specs.push(
        makeLockedDoorSpec({
          id: `door-${lot.key}`,
          buildingKey: bKey,
          buildingLabel: lot.label,
          keyId: meta.keyId,
          keyName: meta.keyName,
          yBase,
          doorX: dx2,
          doorZ: dz2,
          doorWidth: cl.doors.mainW,
          doorHeight: 2.35,
          rotY: lot.rotY,
          minX: Math.min(ax2, bx2),
          maxX: Math.max(ax2, bx2),
          minZ: Math.min(az2, bz2),
          maxZ: Math.max(az2, bz2)
        })
      );
      continue;
    }
    const plan = FIVE_ROOM_BUILDING_PLANS[lot.key];
    const doorHalf = 1.15;
    const [dx, dz] = localToWorldPoint(lot, lot.doorX, plan.frontZ);
    const [ax, az] = localToWorldPoint(lot, lot.doorX - doorHalf, plan.frontZ - 0.14);
    const [bx, bz] = localToWorldPoint(lot, lot.doorX + doorHalf, plan.frontZ + 0.14);
    specs.push(
      makeLockedDoorSpec({
        id: `door-${lot.key}`,
        buildingKey: bKey,
        buildingLabel: lot.label,
        keyId: meta.keyId,
        keyName: meta.keyName,
        yBase,
        doorX: dx,
        doorZ: dz,
        doorWidth: doorHalf * 2,
        doorHeight: 2.32,
        rotY: lot.rotY,
        minX: Math.min(ax, bx),
        maxX: Math.max(ax, bx),
        minZ: Math.min(az, bz),
        maxZ: Math.max(az, bz)
      })
    );
  }
  const plazaOrigin = CAMPUS_LOT_TRANSFORMS.plaza;
  for (const pd of [
    { id: "door-plaza-w", cx: -11.2, w: 2 },
    { id: "door-plaza-c", cx: 0.5, w: 2.2 },
    { id: "door-plaza-e", cx: 13.9, w: 2.2 }
  ]) {
    specs.push(
      makeLockedDoorSpec({
        id: pd.id,
        buildingKey: "plaza",
        buildingLabel: "2F Campus Plaza",
        keyId: BUILDING_KEY_META.plaza.keyId,
        keyName: BUILDING_KEY_META.plaza.keyName,
        yBase: PLAZA_CONSTANTS.slab1Y,
        doorX: plazaOrigin.x + pd.cx,
        doorZ: plazaOrigin.z + 0.25,
        doorWidth: pd.w,
        doorHeight: 2.45,
        rotY: 0,
        minX: plazaOrigin.x + pd.cx - pd.w * 0.5,
        maxX: plazaOrigin.x + pd.cx + pd.w * 0.5,
        minZ: plazaOrigin.z + 0.12,
        maxZ: plazaOrigin.z + 0.38
      })
    );
  }
  const coeOrigin = CAMPUS_LOT_TRANSFORMS.coe;
  specs.push(
    makeLockedDoorSpec({
      id: "door-coe",
      buildingKey: "coe",
      buildingLabel: "College of Education",
      keyId: BUILDING_KEY_META.coe.keyId,
      keyName: BUILDING_KEY_META.coe.keyName,
      yBase: COE_CONSTANTS.porchY,
      doorX: coeOrigin.x - 0.2,
      doorZ: coeOrigin.z + 1.085,
      doorWidth: 1.5,
      doorHeight: 2.35,
      rotY: 0,
      minX: coeOrigin.x - 0.95,
      maxX: coeOrigin.x + 0.55,
      minZ: coeOrigin.z + 0.95,
      maxZ: coeOrigin.z + 1.22
    })
  );
  const osasOrigin = CAMPUS_LOT_TRANSFORMS.osas;
  for (const od of [
    { id: "door-osas-l", cx: -2.525, w: 1.75 },
    { id: "door-osas-r", cx: 2.525, w: 1.75 }
  ]) {
    const [dx, dz] = localToWorldPoint(osasOrigin, od.cx, 0.92);
    const [ax, az] = localToWorldPoint(osasOrigin, od.cx - od.w * 0.5, 0.8);
    const [bx, bz] = localToWorldPoint(osasOrigin, od.cx + od.w * 0.5, 1.04);
    specs.push(
      makeLockedDoorSpec({
        id: od.id,
        buildingKey: "osas",
        buildingLabel: "OSAS Building",
        keyId: BUILDING_KEY_META.osas.keyId,
        keyName: BUILDING_KEY_META.osas.keyName,
        yBase: OSAS_CONSTANTS.porchY,
        doorX: dx,
        doorZ: dz,
        doorWidth: od.w,
        doorHeight: 2.32,
        rotY: osasOrigin.rotY,
        minX: Math.min(ax, bx),
        maxX: Math.max(ax, bx),
        minZ: Math.min(az, bz),
        maxZ: Math.max(az, bz)
      })
    );
  }
  const houseOrigin = CAMPUS_LOT_TRANSFORMS.house;
  specs.push(
    makeLockedDoorSpec({
      id: "door-house",
      buildingKey: "house",
      buildingLabel: "3F Haunted House",
      keyId: BUILDING_KEY_META.house.keyId,
      keyName: BUILDING_KEY_META.house.keyName,
      yBase: houseOrigin.y,
      doorX: houseOrigin.x,
      doorZ: houseOrigin.z - 5.6,
      doorWidth: 1.24,
      doorHeight: 2.24,
      rotY: Math.PI,
      minX: houseOrigin.x - 0.65,
      maxX: houseOrigin.x + 0.65,
      minZ: houseOrigin.z - 5.74,
      maxZ: houseOrigin.z - 5.46
    })
  );
  return specs;
}
var CAMPUS_LOCKED_DOOR_SPECS = buildLockedBuildingDoorSpecs();
var TRICYCLE_PLACEMENTS = [
  { id: "tri-01", x: -3.1, z: 311.5, yaw: 0.14, pose: "parked", cabColor: "#43733b", todaNumber: "281" },
  { id: "tri-02", x: 3.05, z: 314, yaw: -2.45, pose: "toppled-left", cabColor: "#2d5c57", todaNumber: "047", flickerHeadlight: true },
  { id: "tri-03", x: -3.1, z: 282, yaw: -0.08, pose: "parked", cabColor: "#8d6e29", todaNumber: "113" },
  { id: "tri-04", x: 3.1, z: 248, yaw: 2.95, pose: "parked", cabColor: "#6f2424", todaNumber: "319" },
  { id: "tri-05", x: -3, z: 215.5, yaw: 0.72, pose: "toppled-right", cabColor: "#43733b", todaNumber: "084", flickerHeadlight: true },
  { id: "tri-06", x: 3.1, z: 175, yaw: 3.05, pose: "parked", cabColor: "#27405e", todaNumber: "172" },
  { id: "tri-07", x: -3.1, z: 158, yaw: -0.22, pose: "toppled-upside", cabColor: "#8d6e29", todaNumber: "405" },
  { id: "tri-08", x: 3.1, z: 141, yaw: 2.78, pose: "parked", cabColor: "#43733b", todaNumber: "215" },
  { id: "tri-09", x: 3, z: 118.5, yaw: -1.15, pose: "toppled-left", cabColor: "#6f2424", todaNumber: "066" },
  { id: "tri-10", x: -3.1, z: 98, yaw: 0.35, pose: "toppled-right", cabColor: "#27405e", todaNumber: "512" },
  { id: "tri-11", x: 3.1, z: 80.5, yaw: 2.9, pose: "parked", cabColor: "#2d5c57", todaNumber: "098" },
  { id: "tri-12", x: -3.1, z: 61.5, yaw: -0.15, pose: "parked", cabColor: "#43733b", todaNumber: "334" },
  { id: "tri-13", x: 3.05, z: 53, yaw: 1.95, pose: "toppled-left", cabColor: "#8d6e29", todaNumber: "199", flickerHeadlight: true },
  { id: "tri-14", x: -24.5, z: 319.6, yaw: 1.35, pose: "toppled-upside", cabColor: "#6f2424", todaNumber: "260" },
  { id: "tri-15", x: -12.6, z: 27, yaw: -0.75, pose: "toppled-right", cabColor: "#43733b", todaNumber: "018" },
  { id: "tri-16", x: 12.6, z: 27, yaw: 2.35, pose: "parked", cabColor: "#27405e", todaNumber: "147" },
  { id: "tri-17", x: -18.5, z: -15.8, yaw: 1.52, pose: "parked", cabColor: "#8d6e29", todaNumber: "229" },
  { id: "tri-18", x: 18.5, z: -15.8, yaw: -1.35, pose: "toppled-left", cabColor: "#2d5c57", todaNumber: "308" },
  { id: "tri-19", x: -14, z: -112, yaw: 1.48, pose: "toppled-right", cabColor: "#6f2424", todaNumber: "055" },
  { id: "tri-20", x: 38.5, z: 86.2, yaw: 0.85, pose: "toppled-upside", cabColor: "#43733b", todaNumber: "666" },
  { id: "tri-21", x: 54, z: -6.5, yaw: 0.1, pose: "parked", cabColor: "#27405e", todaNumber: "410" },
  { id: "tri-22", x: -54, z: -31, yaw: 3, pose: "toppled-left", cabColor: "#8d6e29", todaNumber: "714" }
];
var PARK_ROAD_PTS = [
  [-2.5, 316],
  [-14, 316],
  [-23.5, 315.5],
  [-36, 312.5],
  [-46, 305],
  [-52, 297.5]
];
function sampleLoopArm(side, steps = 12) {
  const pts = [];
  const p0x = side * 11.4;
  const p0z = 34;
  const p1x = side * 44;
  const p1z = 32;
  const p2x = side * 56;
  const p2z = 7.5;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    pts.push([
      mt * mt * p0x + 2 * mt * t * p1x + t * t * p2x,
      mt * mt * p0z + 2 * mt * t * p1z + t * t * p2z
    ]);
  }
  return pts;
}
var LOOP_ARM_WEST_PTS = sampleLoopArm(-1);
var LOOP_ARM_EAST_PTS = sampleLoopArm(1);
var CAMPUS_ROAD_BOUNDS = {
  // Page 1 South Main Gate & Stitched Main Avenue (X: -4..+4, Z: 46.5..336)
  gateZ: 324,
  entranceRoadMinX: -4,
  entranceRoadMaxX: 4,
  entranceRoadMinZ: 46.5,
  entranceRoadMaxZ: 336,
  westSidewalkMinX: -6.2,
  westSidewalkMaxX: -4,
  eastSidewalkMinX: 4,
  eastSidewalkMaxX: 6.2,
  // Page 1 Curved DEBESMSCAT Park Branch Road & Inner Access Road (Classroom / Annex / Student Center)
  parkRoadHalfWidth: 2.4,
  parkCenterX: -53,
  parkCenterZ: 296,
  page1InnerRoadMinX: -26.5,
  page1InnerRoadMaxX: -20.5,
  page1InnerRoadMinZ: 254,
  page1InnerRoadMaxZ: 316,
  // Page 1 Student Center north turnoff spur (X: -29.0..-20.5, Z: 253.5..258.5)
  studentCenterSpurMinX: -29,
  studentCenterSpurMaxX: -20.5,
  studentCenterSpurMinZ: 253.5,
  studentCenterSpurMaxZ: 258.5,
  // Page 1 Classroom Row T-Driveway branching West off Main Avenue
  classroomDriveMinX: -27.5,
  classroomDriveMaxX: -4,
  classroomDriveMinZ: 226.5,
  classroomDriveMaxZ: 231.5,
  // Page 2 River & Walkable Concrete Bridge
  riverMinZ: 189,
  riverMaxZ: 199,
  bridgeMinZ: 188.5,
  bridgeMaxZ: 199.5,
  bridgeHalfWidth: 6.4,
  // Page 3 East Woods Paved Branch Road (Old Library / Yellow Bldg -> 3F House woods)
  eastBranchRoadMinX: 4,
  eastBranchRoadMaxX: 45,
  eastBranchRoadMinZ: 88.5,
  eastBranchRoadMaxZ: 93.5,
  // Page 4 Traffic Roundabout directly South of 2F Campus Plaza forecourt
  roundaboutCenterX: 0,
  roundaboutCenterZ: 34,
  roundaboutInnerR: 6.5,
  roundaboutOuterR: 13,
  // Page 4 Oval Perimeter Loop Road (West X=-56, East X=+56, North Top Z=-114, corner R=20)
  loopHalfWidth: 3.5,
  westLoopCenterX: -56,
  westLoopMinX: -59.5,
  westLoopMaxX: -52.5,
  eastLoopCenterX: 56,
  eastLoopMinX: 52.5,
  eastLoopMaxX: 59.5,
  loopStraightMinZ: -94,
  loopStraightMaxZ: 8,
  topLoopCenterZ: -114,
  topLoopMinZ: -117.5,
  topLoopMaxZ: -110.5,
  topLoopStraightHalfX: 36,
  topCornerRadius: 20,
  topCornerInnerR: 16.5,
  topCornerOuterR: 23.5,
  // Page 4 North Apex COE Entry Driveway
  coeDriveMinX: -8.5,
  coeDriveMaxX: -3.5,
  coeDriveMinZ: -123.5,
  coeDriveMaxZ: -114,
  // Inner Cross Road behind Plaza & fronting Gen Lib / Registrar / CIT
  crossRoadMinZ: -22,
  crossRoadMaxZ: -15,
  crossRoadCenterZ: -18.5,
  crossRoadMinX: -52.5,
  crossRoadMaxX: 52.5,
  // Athletic Field center inside upper loop
  groundCenterX: 0,
  groundCenterZ: -75,
  // Crosswalk coordinates across Entrance Avenue, Cross Road & North Loop
  entranceCrosswalkZs: [66, 100, 134, 168, 224, 260, 300],
  crossRoadCrosswalkXs: [-34, 0, 34],
  topLoopCrosswalkXs: [-24, 0, 24]
};
var CAMPUS_CONSTANTS = {
  playerHeight: 1.62,
  playerRadius: 0.28,
  groundY: 0,
  roadY: 0.035,
  sidewalkY: 0.06,
  // Spawn right inside Main Gate facing straight North up Entrance Avenue!
  spawnPosition: [0, 1.68, 318],
  spawnYaw: 0
};
function translateCollider(col, dx, dz, prefix) {
  return {
    ...col,
    id: `${prefix}-${col.id}`,
    minX: col.minX + dx,
    maxX: col.maxX + dx,
    minZ: col.minZ + dz,
    maxZ: col.maxZ + dz
  };
}
function rotateNegY90Collider(col, cx, cz, prefix) {
  return {
    ...col,
    id: `${prefix}-${col.id}`,
    minX: cx - col.maxZ,
    maxX: cx - col.minZ,
    minZ: cz + col.minX,
    maxZ: cz + col.maxX
  };
}
function rotate180Collider(col, cx, cz, prefix) {
  return {
    ...col,
    id: `${prefix}-${col.id}`,
    minX: cx - col.maxX,
    maxX: cx - col.minX,
    minZ: cz - col.maxZ,
    maxZ: cz - col.minZ
  };
}
function buildCampusColliders() {
  const colliders = [];
  for (const c of buildPlazaColliders()) {
    colliders.push(
      translateCollider(c, CAMPUS_LOT_TRANSFORMS.plaza.x, CAMPUS_LOT_TRANSFORMS.plaza.z, "campus-plaza")
    );
  }
  for (const c of buildCoeColliders()) {
    colliders.push(
      translateCollider(c, CAMPUS_LOT_TRANSFORMS.coe.x, CAMPUS_LOT_TRANSFORMS.coe.z, "campus-coe")
    );
  }
  for (const c of buildOsasColliders()) {
    colliders.push(
      rotateNegY90Collider(c, CAMPUS_LOT_TRANSFORMS.osas.x, CAMPUS_LOT_TRANSFORMS.osas.z, "campus-osas")
    );
  }
  for (const c of buildHouseColliders()) {
    colliders.push(
      rotate180Collider(
        c,
        CAMPUS_LOT_TRANSFORMS.house.x,
        CAMPUS_LOT_TRANSFORMS.house.z,
        "campus-house"
      )
    );
  }
  for (const dir of [-1, 1]) {
    colliders.push({
      id: `campus-gate-pier-${dir < 0 ? "w" : "e"}`,
      floor: 0,
      minX: dir * 5.2 - 0.8,
      maxX: dir * 5.2 + 0.8,
      minZ: CAMPUS_ROAD_BOUNDS.gateZ - 0.9,
      maxZ: CAMPUS_ROAD_BOUNDS.gateZ + 0.9
    });
    colliders.push({
      id: `campus-south-fence-${dir < 0 ? "w" : "e"}`,
      floor: 0,
      minX: dir < 0 ? -92 : 5.2,
      maxX: dir < 0 ? -5.2 : 92,
      minZ: CAMPUS_ROAD_BOUNDS.gateZ - 0.32,
      maxZ: CAMPUS_ROAD_BOUNDS.gateZ + 0.32
    });
  }
  colliders.push({
    id: "campus-main-gate-lock",
    floor: 0,
    minX: -4.85,
    maxX: 4.85,
    minZ: CAMPUS_ROAD_BOUNDS.gateZ - 0.25,
    maxZ: CAMPUS_ROAD_BOUNDS.gateZ + 0.25,
    isMainGateLock: true
  });
  for (const door of CAMPUS_LOCKED_DOOR_SPECS) {
    colliders.push(door.collider);
  }
  colliders.push(...buildExtraBuildingColliders());
  for (const tri of TRICYCLE_PLACEMENTS) {
    const absCos = Math.abs(Math.cos(tri.yaw));
    const absSin = Math.abs(Math.sin(tri.yaw));
    const localHalfW = tri.pose === "parked" ? 0.78 : 0.85;
    const localHalfD = 1.02;
    const hw = absCos * localHalfW + absSin * localHalfD;
    const hd = absSin * localHalfW + absCos * localHalfD;
    colliders.push({
      id: `campus-tricycle-${tri.id}`,
      floor: 0,
      minX: tri.x - hw,
      maxX: tri.x + hw,
      minZ: tri.z - hd,
      maxZ: tri.z + hd
    });
  }
  colliders.push(
    // River North & South bank barriers outside Bridge (Bridge gap X: -6.4..+6.4 is open!)
    { id: "river-bank-w-s", floor: 0, minX: -92, maxX: -6.4, minZ: 198.7, maxZ: 199.4 },
    { id: "river-bank-w-n", floor: 0, minX: -92, maxX: -6.4, minZ: 188.6, maxZ: 189.3 },
    { id: "river-bank-e-s", floor: 0, minX: 6.4, maxX: 92, minZ: 198.7, maxZ: 199.4 },
    { id: "river-bank-e-n", floor: 0, minX: 6.4, maxX: 92, minZ: 188.6, maxZ: 189.3 },
    // Bridge side railings keeping player on the bridge
    { id: "bridge-rail-w", floor: 0, minX: -6.55, maxX: -6.15, minZ: 188.5, maxZ: 199.5 },
    { id: "bridge-rail-e", floor: 0, minX: 6.15, maxX: 6.55, minZ: 188.5, maxZ: 199.5 },
    // Page 2 Stone Wall North of River (-15, 186) & East River Dam Unit (+14.5, 194)
    { id: "landmark-river-wall", floor: 0, minX: -18.4, maxX: -11.6, minZ: 185.55, maxZ: 186.45 },
    { id: "landmark-river-dam", floor: 0, minX: 11.5, maxX: 17.5, minZ: 190.5, maxZ: 197.5 },
    // Page 1 Guard House / Tent East beside Main Gate
    { id: "landmark-guardhouse", floor: 0, minX: 9.8, maxX: 13.2, minZ: 315.5, maxZ: 318.5 },
    // Page 1 Rice Field & Roadside Tree Enclosures (X: -18.5..-6.5)
    { id: "ricefield-wall-e", floor: 0, minX: -6.8, maxX: -6.4, minZ: 248, maxZ: 274 },
    { id: "ricefield-wall-w", floor: 0, minX: -18.7, maxX: -18.3, minZ: 248, maxZ: 274 },
    // Page 1 Fenced Enclosure #1 (South near Gate, X: -18.5..-6.5, Z: 294..310)
    { id: "p1-enc1-n", floor: 0, minX: -18.6, maxX: -6.4, minZ: 293.85, maxZ: 294.15 },
    { id: "p1-enc1-s", floor: 0, minX: -18.6, maxX: -6.4, minZ: 309.85, maxZ: 310.15 },
    { id: "p1-enc1-e", floor: 0, minX: -6.65, maxX: -6.35, minZ: 294, maxZ: 310 },
    { id: "p1-enc1-w", floor: 0, minX: -18.65, maxX: -18.35, minZ: 294, maxZ: 310 },
    // Page 1 Fenced Enclosure #2 (South of Rice Field, X: -18.5..-6.5, Z: 276..290)
    { id: "p1-enc2-n", floor: 0, minX: -18.6, maxX: -6.4, minZ: 275.85, maxZ: 276.15 },
    { id: "p1-enc2-s", floor: 0, minX: -18.6, maxX: -6.4, minZ: 289.85, maxZ: 290.15 },
    { id: "p1-enc2-e", floor: 0, minX: -6.65, maxX: -6.35, minZ: 276, maxZ: 290 },
    { id: "p1-enc2-w", floor: 0, minX: -18.65, maxX: -18.35, minZ: 276, maxZ: 290 },
    // Page 1-3 Roadside Fence segments with open doorway gaps along Entrance Avenue
    { id: "fence-w-p2-south", floor: 0, minX: -12.8, maxX: -12.5, minZ: 175, maxZ: 182 },
    { id: "fence-w-p2-mid", floor: 0, minX: -12.8, maxX: -12.5, minZ: 152.5, maxZ: 170.5 },
    { id: "fence-w-p3-ccit", floor: 0, minX: -12.8, maxX: -12.5, minZ: 130.5, maxZ: 147 },
    { id: "fence-w-p3-blue", floor: 0, minX: -12.8, maxX: -12.5, minZ: 97.5, maxZ: 105 },
    { id: "fence-w-p3-func", floor: 0, minX: -12.8, maxX: -12.5, minZ: 70, maxZ: 77 },
    // Page 3 Courtyard Table & Benches
    { id: "landmark-west-table", floor: 0, minX: -11.1, maxX: -9.3, minZ: 109.8, maxZ: 111.2 },
    { id: "landmark-west-chair", floor: 0, minX: -11.3, maxX: -9.1, minZ: 80.1, maxZ: 80.9 },
    { id: "landmark-east-chair", floor: 0, minX: 8.1, maxX: 10.3, minZ: 122.6, maxZ: 123.4 },
    ...[-10, -6, -2, 2, 6, 10].map((px, idx) => ({
      id: `plaza-stand-${idx}`,
      floor: 0,
      minX: px - 0.45,
      maxX: px + 0.45,
      minZ: 11.05,
      maxZ: 11.95
    })),
    { id: "plaza-pond", floor: 0, minX: -18.2, maxX: -13.8, minZ: 8.8, maxZ: 13.2 },
    // Grounded Outdoor Starter Pickup Furniture (Guard Desk, Crates, Bench, Roundabout Map Table)
    { id: "outdoor-guard-desk", floor: 0, minX: -5.08, maxX: -4.22, minZ: 317.22, maxZ: 317.78 },
    { id: "outdoor-tri-crate", floor: 0, minX: 4.21, maxX: 4.89, minZ: 314.53, maxZ: 315.07 },
    { id: "outdoor-west-bench", floor: 0, minX: -8.8, maxX: -7.6, minZ: 245.23, maxZ: 245.77 },
    { id: "outdoor-east-crate", floor: 0, minX: 10.79, maxX: 11.61, minZ: 134.69, maxZ: 135.31 },
    { id: "outdoor-roundabout-table", floor: 0, minX: -0.48, maxX: 0.48, minZ: 29.18, maxZ: 29.82 },
    { id: "outdoor-eastwoods-crate", floor: 0, minX: 29.16, maxX: 29.84, minZ: 86.23, maxZ: 86.77 }
  );
  return colliders;
}
function isInHouseLotBounds(wx, wz) {
  const hx = CAMPUS_LOT_TRANSFORMS.house.x;
  const hz = CAMPUS_LOT_TRANSFORMS.house.z;
  return Math.abs(wx - hx) <= 6.2 && Math.abs(wz - hz) <= 8.2;
}
function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}
function isOnCampusRoadSurface(wx, wz) {
  const r = CAMPUS_ROAD_BOUNDS;
  if (wx >= r.entranceRoadMinX && wx <= r.entranceRoadMaxX && wz >= r.entranceRoadMinZ && wz <= r.entranceRoadMaxZ) {
    return true;
  }
  for (let i = 0; i < PARK_ROAD_PTS.length - 1; i++) {
    if (distToSegment(wx, wz, PARK_ROAD_PTS[i][0], PARK_ROAD_PTS[i][1], PARK_ROAD_PTS[i + 1][0], PARK_ROAD_PTS[i + 1][1]) <= r.parkRoadHalfWidth) {
      return true;
    }
  }
  if (wx >= r.page1InnerRoadMinX && wx <= r.page1InnerRoadMaxX && wz >= r.page1InnerRoadMinZ && wz <= r.page1InnerRoadMaxZ || wx >= r.studentCenterSpurMinX && wx <= r.studentCenterSpurMaxX && wz >= r.studentCenterSpurMinZ && wz <= r.studentCenterSpurMaxZ || wx >= r.classroomDriveMinX && wx <= r.classroomDriveMaxX && wz >= r.classroomDriveMinZ && wz <= r.classroomDriveMaxZ) {
    return true;
  }
  if (wx >= r.eastBranchRoadMinX && wx <= r.eastBranchRoadMaxX && wz >= r.eastBranchRoadMinZ && wz <= r.eastBranchRoadMaxZ) {
    return true;
  }
  const roundDist = Math.hypot(wx - r.roundaboutCenterX, wz - r.roundaboutCenterZ);
  if (roundDist >= r.roundaboutInnerR && roundDist <= r.roundaboutOuterR) {
    return true;
  }
  for (const pts of [LOOP_ARM_WEST_PTS, LOOP_ARM_EAST_PTS]) {
    for (let i = 0; i < pts.length - 1; i++) {
      if (distToSegment(wx, wz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) <= r.loopHalfWidth) {
        return true;
      }
    }
  }
  if (wz >= r.loopStraightMinZ && wz <= r.loopStraightMaxZ && (wx >= r.westLoopMinX && wx <= r.westLoopMaxX || wx >= r.eastLoopMinX && wx <= r.eastLoopMaxX)) {
    return true;
  }
  if (wx >= -r.topLoopStraightHalfX && wx <= r.topLoopStraightHalfX && wz >= r.topLoopMinZ && wz <= r.topLoopMaxZ || wx >= r.coeDriveMinX && wx <= r.coeDriveMaxX && wz >= r.coeDriveMinZ && wz <= r.coeDriveMaxZ) {
    return true;
  }
  if (wz < r.loopStraightMinZ) {
    for (const dir of [-1, 1]) {
      const cx = dir * r.topLoopStraightHalfX;
      const cz = r.loopStraightMinZ;
      if (dir < 0 && wx <= cx || dir > 0 && wx >= cx) {
        const d = Math.hypot(wx - cx, wz - cz);
        if (d >= r.topCornerInnerR && d <= r.topCornerOuterR) {
          return true;
        }
      }
    }
  }
  if (wx >= r.crossRoadMinX && wx <= r.crossRoadMaxX && wz >= r.crossRoadMinZ && wz <= r.crossRoadMaxZ) {
    return true;
  }
  return false;
}
function stepCampusWalkMovement(currX, currZ, currFloor, nextX, nextZ, radius, colliders, lockState) {
  const clampedX = Math.max(-92, Math.min(92, nextX));
  const clampedZ = Math.max(-140, Math.min(336, nextZ));
  const plazaOrigin = CAMPUS_LOT_TRANSFORMS.plaza;
  const currPlazaLocalX = currX - plazaOrigin.x;
  const currPlazaLocalZ = currZ - plazaOrigin.z;
  const nextPlazaLocalX = clampedX - plazaOrigin.x;
  const nextPlazaLocalZ = clampedZ - plazaOrigin.z;
  const inPlazaStairChannel = currPlazaLocalX >= PLAZA_CONSTANTS.stairMinX - 0.45 && currPlazaLocalX <= PLAZA_CONSTANTS.stairMaxX + 0.45 && currPlazaLocalZ >= PLAZA_CONSTANTS.stairMinZ && currPlazaLocalZ <= PLAZA_CONSTANTS.stairMaxZ;
  let inTwoStoryExtraLot = false;
  for (const lot of EXTRA_CAMPUS_LOTS) {
    if (lot.floors !== 2 || lot.openAir) continue;
    const [clx, clz] = worldToLocalPoint(lot, currX, currZ);
    const [nlx, nlz] = worldToLocalPoint(lot, clampedX, clampedZ);
    const hw = lot.width * 0.5 + 0.35;
    const hd = lot.depth * 0.5 + 0.35;
    if (Math.abs(clx) <= hw && Math.abs(clz) <= hd || Math.abs(nlx) <= hw && Math.abs(nlz) <= hd) {
      inTwoStoryExtraLot = true;
      break;
    }
  }
  const houseCenter = CAMPUS_LOT_TRANSFORMS.house;
  const inHouseZone = isInHouseLotBounds(currX, currZ) || isInHouseLotBounds(clampedX, clampedZ);
  let activeFloor = currFloor;
  let houseOnStairs = false;
  if (inHouseZone) {
    const localNextX = houseCenter.x - clampedX;
    const localNextZ = houseCenter.z - clampedZ;
    const preV = resolvePlayerVerticalState(localNextX, localNextZ, currFloor);
    activeFloor = preV.activeFloor;
    houseOnStairs = preV.onStairs;
  } else if (!inTwoStoryExtraLot && (Math.abs(nextPlazaLocalX) > 18.2 || nextPlazaLocalZ > 3.2 || nextPlazaLocalZ < -8.2)) {
    activeFloor = 0;
  }
  const activeColliders = colliders.filter((col) => {
    if (col.floor !== activeFloor) return false;
    if (col.isExitDoor) return false;
    if (col.isMainGateLock && (!lockState || lockState.gateUnlocked)) return false;
    if (col.lockedDoorId && (!lockState || lockState.unlockedDoors.has(col.lockedDoorId))) {
      return false;
    }
    if (inPlazaStairChannel && col.id.startsWith("campus-plaza-p") && col.id.includes("stair")) {
      return false;
    }
    if (houseOnStairs && col.id.includes("-block-")) return false;
    return true;
  });
  const resolved = resolveCircleCollision(
    clampedX,
    clampedZ,
    activeFloor,
    radius,
    activeColliders,
    true,
    houseOnStairs
  );
  let rx = resolved.x;
  let rz = resolved.z;
  if (inHouseZone && houseOnStairs) {
    const localRx = houseCenter.x - rx;
    const localRz = houseCenter.z - rz;
    const activeStair = HOUSE_STAIRS.find(
      (s) => (currFloor === s.fromFloor || currFloor === s.toFloor) && localRx >= s.minX - 0.35 && localRx <= s.maxX + 0.35
    );
    if (activeStair) {
      const zMin = Math.min(activeStair.topZ, activeStair.bottomZ);
      const zMax = Math.max(activeStair.topZ, activeStair.bottomZ);
      if (localRz > zMin + 0.15 && localRz < zMax - 0.15) {
        const clampedLocalX = Math.max(
          activeStair.minX + 0.2,
          Math.min(activeStair.maxX - 0.2, localRx)
        );
        rx = houseCenter.x - clampedLocalX;
      }
    }
  }
  if (isInHouseLotBounds(rx, rz)) {
    const lx = houseCenter.x - rx;
    const lz = houseCenter.z - rz;
    if (lz <= 5.65 && Math.abs(lx) <= 6.1) {
      const postV = resolvePlayerVerticalState(lx, lz, activeFloor);
      return {
        x: rx,
        z: rz,
        floor: postV.activeFloor,
        floorY: postV.floorY + houseCenter.y,
        onStairs: postV.onStairs
      };
    }
    let porchY = 0;
    if (lz <= 8.05 && Math.abs(lx) <= 2.3) porchY = 0.1;
    else if (lz <= 8.45 && Math.abs(lx) <= 1.2) porchY = 0.05;
    return { x: rx, z: rz, floor: 0, floorY: porchY, onStairs: false };
  }
  const rxPlazaLocal = rx - plazaOrigin.x;
  const rzPlazaLocal = rz - plazaOrigin.z;
  if (Math.abs(rxPlazaLocal) <= 17.95 && rzPlazaLocal >= -7.95 && rzPlazaLocal <= 2.95) {
    const onStairsNow = rxPlazaLocal >= PLAZA_CONSTANTS.stairMinX - 0.1 && rxPlazaLocal <= PLAZA_CONSTANTS.stairMaxX + 0.1 && rzPlazaLocal >= PLAZA_CONSTANTS.stairMinZ + 0.1 && rzPlazaLocal <= PLAZA_CONSTANTS.stairMaxZ - 0.1;
    if (onStairsNow) {
      const t = Math.max(
        0,
        Math.min(
          1,
          (PLAZA_CONSTANTS.stairMaxX - rxPlazaLocal) / (PLAZA_CONSTANTS.stairMaxX - PLAZA_CONSTANTS.stairMinX)
        )
      );
      return {
        x: rx,
        z: rz,
        floor: t >= 0.5 ? 1 : 0,
        floorY: PLAZA_CONSTANTS.slab1Y + t * (PLAZA_CONSTANTS.floor2Y - PLAZA_CONSTANTS.slab1Y),
        onStairs: true
      };
    }
    const nextFloor = activeFloor >= 1 ? 1 : 0;
    return {
      x: rx,
      z: rz,
      floor: nextFloor,
      floorY: nextFloor === 1 ? PLAZA_CONSTANTS.floor2Y : PLAZA_CONSTANTS.slab1Y,
      onStairs: false
    };
  }
  const coeLocalX = rx - CAMPUS_LOT_TRANSFORMS.coe.x;
  const coeLocalZ = rz - CAMPUS_LOT_TRANSFORMS.coe.z;
  if (coeLocalX >= -12.55 && coeLocalX <= 12.6 && coeLocalZ >= -5.1 && coeLocalZ <= 3.55) {
    let floorY = COE_CONSTANTS.groundY;
    if (coeLocalZ <= 3.15) floorY = COE_CONSTANTS.porchY;
    else if (Math.abs(coeLocalX) <= 2.9) floorY = COE_CONSTANTS.stepY;
    return { x: rx, z: rz, floor: 0, floorY, onStairs: false };
  }
  const [osasLocalX, osasLocalZ] = worldToLocalPoint(CAMPUS_LOT_TRANSFORMS.osas, rx, rz);
  if (Math.abs(osasLocalX) <= 10.9 && osasLocalZ >= -4.5 && osasLocalZ <= 2.65) {
    return { x: rx, z: rz, floor: 0, floorY: OSAS_CONSTANTS.porchY, onStairs: false };
  }
  for (const lot of EXTRA_CAMPUS_LOTS) {
    const [lx, lz] = worldToLocalPoint(lot, rx, rz);
    if (Math.abs(lx) <= lot.width * 0.5 + 0.25 && Math.abs(lz) <= lot.depth * 0.5 + 0.25) {
      const stairSpec = getTwoStoryStairSpec(lot);
      if (stairSpec) {
        const onStairsNow = lx >= stairSpec.stairMinX - 0.1 && lx <= stairSpec.stairMaxX + 0.1 && lz >= stairSpec.stairMinZ - 0.05 && lz <= stairSpec.stairMaxZ + 0.05;
        if (onStairsNow) {
          const t = Math.max(
            0,
            Math.min(
              1,
              (lx - stairSpec.stairMinX) / (stairSpec.stairMaxX - stairSpec.stairMinX)
            )
          );
          return {
            x: rx,
            z: rz,
            floor: t >= 0.5 ? 1 : 0,
            floorY: stairSpec.cyBase1 + t * (stairSpec.cyBase2 - stairSpec.cyBase1),
            onStairs: true
          };
        }
        const nextFloor = activeFloor >= 1 ? 1 : 0;
        return {
          x: rx,
          z: rz,
          floor: nextFloor,
          floorY: nextFloor === 1 ? stairSpec.cyBase2 : stairSpec.cyBase1,
          onStairs: false
        };
      }
      return {
        x: rx,
        z: rz,
        floor: 0,
        floorY: lot.openAir ? 0.14 : 0.22,
        onStairs: false
      };
    }
  }
  let groundY = CAMPUS_CONSTANTS.groundY;
  if (Math.abs(rx) <= CAMPUS_ROAD_BOUNDS.bridgeHalfWidth && rz >= CAMPUS_ROAD_BOUNDS.bridgeMinZ && rz <= CAMPUS_ROAD_BOUNDS.bridgeMaxZ) {
    groundY = 0.04;
  } else if (isOnCampusRoadSurface(rx, rz)) {
    groundY = CAMPUS_CONSTANTS.roadY;
  } else if (rz >= 46.5 && rz <= 336 && (rx >= CAMPUS_ROAD_BOUNDS.westSidewalkMinX && rx <= CAMPUS_ROAD_BOUNDS.westSidewalkMaxX || rx >= CAMPUS_ROAD_BOUNDS.eastSidewalkMinX && rx <= CAMPUS_ROAD_BOUNDS.eastSidewalkMaxX)) {
    groundY = CAMPUS_CONSTANTS.sidewalkY;
  }
  return { x: rx, z: rz, floor: 0, floorY: groundY, onStairs: false };
}
function getCampusRoomLabelAt(x, z, floor, onStairs) {
  const hx = CAMPUS_LOT_TRANSFORMS.house.x;
  const hz = CAMPUS_LOT_TRANSFORMS.house.z;
  if (Math.abs(x - hx) <= 6.2 && Math.abs(z - hz) <= 8.2) {
    const lx = hx - x;
    const lz = hz - z;
    if (lz > 5.65) return "3F House Porch & East Woods";
    return `3F House \xB7 ${getRoomLabelAt(lx, lz, floor, onStairs)}`;
  }
  if (Math.abs(z - CAMPUS_ROAD_BOUNDS.gateZ) <= 2.2 && Math.abs(x) <= 6.5) {
    return "DEBESMSCAT Main Gate";
  }
  if (x >= 9 && x <= 14 && z >= 314.5 && z <= 320) {
    return "Guard House & Tent";
  }
  if (Math.hypot(x - CAMPUS_ROAD_BOUNDS.parkCenterX, z - CAMPUS_ROAD_BOUNDS.parkCenterZ) <= 13) {
    return "DEBESMSCAT Park";
  }
  if (Math.abs(x) <= CAMPUS_ROAD_BOUNDS.bridgeHalfWidth && z >= CAMPUS_ROAD_BOUNDS.bridgeMinZ && z <= CAMPUS_ROAD_BOUNDS.bridgeMaxZ) {
    return "Campus River Bridge";
  }
  if (z >= CAMPUS_ROAD_BOUNDS.riverMinZ && z <= CAMPUS_ROAD_BOUNDS.riverMaxZ) {
    return x > 9 ? "River Dam Unit" : "DEBESMSCAT River";
  }
  if (isOnCampusRoadSurface(x, z)) {
    if (Math.hypot(x, z - CAMPUS_ROAD_BOUNDS.roundaboutCenterZ) <= CAMPUS_ROAD_BOUNDS.roundaboutOuterR + 0.5) {
      return "Plaza Roundabout";
    }
    if (x >= CAMPUS_ROAD_BOUNDS.eastBranchRoadMinX && x <= CAMPUS_ROAD_BOUNDS.eastBranchRoadMaxX && z >= CAMPUS_ROAD_BOUNDS.eastBranchRoadMinZ && z <= CAMPUS_ROAD_BOUNDS.eastBranchRoadMaxZ) {
      return "East Woods Branch Road";
    }
    if (x >= CAMPUS_ROAD_BOUNDS.classroomDriveMinX && x <= CAMPUS_ROAD_BOUNDS.classroomDriveMaxX && z >= CAMPUS_ROAD_BOUNDS.classroomDriveMinZ && z <= CAMPUS_ROAD_BOUNDS.classroomDriveMaxZ) {
      return "Classroom West Driveway";
    }
    if (x <= -18 && z >= 253 && z <= 318 && z <= 312.5) {
      return "West Annex Access Road";
    }
    if (z >= 294 && x < -6.5) {
      return "DEBESMSCAT Park Road";
    }
    if (z >= 46.5) {
      return "Main Entrance Avenue";
    }
    if (z >= CAMPUS_ROAD_BOUNDS.crossRoadMinZ && z <= CAMPUS_ROAD_BOUNDS.crossRoadMaxZ && Math.abs(x) <= 52.5) {
      return "Plaza Inner Cross Road";
    }
    if (z <= CAMPUS_ROAD_BOUNDS.topLoopMaxZ) {
      return "North Loop Road (Educ / Gym)";
    }
    return x < 0 ? "West Campus Loop Road" : "East Campus Loop Road";
  }
  if (x >= -18.5 && x <= -6.5 && z >= 248 && z <= 274) {
    return "Campus Rice Field";
  }
  if (x >= -21 && x <= -8 && z >= 203 && z <= 216) {
    return "West Campus Garden";
  }
  if (z <= -118 && x >= CAMPUS_LOT_TRANSFORMS.coe.x - 12.6 && x <= CAMPUS_LOT_TRANSFORMS.coe.x + 13) {
    const label = getCoeRoomLabelAt(
      x - CAMPUS_LOT_TRANSFORMS.coe.x,
      z - CAMPUS_LOT_TRANSFORMS.coe.z
    );
    return label === "COE Campus Lawn" ? "College of Education Grounds" : label;
  }
  const [osasLx, osasLz] = worldToLocalPoint(CAMPUS_LOT_TRANSFORMS.osas, x, z);
  if (Math.abs(osasLx) <= 11.8 && osasLz >= -5.2 && osasLz <= 4.5) {
    const label = getOsasRoomLabelAt(osasLx, osasLz);
    return label === "OSAS Lawn & Stepping Path" ? "OSAS Grounds" : label;
  }
  if (Math.abs(x) <= 20 && z >= -14 && z <= 10.5) {
    return getPlazaRoomLabelAt(
      x - CAMPUS_LOT_TRANSFORMS.plaza.x,
      z - CAMPUS_LOT_TRANSFORMS.plaza.z,
      floor,
      onStairs
    );
  }
  const extraLabel = getExtraBuildingLabelAt(x, z, floor);
  if (extraLabel) {
    return onStairs ? `${extraLabel} (Stairs)` : extraLabel;
  }
  if (Math.abs(x) <= 18 && z >= -86 && z <= -64) {
    return "DEBESMSCAT Athletic Field";
  }
  return "DEBESMSCAT Campus Grounds";
}

// src/campus/tricycleBuilder.ts
import * as THREE2 from "three";
function createBodyTexture(baseHex, maxAnisotropy, seed) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  const rng = createSeededRng(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const r = 2 + rng() * 8;
    ctx.fillStyle = rng() < 0.52 ? "rgba(14, 16, 12, 0.24)" : rng() < 0.82 ? "rgba(72, 42, 22, 0.22)" : "rgba(215, 220, 200, 0.08)";
    ctx.fillRect(x, y, r, r * (0.7 + rng()));
  }
  for (let s = 0; s < 24; s++) {
    const sx = rng() * 256;
    const sy = rng() * 110;
    const sh = 50 + rng() * 140;
    const g = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    g.addColorStop(0, "rgba(58, 28, 14, 0.45)");
    g.addColorStop(0.5, "rgba(18, 20, 14, 0.28)");
    g.addColorStop(1, "rgba(18, 20, 14, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(sx, sy, 2 + rng() * 5, sh);
  }
  ctx.strokeStyle = "rgba(42, 28, 20, 0.55)";
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 12; k++) {
    const x0 = rng() * 256;
    const y0 = rng() * 256;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + (rng() - 0.5) * 34, y0 + (rng() - 0.5) * 18);
    ctx.stroke();
  }
  const tex = new THREE2.CanvasTexture(c);
  tex.colorSpace = THREE2.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}
function createFrontNoseTexture(baseHex, todaNumber, maxAnisotropy, seed) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  const rng = createSeededRng(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  const mudGrad = ctx.createLinearGradient(0, 150, 0, 256);
  mudGrad.addColorStop(0, "rgba(20, 18, 12, 0)");
  mudGrad.addColorStop(1, "rgba(22, 18, 12, 0.65)");
  ctx.fillStyle = mudGrad;
  ctx.fillRect(0, 150, 256, 106);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rng() < 0.6 ? "rgba(15, 16, 12, 0.25)" : "rgba(78, 40, 18, 0.22)";
    ctx.fillRect(rng() * 256, rng() * 256, 2 + rng() * 6, 2 + rng() * 7);
  }
  ctx.save();
  ctx.fillStyle = "rgba(232, 228, 214, 0.86)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 22px system-ui, sans-serif";
  ctx.fillText("DEBESMSCAT", 128, 46);
  ctx.font = "800 17px system-ui, sans-serif";
  ctx.fillText("TODA", 128, 72);
  ctx.font = "900 76px Impact, system-ui, sans-serif";
  ctx.fillText(todaNumber, 128, 144);
  ctx.fillStyle = "rgba(224, 220, 206, 0.78)";
  ctx.font = "italic 700 24px Georgia, serif";
  ctx.fillText("Masbate", 128, 204);
  ctx.restore();
  for (let s = 0; s < 14; s++) {
    const sx = rng() * 256;
    ctx.fillStyle = "rgba(16, 16, 12, 0.28)";
    ctx.fillRect(sx, rng() * 140, 2 + rng() * 4, 40 + rng() * 110);
  }
  const tex = new THREE2.CanvasTexture(c);
  tex.colorSpace = THREE2.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}
function createCrackedWindshieldTexture(maxAnisotropy) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext("2d");
  const rng = createSeededRng(409);
  ctx.fillStyle = "#1b2c2a";
  ctx.fillRect(0, 0, 256, 192);
  const edge = ctx.createRadialGradient(128, 96, 36, 128, 96, 150);
  edge.addColorStop(0, "rgba(38, 60, 56, 0.35)");
  edge.addColorStop(1, "rgba(14, 18, 16, 0.85)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, 256, 192);
  const cx = 165;
  const cy = 62;
  ctx.strokeStyle = "rgba(205, 224, 222, 0.72)";
  ctx.lineWidth = 1.6;
  for (let ray = 0; ray < 9; ray++) {
    const ang = ray / 9 * Math.PI * 2 + rng() * 0.3;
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
  const tex = new THREE2.CanvasTexture(c);
  tex.colorSpace = THREE2.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}
function computeLowestCornerY(rx, rz) {
  const euler = new THREE2.Euler(rx, 0, rz, "XYZ");
  const vec = new THREE2.Vector3();
  let minY = Infinity;
  for (const x of [-0.88, 0.66]) {
    for (const y of [0, 1.64]) {
      for (const z of [-0.94, 1.06]) {
        vec.set(x, y, z).applyEuler(euler);
        if (vec.y < minY) minY = vec.y;
      }
    }
  }
  return minY;
}
function buildCampusTricycles(placements, maxAnisotropy, isSoftwareGl) {
  const geometries = [];
  const materials = [];
  const textures = [];
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };
  const setShadow = (obj) => {
    obj.traverse((child) => {
      if (child instanceof THREE2.Mesh) {
        child.castShadow = !isSoftwareGl;
        child.receiveShadow = !isSoftwareGl;
      }
    });
    return obj;
  };
  const windshieldTex = createCrackedWindshieldTexture(maxAnisotropy);
  textures.push(windshieldTex);
  const tireMat = trackMat(
    new THREE2.MeshStandardMaterial({ color: 1316119, roughness: 0.92, metalness: 0.05 })
  );
  const rimChromeMat = trackMat(
    new THREE2.MeshStandardMaterial({ color: 8093831, roughness: 0.42, metalness: 0.72 })
  );
  const frameSteelMat = trackMat(
    new THREE2.MeshStandardMaterial({ color: 2237738, roughness: 0.65, metalness: 0.48 })
  );
  const rustSteelMat = trackMat(
    new THREE2.MeshStandardMaterial({ color: 4927265, roughness: 0.86, metalness: 0.34 })
  );
  const engineMat = trackMat(
    new THREE2.MeshStandardMaterial({ color: 4540752, roughness: 0.58, metalness: 0.56 })
  );
  const tankMat = trackMat(
    new THREE2.MeshStandardMaterial({ color: 6035741, roughness: 0.52, metalness: 0.25 })
  );
  const seatMat = trackMat(
    new THREE2.MeshStandardMaterial({ color: 1842985, roughness: 0.88, metalness: 0.04 })
  );
  const trimWhiteMat = trackMat(
    new THREE2.MeshStandardMaterial({ color: 12171438, roughness: 0.75, metalness: 0.08 })
  );
  const canopyTopMat = trackMat(
    new THREE2.MeshStandardMaterial({ color: 2237228, roughness: 0.9, metalness: 0.04 })
  );
  const canopyVisorMat = trackMat(
    new THREE2.MeshStandardMaterial({
      color: 5839645,
      roughness: 0.55,
      transparent: true,
      opacity: 0.82
    })
  );
  const windshieldMat = trackMat(
    new THREE2.MeshStandardMaterial({
      map: windshieldTex,
      roughness: 0.32,
      metalness: 0.12,
      transparent: true,
      opacity: 0.84,
      side: THREE2.DoubleSide
    })
  );
  const darkHeadlightMat = trackMat(
    new THREE2.MeshStandardMaterial({
      color: 4937059,
      emissive: 2040876,
      emissiveIntensity: 0.2,
      roughness: 0.45,
      metalness: 0.2
    })
  );
  const flickerHeadlightMat = trackMat(
    new THREE2.MeshStandardMaterial({
      color: 16770232,
      emissive: 16755268,
      emissiveIntensity: 2.6,
      roughness: 0.25
    })
  );
  const turnSignalMat = trackMat(
    new THREE2.MeshStandardMaterial({
      color: 11817737,
      emissive: 7877903,
      emissiveIntensity: 0.35,
      roughness: 0.35
    })
  );
  const bodyMatCache = /* @__PURE__ */ new Map();
  const getBodyMat = (cabColor, seed) => {
    const existing = bodyMatCache.get(cabColor);
    if (existing) return existing;
    const tex = createBodyTexture(cabColor, maxAnisotropy, seed);
    textures.push(tex);
    const mat = trackMat(
      new THREE2.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0.18 })
    );
    bodyMatCache.set(cabColor, mat);
    return mat;
  };
  const tireGeo = trackGeo(new THREE2.TorusGeometry(0.22, 0.068, 8, 16));
  tireGeo.rotateY(Math.PI * 0.5);
  const rimDiscGeo = trackGeo(new THREE2.CylinderGeometry(0.18, 0.18, 0.04, 12));
  rimDiscGeo.rotateZ(Math.PI * 0.5);
  const hubGeo = trackGeo(new THREE2.CylinderGeometry(0.06, 0.06, 0.11, 8));
  hubGeo.rotateZ(Math.PI * 0.5);
  const floorPanGeo = trackGeo(new THREE2.BoxGeometry(0.84, 0.07, 1.46));
  const apronLowerGeo = trackGeo(new THREE2.BoxGeometry(0.84, 0.52, 0.38));
  const noseDecalGeo = trackGeo(new THREE2.PlaneGeometry(0.74, 0.5));
  const cowlSlopeGeo = trackGeo(new THREE2.BoxGeometry(0.82, 0.22, 0.28));
  const windshieldGeo = trackGeo(new THREE2.PlaneGeometry(0.76, 0.44));
  const cabRoofGeo = trackGeo(new THREE2.BoxGeometry(0.86, 0.14, 1.12));
  const cabBackGeo = trackGeo(new THREE2.BoxGeometry(0.84, 1.12, 0.1));
  const cabSideSolidGeo = trackGeo(new THREE2.BoxGeometry(0.07, 0.86, 1.06));
  const cabTrimPostGeo = trackGeo(new THREE2.BoxGeometry(0.08, 0.62, 0.07));
  const cabSunTrimGeo = trackGeo(new THREE2.BoxGeometry(0.86, 0.13, 0.06));
  const cabBenchGeo = trackGeo(new THREE2.BoxGeometry(0.66, 0.14, 0.48));
  const cabBackrestGeo = trackGeo(new THREE2.BoxGeometry(0.66, 0.46, 0.12));
  const sideFenderGeo = trackGeo(new THREE2.CylinderGeometry(0.32, 0.32, 0.18, 12, 1, false, -Math.PI * 0.48, Math.PI * 0.96));
  sideFenderGeo.rotateZ(Math.PI * 0.5);
  const sideBumperGeo = trackGeo(new THREE2.BoxGeometry(0.04, 0.04, 0.72));
  const rackGeo = trackGeo(new THREE2.BoxGeometry(0.68, 0.04, 0.22));
  const motoSpineGeo = trackGeo(new THREE2.BoxGeometry(0.14, 0.16, 1.24));
  const engineGeo = trackGeo(new THREE2.BoxGeometry(0.24, 0.28, 0.34));
  const exhaustGeo = trackGeo(new THREE2.CylinderGeometry(0.036, 0.044, 0.95, 8));
  exhaustGeo.rotateX(Math.PI * 0.46);
  const tankGeo = trackGeo(new THREE2.BoxGeometry(0.26, 0.2, 0.44));
  const seatMotoGeo = trackGeo(new THREE2.BoxGeometry(0.24, 0.11, 0.64));
  const forkLegGeo = trackGeo(new THREE2.CylinderGeometry(0.025, 0.025, 0.68, 7));
  const frontFenderGeo = trackGeo(new THREE2.CylinderGeometry(0.29, 0.29, 0.13, 10, 1, false, -Math.PI * 0.35, Math.PI * 0.7));
  frontFenderGeo.rotateZ(Math.PI * 0.5);
  const handlebarGeo = trackGeo(new THREE2.CylinderGeometry(0.018, 0.018, 0.58, 6));
  handlebarGeo.rotateZ(Math.PI * 0.5);
  const gripGeo = trackGeo(new THREE2.CylinderGeometry(0.025, 0.025, 0.11, 6));
  gripGeo.rotateZ(Math.PI * 0.5);
  const mirrorStalkGeo = trackGeo(new THREE2.CylinderGeometry(8e-3, 8e-3, 0.18, 5));
  const mirrorFaceGeo = trackGeo(new THREE2.CylinderGeometry(0.045, 0.045, 0.018, 8));
  mirrorFaceGeo.rotateX(Math.PI * 0.5);
  const headlightHousingGeo = trackGeo(new THREE2.CylinderGeometry(0.09, 0.07, 0.12, 10));
  headlightHousingGeo.rotateX(Math.PI * 0.5);
  const headlightLensGeo = trackGeo(new THREE2.CircleGeometry(0.082, 10));
  const blinkerGeo = trackGeo(new THREE2.SphereGeometry(0.032, 6, 6));
  const braceTubeGeo = trackGeo(new THREE2.CylinderGeometry(0.018, 0.018, 0.62, 5));
  braceTubeGeo.rotateZ(Math.PI * 0.5);
  const canopyStrutGeo = trackGeo(new THREE2.CylinderGeometry(0.016, 0.016, 0.52, 5));
  const canopyRoofGeo = trackGeo(new THREE2.BoxGeometry(0.84, 0.06, 1.18));
  const canopyVisorGeo = trackGeo(new THREE2.BoxGeometry(0.82, 0.18, 0.03));
  const group = new THREE2.Group();
  group.name = "Haunted_Campus_Tricycles";
  const makeWheel = () => {
    const wg = new THREE2.Group();
    wg.add(new THREE2.Mesh(tireGeo, tireMat));
    wg.add(new THREE2.Mesh(rimDiscGeo, rimChromeMat));
    wg.add(new THREE2.Mesh(hubGeo, engineMat));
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
      new THREE2.MeshStandardMaterial({ map: frontTex, roughness: 0.76, metalness: 0.16 })
    );
    const triPivot = new THREE2.Group();
    triPivot.name = `Tricycle_${spec.id}`;
    group.add(triPivot);
    const inner = new THREE2.Group();
    triPivot.add(inner);
    const sx = -0.34;
    const floorPan = new THREE2.Mesh(floorPanGeo, frameSteelMat);
    floorPan.position.set(sx, 0.25, -0.02);
    inner.add(floorPan);
    const apron = new THREE2.Mesh(apronLowerGeo, bodyMat);
    apron.position.set(sx, 0.5, 0.56);
    inner.add(apron);
    const noseDecal = new THREE2.Mesh(noseDecalGeo, frontNoseMat);
    noseDecal.position.set(sx, 0.51, 0.755);
    inner.add(noseDecal);
    const cowl = new THREE2.Mesh(cowlSlopeGeo, bodyMat);
    cowl.position.set(sx, 0.78, 0.54);
    cowl.rotation.x = -0.34;
    inner.add(cowl);
    const windshield = new THREE2.Mesh(windshieldGeo, windshieldMat);
    windshield.position.set(sx, 1.07, 0.44);
    windshield.rotation.x = -0.38;
    inner.add(windshield);
    const sunTrim = new THREE2.Mesh(cabSunTrimGeo, trimWhiteMat);
    sunTrim.position.set(sx, 1.32, 0.4);
    sunTrim.rotation.x = -0.25;
    inner.add(sunTrim);
    const leftPost = new THREE2.Mesh(cabTrimPostGeo, trimWhiteMat);
    leftPost.position.set(sx - 0.39, 1.01, 0.36);
    leftPost.rotation.x = -0.34;
    inner.add(leftPost);
    const cabRoof = new THREE2.Mesh(cabRoofGeo, bodyMat);
    cabRoof.position.set(sx, 1.38, -0.14);
    inner.add(cabRoof);
    const cabBack = new THREE2.Mesh(cabBackGeo, bodyMat);
    cabBack.position.set(sx, 0.81, -0.71);
    inner.add(cabBack);
    const cabInnerWall = new THREE2.Mesh(cabSideSolidGeo, bodyMat);
    cabInnerWall.position.set(sx + 0.39, 0.72, -0.18);
    inner.add(cabInnerWall);
    const cabLeftRear = new THREE2.Mesh(cabSideSolidGeo, bodyMat);
    cabLeftRear.scale.set(1, 0.92, 0.44);
    cabLeftRear.position.set(sx - 0.39, 0.68, -0.45);
    inner.add(cabLeftRear);
    const bench = new THREE2.Mesh(cabBenchGeo, seatMat);
    bench.position.set(sx, 0.48, -0.35);
    inner.add(bench);
    const backrest = new THREE2.Mesh(cabBackrestGeo, seatMat);
    backrest.position.set(sx, 0.76, -0.58);
    backrest.rotation.x = 0.14;
    inner.add(backrest);
    const rearRack = new THREE2.Mesh(rackGeo, rustSteelMat);
    rearRack.position.set(sx, 0.72, -0.84);
    inner.add(rearRack);
    const sideWheel = makeWheel();
    sideWheel.position.set(sx - 0.5, 0.285, -0.26);
    inner.add(sideWheel);
    const sideFender = new THREE2.Mesh(sideFenderGeo, bodyMat);
    sideFender.position.set(sx - 0.49, 0.31, -0.26);
    inner.add(sideFender);
    const sideBumper = new THREE2.Mesh(sideBumperGeo, bodyMat);
    sideBumper.position.set(sx - 0.58, 0.33, -0.26);
    inner.add(sideBumper);
    const mx = 0.42;
    const motoSpine = new THREE2.Mesh(motoSpineGeo, frameSteelMat);
    motoSpine.position.set(mx, 0.56, 0.02);
    inner.add(motoSpine);
    for (const bz of [-0.45, 0.38]) {
      const brace = new THREE2.Mesh(braceTubeGeo, rustSteelMat);
      brace.position.set((sx + mx) * 0.5, 0.38, bz);
      inner.add(brace);
    }
    const engine = new THREE2.Mesh(engineGeo, engineMat);
    engine.position.set(mx, 0.42, 0.12);
    inner.add(engine);
    const exhaust = new THREE2.Mesh(exhaustGeo, rustSteelMat);
    exhaust.position.set(mx + 0.16, 0.28, -0.25);
    inner.add(exhaust);
    const tank = new THREE2.Mesh(tankGeo, tankMat);
    tank.position.set(mx, 0.77, 0.26);
    tank.rotation.x = 0.12;
    inner.add(tank);
    const saddle = new THREE2.Mesh(seatMotoGeo, seatMat);
    saddle.position.set(mx, 0.72, -0.24);
    inner.add(saddle);
    const rearWheel = makeWheel();
    rearWheel.position.set(mx, 0.285, -0.62);
    inner.add(rearWheel);
    const forkGroup = new THREE2.Group();
    forkGroup.position.set(mx, 0.64, 0.58);
    forkGroup.rotation.x = -0.34;
    inner.add(forkGroup);
    for (const fx of [-0.085, 0.085]) {
      const forkLeg = new THREE2.Mesh(forkLegGeo, rimChromeMat);
      forkLeg.position.set(fx, -0.08, 0);
      forkGroup.add(forkLeg);
    }
    const frontFender = new THREE2.Mesh(frontFenderGeo, rimChromeMat);
    frontFender.position.set(0, -0.32, 0.02);
    forkGroup.add(frontFender);
    const frontWheel = makeWheel();
    frontWheel.position.set(mx, 0.285, 0.74);
    inner.add(frontWheel);
    const hb = new THREE2.Mesh(handlebarGeo, rimChromeMat);
    hb.position.set(mx, 0.96, 0.48);
    inner.add(hb);
    for (const gx of [-0.28, 0.28]) {
      const grip = new THREE2.Mesh(gripGeo, tireMat);
      grip.position.set(mx + gx, 0.96, 0.48);
      inner.add(grip);
      const stalk = new THREE2.Mesh(mirrorStalkGeo, rimChromeMat);
      stalk.position.set(mx + gx * 0.76, 1.06, 0.48);
      stalk.rotation.z = gx < 0 ? 0.24 : -0.24;
      if (spec.pose !== "parked" && gx > 0) stalk.rotation.x = 0.45;
      inner.add(stalk);
      const mFace = new THREE2.Mesh(mirrorFaceGeo, rimChromeMat);
      mFace.position.set(mx + gx * 0.88, 1.15, 0.47);
      inner.add(mFace);
    }
    const hlBody = new THREE2.Mesh(headlightHousingGeo, rimChromeMat);
    hlBody.position.set(mx, 0.84, 0.66);
    inner.add(hlBody);
    const hlLens = new THREE2.Mesh(
      headlightLensGeo,
      spec.flickerHeadlight ? flickerHeadlightMat : darkHeadlightMat
    );
    hlLens.position.set(mx, 0.84, 0.725);
    inner.add(hlLens);
    for (const bx of [-0.15, 0.15]) {
      const blinker = new THREE2.Mesh(blinkerGeo, turnSignalMat);
      blinker.position.set(mx + bx, 0.84, 0.64);
      inner.add(blinker);
    }
    const canopyRoof = new THREE2.Mesh(canopyRoofGeo, canopyTopMat);
    canopyRoof.position.set(mx - 0.04, 1.62, -0.02);
    inner.add(canopyRoof);
    const canopyVisor = new THREE2.Mesh(canopyVisorGeo, canopyVisorMat);
    canopyVisor.position.set(mx - 0.04, 1.52, 0.56);
    canopyVisor.rotation.x = -0.12;
    inner.add(canopyVisor);
    for (const [cx, cz, tiltZ] of [
      [0.02, 0.34, 0.22],
      [0.02, -0.45, 0.22],
      [mx + 0.26, -0.42, -0.15]
    ]) {
      const strut = new THREE2.Mesh(canopyStrutGeo, frameSteelMat);
      strut.position.set(cx, 1.38, cz);
      strut.rotation.z = tiltZ;
      inner.add(strut);
    }
    let rx = 0;
    let rz = 0;
    if (spec.pose === "parked") {
      rx = (rng() - 0.5) * 0.025;
      rz = (rng() - 0.5) * 0.035;
    } else if (spec.pose === "toppled-left") {
      rx = (rng() - 0.5) * 0.14;
      rz = Math.PI * 0.47 + (rng() - 0.5) * 0.08;
    } else if (spec.pose === "toppled-right") {
      rx = (rng() - 0.5) * 0.14;
      rz = -Math.PI * 0.48 + (rng() - 0.5) * 0.08;
    } else {
      rx = (rng() - 0.5) * 0.18;
      rz = Math.PI * 0.88 + (rng() - 0.5) * 0.14;
    }
    inner.rotation.set(rx, 0, rz);
    const groundY = isOnCampusRoadSurface(spec.x, spec.z) ? 0.035 : 0;
    const minY = computeLowestCornerY(rx, rz);
    triPivot.position.set(spec.x, groundY - minY + 0.015, spec.z);
    triPivot.rotation.y = spec.yaw;
    setShadow(triPivot);
  }
  let triangleCount = 0;
  group.traverse((obj) => {
    if (obj instanceof THREE2.Mesh && obj.geometry) {
      const g = obj.geometry;
      const base = g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
      triangleCount += Math.round(base);
    }
  });
  return {
    group,
    triangleCount,
    update: (elapsed, isNightLighting, flicker) => {
      if (!isNightLighting) {
        flickerHeadlightMat.emissiveIntensity = 0.15;
        return;
      }
      if (flicker) {
        const w = Math.sin(elapsed * 29) * 0.5 + Math.cos(elapsed * 53) * 0.4;
        flickerHeadlightMat.emissiveIntensity = w < -0.35 ? 0.12 : 3.2;
      } else {
        flickerHeadlightMat.emissiveIntensity = 2.4;
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    }
  };
}

// src/campus/campusBuilder.ts
var _dummy = new THREE3.Object3D();
var _color = new THREE3.Color();
function createHauntedGroundTexture(maxAnisotropy) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const rng = createSeededRng(7711);
  ctx.fillStyle = "#1b2416";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7200; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const tone = rng();
    ctx.fillStyle = tone < 0.34 ? "rgba(18, 22, 13, 0.55)" : tone < 0.68 ? "rgba(48, 38, 24, 0.42)" : "rgba(54, 68, 34, 0.3)";
    ctx.fillRect(x, y, 2 + rng() * 5, 2 + rng() * 6);
  }
  for (let b = 0; b < 22; b++) {
    const bx = rng() * 512;
    const by = rng() * 512;
    const br = 12 + rng() * 28;
    const g = ctx.createRadialGradient(bx, by, 2, bx, by, br);
    g.addColorStop(0, "rgba(34, 24, 15, 0.42)");
    g.addColorStop(1, "rgba(34, 24, 15, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  const tex = new THREE3.CanvasTexture(canvas);
  tex.colorSpace = THREE3.SRGBColorSpace;
  tex.wrapS = THREE3.RepeatWrapping;
  tex.wrapT = THREE3.RepeatWrapping;
  tex.repeat.set(72, 62);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}
function createDarkWoodsFloorTexture(maxAnisotropy) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const rng = createSeededRng(3099);
  ctx.fillStyle = "#141510";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5600; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const t = rng();
    ctx.fillStyle = t < 0.45 ? "rgba(12, 10, 8, 0.6)" : t < 0.8 ? "rgba(42, 32, 20, 0.4)" : "rgba(32, 42, 20, 0.3)";
    ctx.fillRect(x, y, 2 + rng() * 5, 2 + rng() * 5);
  }
  const tex = new THREE3.CanvasTexture(canvas);
  tex.colorSpace = THREE3.SRGBColorSpace;
  tex.wrapS = THREE3.RepeatWrapping;
  tex.wrapT = THREE3.RepeatWrapping;
  tex.repeat.set(7, 7);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}
function createAsphaltCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const rng = createSeededRng(9123);
  ctx.fillStyle = "#1b1e24";
  ctx.fillRect(0, 0, 1024, 512);
  const laneGrad = ctx.createLinearGradient(0, 0, 0, 512);
  laneGrad.addColorStop(0, "rgba(10, 12, 15, 0.35)");
  laneGrad.addColorStop(0.26, "rgba(12, 14, 18, 0.42)");
  laneGrad.addColorStop(0.5, "rgba(32, 35, 42, 0.16)");
  laneGrad.addColorStop(0.74, "rgba(12, 14, 18, 0.42)");
  laneGrad.addColorStop(1, "rgba(10, 12, 15, 0.35)");
  ctx.fillStyle = laneGrad;
  ctx.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 16e3; i++) {
    const x = rng() * 1024;
    const y = rng() * 512;
    const v = rng();
    ctx.fillStyle = v < 0.5 ? "rgba(10, 12, 16, 0.48)" : v < 0.85 ? "rgba(54, 58, 66, 0.25)" : "rgba(84, 90, 98, 0.14)";
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = "rgba(8, 9, 12, 0.72)";
  ctx.lineWidth = 2.5;
  for (let c = 0; c < 18; c++) {
    let cx = rng() * 1024;
    let cy = rng() * 512;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (rng() - 0.5) * 44;
      cy += (rng() - 0.5) * 38;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(176, 180, 184, 0.48)";
  ctx.fillRect(0, 18, 1024, 14);
  ctx.fillRect(0, 480, 1024, 14);
  ctx.fillStyle = "rgba(180, 138, 28, 0.62)";
  for (const dashX of [64, 576]) {
    ctx.fillRect(dashX, 248, 280, 16);
  }
  return canvas;
}
function createPlainAsphaltTexture(maxAnisotropy) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const rng = createSeededRng(9124);
  ctx.fillStyle = "#1b1e24";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7e3; i++) {
    const v = rng();
    ctx.fillStyle = v < 0.5 ? "rgba(10, 12, 16, 0.48)" : "rgba(56, 60, 68, 0.24)";
    ctx.fillRect(rng() * 512, rng() * 512, 2, 2);
  }
  ctx.strokeStyle = "rgba(8, 9, 12, 0.7)";
  ctx.lineWidth = 2;
  for (let c = 0; c < 10; c++) {
    let cx = rng() * 512;
    let cy = rng() * 512;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rng() - 0.5) * 40;
      cy += (rng() - 0.5) * 40;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  const tex = new THREE3.CanvasTexture(canvas);
  tex.colorSpace = THREE3.SRGBColorSpace;
  tex.wrapS = THREE3.RepeatWrapping;
  tex.wrapT = THREE3.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}
function createSidewalkTexture(maxAnisotropy) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const rng = createSeededRng(4281);
  ctx.fillStyle = "#6c6960";
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 5500; i++) {
    ctx.fillStyle = rng() < 0.45 ? "rgba(32, 34, 24, 0.34)" : rng() < 0.8 ? "rgba(54, 52, 46, 0.25)" : "rgba(130, 126, 114, 0.16)";
    ctx.fillRect(rng() * 512, rng() * 256, 2 + rng() * 4, 2 + rng() * 4);
  }
  ctx.strokeStyle = "rgba(26, 25, 22, 0.58)";
  ctx.lineWidth = 4;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  const tex = new THREE3.CanvasTexture(canvas);
  tex.colorSpace = THREE3.SRGBColorSpace;
  tex.wrapS = THREE3.RepeatWrapping;
  tex.wrapT = THREE3.RepeatWrapping;
  tex.repeat.set(18, 1);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}
function createGateSignTexture(maxAnisotropy) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const rng = createSeededRng(1917);
  ctx.fillStyle = "#0d2618";
  ctx.fillRect(0, 0, 1024, 256);
  for (let s = 0; s < 52; s++) {
    const gx = rng() * 1024;
    const gw = 4 + rng() * 18;
    const grad = ctx.createLinearGradient(gx, 0, gx, 256);
    grad.addColorStop(0, "rgba(10, 12, 10, 0.65)");
    grad.addColorStop(0.6, "rgba(18, 20, 14, 0.28)");
    grad.addColorStop(1, "rgba(10, 10, 8, 0.45)");
    ctx.fillStyle = grad;
    ctx.fillRect(gx, 0, gw, 256);
  }
  ctx.strokeStyle = "#856518";
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 996, 228);
  ctx.fillStyle = "#cfc9b8";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 72px system-ui, -apple-system, sans-serif";
  ctx.fillText("DEBESMSCAT", 512, 102);
  ctx.fillStyle = "#b49438";
  ctx.font = "700 26px system-ui, -apple-system, sans-serif";
  ctx.fillText("DR. EMILIO B. ESPINOSA, SR. MEMORIAL STATE COLLEGE", 512, 178);
  const tex = new THREE3.CanvasTexture(canvas);
  tex.colorSpace = THREE3.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}
function createWarningSignTexture(maxAnisotropy, text, sub) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#472a18";
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = "#7f1d1d";
  ctx.fillRect(8, 8, 240, 112);
  ctx.strokeStyle = "#9a7b32";
  ctx.lineWidth = 5;
  ctx.strokeRect(12, 12, 232, 104);
  ctx.fillStyle = "#e5dccb";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 32px system-ui, sans-serif";
  ctx.fillText(text, 128, 48, 210);
  ctx.fillStyle = "#fca5a5";
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillText(sub, 128, 86, 210);
  const tex = new THREE3.CanvasTexture(canvas);
  tex.colorSpace = THREE3.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}
function createCrossedLeafSprayGeometry() {
  const planes = [];
  const angles = [0, Math.PI / 3, 2 * Math.PI / 3];
  for (let i = 0; i < angles.length; i++) {
    const g = new THREE3.PlaneGeometry(0.95, 0.72, 2, 2);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const px = pos.getX(v);
      const py = pos.getY(v);
      pos.setY(v, py - Math.abs(px) * 0.22);
      pos.setZ(v, Math.sin(px * 3.1 + i) * 0.08);
    }
    g.rotateY(angles[i]);
    g.rotateX((i - 1) * 0.24);
    g.computeVertexNormals();
    planes.push(g);
  }
  let totalVerts = 0;
  let totalIdx = 0;
  for (const p of planes) {
    totalVerts += p.attributes.position.count;
    totalIdx += p.index.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint16Array(totalIdx);
  let vOffset = 0;
  let iOffset = 0;
  for (const p of planes) {
    const count = p.attributes.position.count;
    positions.set(p.attributes.position.array, vOffset * 3);
    normals.set(p.attributes.normal.array, vOffset * 3);
    uvs.set(p.attributes.uv.array, vOffset * 2);
    const idxArr = p.index.array;
    for (let k = 0; k < idxArr.length; k++) {
      indices[iOffset + k] = idxArr[k] + vOffset;
    }
    vOffset += count;
    iOffset += idxArr.length;
    p.dispose();
  }
  const merged = new THREE3.BufferGeometry();
  merged.setAttribute("position", new THREE3.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE3.BufferAttribute(normals, 3));
  merged.setAttribute("uv", new THREE3.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE3.BufferAttribute(indices, 1));
  return merged;
}
function createLeafAlphaTex() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 128, 128);
  const leaves = [
    [64, 62, 22, 46, 0],
    [36, 54, 18, 34, -0.58],
    [92, 56, 18, 34, 0.56],
    [42, 86, 15, 28, -0.92],
    [86, 86, 15, 28, 0.92]
  ];
  ctx.fillStyle = "#ffffff";
  for (const [lx, ly, rx, ry, rot] of leaves) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE3.CanvasTexture(c);
  tex.colorSpace = THREE3.SRGBColorSpace;
  return tex;
}
function createMistTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
  grad.addColorStop(0, "rgba(176, 198, 220, 0.44)");
  grad.addColorStop(0.5, "rgba(132, 152, 178, 0.22)");
  grad.addColorStop(1, "rgba(100, 118, 142, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE3.CanvasTexture(c);
  tex.colorSpace = THREE3.SRGBColorSpace;
  return tex;
}
function createHauntedMoonTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  const rng = createSeededRng(7331);
  const grad = ctx.createRadialGradient(118, 114, 18, 128, 128, 126);
  grad.addColorStop(0, "#e8d8cc");
  grad.addColorStop(0.68, "#b59d93");
  grad.addColorStop(1, "#6e4e4a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 48; i++) {
    const x = 24 + rng() * 208;
    const y = 24 + rng() * 208;
    const r = 6 + rng() * 24;
    const cg = ctx.createRadialGradient(x, y, 1, x, y, r);
    cg.addColorStop(0, "rgba(42, 24, 24, 0.34)");
    cg.addColorStop(1, "rgba(42, 24, 24, 0)");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE3.CanvasTexture(c);
  tex.colorSpace = THREE3.SRGBColorSpace;
  return tex;
}
function createLampBeamTex() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  grad.addColorStop(0.35, "rgba(255, 255, 255, 0.45)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE3.CanvasTexture(c);
  tex.colorSpace = THREE3.SRGBColorSpace;
  return tex;
}
function buildPolylineRibbonGeometry(pts, halfWidth, y) {
  const positions = [];
  const uvs = [];
  const indices = [];
  let accumLen = 0;
  for (let i = 0; i < pts.length; i++) {
    const [cx, cz] = pts[i];
    const [px, pz] = i > 0 ? pts[i - 1] : pts[i];
    const [nx, nz] = i < pts.length - 1 ? pts[i + 1] : pts[i];
    if (i > 0) accumLen += Math.hypot(cx - px, cz - pz);
    const tx = nx - px;
    const tz = nz - pz;
    const len = Math.hypot(tx, tz) || 1;
    const ox = -tz / len * halfWidth;
    const oz = tx / len * halfWidth;
    positions.push(cx + ox, y, cz + oz);
    positions.push(cx - ox, y, cz - oz);
    uvs.push(accumLen / 10, 0, accumLen / 10, 1);
    if (i < pts.length - 1) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1);
      indices.push(base + 1, base + 2, base + 3);
    }
  }
  const geo = new THREE3.BufferGeometry();
  geo.setAttribute("position", new THREE3.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE3.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
function buildCampusGrounds(maxAnisotropy, isSoftwareGl) {
  const geometries = [];
  const materials = [];
  const textures = [];
  const rng = createSeededRng(6661);
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };
  const setShadow = (obj, cast = true, receive = true) => {
    obj.traverse((child) => {
      if (child instanceof THREE3.Mesh) {
        child.castShadow = !isSoftwareGl && cast;
        child.receiveShadow = !isSoftwareGl && receive;
      }
    });
    return obj;
  };
  const grassTex = createHauntedGroundTexture(maxAnisotropy);
  const woodsTex = createDarkWoodsFloorTexture(maxAnisotropy);
  const asphaltCanvas = createAsphaltCanvas();
  const plainAsphaltTex = createPlainAsphaltTexture(maxAnisotropy);
  const sidewalkTex = createSidewalkTexture(maxAnisotropy);
  const gateSignTex = createGateSignTexture(maxAnisotropy);
  const warnSignTex = createWarningSignTexture(maxAnisotropy, "KEEP OUT", "RESTRICTED GROUNDS");
  const dangerSignTex = createWarningSignTexture(maxAnisotropy, "DANGER", "HIGH VOLTAGE \xB7 CONDEMNED");
  const leafAlphaTex = createLeafAlphaTex();
  const mistTex = createMistTex();
  const moonTex = createHauntedMoonTexture();
  const lampBeamTex = createLampBeamTex();
  textures.push(
    grassTex,
    woodsTex,
    plainAsphaltTex,
    sidewalkTex,
    gateSignTex,
    warnSignTex,
    dangerSignTex,
    leafAlphaTex,
    mistTex,
    moonTex,
    lampBeamTex
  );
  const makeRoadMat = (repeatX) => {
    const t = new THREE3.CanvasTexture(asphaltCanvas);
    t.colorSpace = THREE3.SRGBColorSpace;
    t.wrapS = THREE3.RepeatWrapping;
    t.wrapT = THREE3.ClampToEdgeWrapping;
    t.repeat.set(Math.max(1, repeatX), 1);
    t.anisotropy = Math.min(8, maxAnisotropy);
    textures.push(t);
    return trackMat(
      new THREE3.MeshStandardMaterial({
        map: t,
        roughness: 0.9,
        metalness: 0.04
      })
    );
  };
  const grassMat = trackMat(
    new THREE3.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0 })
  );
  const woodsFloorMat = trackMat(
    new THREE3.MeshStandardMaterial({ map: woodsTex, roughness: 0.98, metalness: 0 })
  );
  const plainAsphaltMat = trackMat(
    new THREE3.MeshStandardMaterial({ map: plainAsphaltTex, roughness: 0.9, metalness: 0.04 })
  );
  const ribbonRoadMat = makeRoadMat(1);
  const sidewalkMat = trackMat(
    new THREE3.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.9, metalness: 0.02 })
  );
  const curbConcreteMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 6446936, roughness: 0.92, metalness: 0.02 })
  );
  const stripePaintMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 10265519, roughness: 0.78, metalness: 0.02, side: THREE3.DoubleSide })
  );
  const yellowPaintMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 10583586, roughness: 0.76, metalness: 0.02, side: THREE3.DoubleSide })
  );
  const trackClayMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 6041378, roughness: 0.94, metalness: 0 })
  );
  const gravelPathMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 3880236, roughness: 0.96, metalness: 0 })
  );
  const gateStoneMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 7236192, roughness: 0.92, metalness: 0.03 })
  );
  const gateGreenMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 1058841, roughness: 0.82, metalness: 0.08 })
  );
  const gateIronMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 2760476, roughness: 0.78, metalness: 0.45 })
  );
  const gateSignMat = trackMat(
    new THREE3.MeshStandardMaterial({ map: gateSignTex, roughness: 0.78, side: THREE3.DoubleSide })
  );
  const creosotePoleMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 2498330, roughness: 0.92, metalness: 0.04 })
  );
  const rustedIronMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 4533024, roughness: 0.82, metalness: 0.35 })
  );
  const darkSteelMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 1842722, roughness: 0.62, metalness: 0.48 })
  );
  const ceramicInsulatorMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 6780285, roughness: 0.38, metalness: 0.08 })
  );
  const powerCableMat = trackMat(
    new THREE3.MeshStandardMaterial({
      color: 2501944,
      emissive: 593172,
      roughness: 0.55,
      metalness: 0.32
    })
  );
  const lampBulbMat = trackMat(
    new THREE3.MeshStandardMaterial({
      color: 16766878,
      emissive: 16747560,
      emissiveIntensity: 2.8,
      roughness: 0.25
    })
  );
  const lampConeMat = trackMat(
    new THREE3.MeshBasicMaterial({
      color: 16753735,
      alphaMap: lampBeamTex,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
      side: THREE3.DoubleSide
    })
  );
  const redBeaconMat = trackMat(
    new THREE3.MeshStandardMaterial({
      color: 16739179,
      emissive: 14427686,
      emissiveIntensity: 3.2,
      roughness: 0.25
    })
  );
  const sparkMat = trackMat(
    new THREE3.MeshBasicMaterial({ color: 8246268, transparent: true, opacity: 0 })
  );
  const barkMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 16777215, roughness: 0.96, metalness: 0 })
  );
  const leafSprayMat = trackMat(
    new THREE3.MeshStandardMaterial({
      color: 16777215,
      alphaMap: leafAlphaTex,
      alphaTest: 0.35,
      roughness: 0.9,
      side: THREE3.DoubleSide
    })
  );
  const pineCanopyMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 16777215, roughness: 0.94, flatShading: true })
  );
  const mossTendrilMat = trackMat(
    new THREE3.MeshStandardMaterial({
      color: 2567713,
      roughness: 0.95,
      transparent: true,
      opacity: 0.82,
      side: THREE3.DoubleSide
    })
  );
  const fallenLeafMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 16777215, roughness: 0.92, side: THREE3.DoubleSide })
  );
  const crowMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 855570, roughness: 0.65, metalness: 0.15 })
  );
  const warnSignMat = trackMat(
    new THREE3.MeshStandardMaterial({ map: warnSignTex, roughness: 0.82, side: THREE3.DoubleSide })
  );
  const dangerSignMat = trackMat(
    new THREE3.MeshStandardMaterial({ map: dangerSignTex, roughness: 0.82, side: THREE3.DoubleSide })
  );
  const tombStoneMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 5395794, roughness: 0.94, metalness: 0.03 })
  );
  const mistMat = trackMat(
    new THREE3.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      side: THREE3.DoubleSide
    })
  );
  const moonMat = trackMat(
    new THREE3.MeshBasicMaterial({ map: moonTex, color: 14862270, fog: false })
  );
  const moonHaloMat = trackMat(
    new THREE3.MeshBasicMaterial({
      map: mistTex,
      color: 10040110,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      fog: false
    })
  );
  const moonCloudMat = trackMat(
    new THREE3.MeshBasicMaterial({
      map: mistTex,
      color: 329484,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      fog: false
    })
  );
  const shadowBodyMat = trackMat(
    new THREE3.MeshStandardMaterial({
      color: 329224,
      roughness: 0.96,
      metalness: 0.02
    })
  );
  const wildGrassMat = trackMat(
    new THREE3.MeshStandardMaterial({
      color: 16777215,
      roughness: 0.95,
      metalness: 0,
      side: THREE3.DoubleSide
    })
  );
  const bushMat = trackMat(
    new THREE3.MeshStandardMaterial({
      color: 16777215,
      roughness: 0.96,
      flatShading: true
    })
  );
  const rockMat = trackMat(
    new THREE3.MeshStandardMaterial({
      color: 16777215,
      roughness: 0.95,
      metalness: 0.03,
      flatShading: true
    })
  );
  const bloodPoolMat = trackMat(
    new THREE3.MeshStandardMaterial({
      color: 4523526,
      emissive: 1442306,
      roughness: 0.16,
      metalness: 0.1
    })
  );
  const stalkerEyeMat = trackMat(
    new THREE3.MeshBasicMaterial({ color: 16722731, fog: false })
  );
  const candleWaxMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 14077890, roughness: 0.85 })
  );
  const candleFlameMat = trackMat(
    new THREE3.MeshBasicMaterial({ color: 16757575 })
  );
  const emberMat = trackMat(
    new THREE3.MeshBasicMaterial({
      color: 16747586,
      transparent: true,
      opacity: 0.65
    })
  );
  const group = new THREE3.Group();
  group.name = "DEBESMSCAT_Campus_Grounds";
  const exportGroup = new THREE3.Group();
  exportGroup.name = "DEBESMSCAT_Campus_Road_And_Grounds";
  group.add(exportGroup);
  const r = CAMPUS_ROAD_BOUNDS;
  const moonGroup = new THREE3.Group();
  moonGroup.name = "Haunted_Full_Moon";
  moonGroup.position.set(14, 108, -265);
  group.add(moonGroup);
  const moonDisc = new THREE3.Mesh(trackGeo(new THREE3.CircleGeometry(15.5, 28)), moonMat);
  moonGroup.add(moonDisc);
  const moonHalo = new THREE3.Mesh(trackGeo(new THREE3.PlaneGeometry(76, 76)), moonHaloMat);
  moonHalo.position.z = -0.5;
  moonGroup.add(moonHalo);
  const moonCloud = new THREE3.Mesh(trackGeo(new THREE3.PlaneGeometry(36, 11)), moonCloudMat);
  moonCloud.position.set(-4, 2, 0.5);
  moonGroup.add(moonCloud);
  const mainLawn = new THREE3.Mesh(trackGeo(new THREE3.PlaneGeometry(1600, 1600)), grassMat);
  mainLawn.name = "Unified_Campus_Grass";
  mainLawn.rotation.x = -Math.PI * 0.5;
  mainLawn.position.set(0, -0.015, 96);
  mainLawn.receiveShadow = !isSoftwareGl;
  exportGroup.add(mainLawn);
  const houseWoodsPad = new THREE3.Mesh(trackGeo(new THREE3.PlaneGeometry(26, 26)), woodsFloorMat);
  houseWoodsPad.name = "House_Woodland_Lot";
  houseWoodsPad.rotation.x = -Math.PI * 0.5;
  houseWoodsPad.position.set(CAMPUS_LOT_TRANSFORMS.house.x, 2e-3, CAMPUS_LOT_TRANSFORMS.house.z);
  houseWoodsPad.receiveShadow = !isSoftwareGl;
  exportGroup.add(houseWoodsPad);
  const addRoadSegment = (name, minX, maxX, minZ, maxZ, orientation) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const mesh = orientation === "ns" ? setShadow(
      new THREE3.Mesh(
        trackGeo(new THREE3.BoxGeometry(d, 0.07, w)),
        makeRoadMat(Math.max(1, Math.round(d / 10)))
      ),
      false,
      true
    ) : setShadow(
      new THREE3.Mesh(
        trackGeo(new THREE3.BoxGeometry(w, 0.07, d)),
        orientation === "junction" ? plainAsphaltMat : makeRoadMat(Math.max(1, Math.round(w / 10)))
      ),
      false,
      true
    );
    mesh.name = name;
    mesh.position.set(cx, 0, cz);
    if (orientation === "ns") {
      mesh.rotation.y = Math.PI * 0.5;
    }
    exportGroup.add(mesh);
  };
  addRoadSegment(
    "Long_Entrance_Avenue_South",
    r.entranceRoadMinX,
    r.entranceRoadMaxX,
    r.bridgeMaxZ,
    r.entranceRoadMaxZ,
    "ns"
  );
  addRoadSegment(
    "Long_Entrance_Avenue_North",
    r.entranceRoadMinX,
    r.entranceRoadMaxX,
    r.entranceRoadMinZ,
    r.bridgeMinZ,
    "ns"
  );
  const parkRibbon = setShadow(
    new THREE3.Mesh(
      trackGeo(buildPolylineRibbonGeometry(PARK_ROAD_PTS, r.parkRoadHalfWidth, 0.036)),
      ribbonRoadMat
    ),
    false,
    true
  );
  parkRibbon.name = "Curved_DEBESMSCAT_Park_Road";
  exportGroup.add(parkRibbon);
  addRoadSegment(
    "Page1_Inner_Access_Road",
    r.page1InnerRoadMinX,
    r.page1InnerRoadMaxX,
    r.studentCenterSpurMaxZ,
    r.page1InnerRoadMaxZ,
    "ns"
  );
  addRoadSegment(
    "Page1_Inner_Junction_South",
    r.page1InnerRoadMinX,
    r.page1InnerRoadMaxX,
    r.studentCenterSpurMinZ,
    r.studentCenterSpurMaxZ,
    "junction"
  );
  addRoadSegment(
    "Page1_StudentCenter_Spur",
    r.studentCenterSpurMinX,
    r.page1InnerRoadMinX,
    r.studentCenterSpurMinZ,
    r.studentCenterSpurMaxZ,
    "ew"
  );
  addRoadSegment(
    "Page1_Classroom_Row_Driveway",
    r.classroomDriveMinX,
    r.classroomDriveMaxX,
    r.classroomDriveMinZ,
    r.classroomDriveMaxZ,
    "ew"
  );
  addRoadSegment(
    "Page3_OldLib_East_Road",
    r.eastBranchRoadMinX,
    r.eastBranchRoadMaxX,
    r.eastBranchRoadMinZ,
    r.eastBranchRoadMaxZ,
    "ew"
  );
  addRoadSegment(
    "Page4_COE_Apex_Driveway",
    r.coeDriveMinX,
    r.coeDriveMaxX,
    r.coeDriveMinZ,
    r.coeDriveMaxZ,
    "ns"
  );
  for (const [jx, jz, jw, jd] of [
    [-23.5, 315.5, 6.2, 6.2],
    [-4, 229, 3.2, 5.2],
    [4, 91, 3.2, 5.2],
    [-6, -114, 5.4, 4.2]
  ]) {
    addRoadSegment(`Junction_Spur_${jx}_${jz}`, jx - jw * 0.5, jx + jw * 0.5, jz - jd * 0.5, jz + jd * 0.5, "junction");
    const last = exportGroup.children[exportGroup.children.length - 1];
    if (last) last.position.y = 2e-3;
  }
  const roundGeo = trackGeo(new THREE3.RingGeometry(r.roundaboutInnerR, r.roundaboutOuterR, 42));
  roundGeo.rotateX(-Math.PI * 0.5);
  const roundMesh = setShadow(new THREE3.Mesh(roundGeo, plainAsphaltMat), false, true);
  roundMesh.name = "Plaza_Roundabout_Road";
  roundMesh.position.set(r.roundaboutCenterX, 0.036, r.roundaboutCenterZ);
  exportGroup.add(roundMesh);
  for (const rad of [r.roundaboutInnerR + 0.22, r.roundaboutOuterR - 0.22]) {
    const shGeo = trackGeo(new THREE3.RingGeometry(rad - 0.12, rad + 0.12, 42));
    shGeo.rotateX(-Math.PI * 0.5);
    const sh = new THREE3.Mesh(shGeo, stripePaintMat);
    sh.position.set(r.roundaboutCenterX, 0.038, r.roundaboutCenterZ);
    exportGroup.add(sh);
  }
  const midRoundR = (r.roundaboutInnerR + r.roundaboutOuterR) * 0.5;
  for (let i = 0; i < 12; i++) {
    const a0 = i / 12 * Math.PI * 2;
    const dGeo = trackGeo(new THREE3.RingGeometry(midRoundR - 0.12, midRoundR + 0.12, 3, 1, a0, Math.PI / 11));
    dGeo.rotateX(-Math.PI * 0.5);
    const d = new THREE3.Mesh(dGeo, yellowPaintMat);
    d.position.set(r.roundaboutCenterX, 0.038, r.roundaboutCenterZ);
    exportGroup.add(d);
  }
  const islandCurb = setShadow(
    new THREE3.Mesh(
      trackGeo(new THREE3.CylinderGeometry(r.roundaboutInnerR - 0.15, r.roundaboutInnerR, 0.18, 32)),
      curbConcreteMat
    ),
    false,
    true
  );
  islandCurb.position.set(r.roundaboutCenterX, 0.09, r.roundaboutCenterZ);
  exportGroup.add(islandCurb);
  const islandGrass = setShadow(
    new THREE3.Mesh(
      trackGeo(new THREE3.CylinderGeometry(r.roundaboutInnerR - 0.45, r.roundaboutInnerR - 0.45, 0.2, 32)),
      grassMat
    ),
    false,
    true
  );
  islandGrass.position.set(r.roundaboutCenterX, 0.095, r.roundaboutCenterZ);
  exportGroup.add(islandGrass);
  const obeliskBase = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(2.2, 0.45, 2.2)), curbConcreteMat));
  obeliskBase.position.set(r.roundaboutCenterX, 0.42, r.roundaboutCenterZ);
  exportGroup.add(obeliskBase);
  const obeliskShaft = setShadow(
    new THREE3.Mesh(trackGeo(new THREE3.CylinderGeometry(0.32, 0.62, 3.2, 6)), tombStoneMat)
  );
  obeliskShaft.position.set(r.roundaboutCenterX, 2.15, r.roundaboutCenterZ);
  obeliskShaft.rotation.z = 0.06;
  exportGroup.add(obeliskShaft);
  const roundaboutBeacon = new THREE3.Mesh(trackGeo(new THREE3.SphereGeometry(0.16, 10, 8)), redBeaconMat);
  roundaboutBeacon.position.set(r.roundaboutCenterX - 0.1, 3.85, r.roundaboutCenterZ);
  exportGroup.add(roundaboutBeacon);
  for (const [label, pts, sideX] of [
    ["Loop_Arm_West", LOOP_ARM_WEST_PTS, r.westLoopCenterX],
    ["Loop_Arm_East", LOOP_ARM_EAST_PTS, r.eastLoopCenterX]
  ]) {
    const ribbon = setShadow(
      new THREE3.Mesh(
        trackGeo(buildPolylineRibbonGeometry(pts, r.loopHalfWidth, 0.0355)),
        ribbonRoadMat
      ),
      false,
      true
    );
    ribbon.name = label;
    exportGroup.add(ribbon);
    const cap = setShadow(
      new THREE3.Mesh(trackGeo(new THREE3.CylinderGeometry(r.loopHalfWidth, r.loopHalfWidth, 0.07, 20)), plainAsphaltMat),
      false,
      true
    );
    cap.position.set(sideX, 0, 7.6);
    exportGroup.add(cap);
  }
  addRoadSegment("West_Loop_South", r.westLoopMinX, r.westLoopMaxX, r.crossRoadMaxZ, r.loopStraightMaxZ, "ns");
  addRoadSegment("Junction_West_Cross", r.westLoopMinX, r.westLoopMaxX, r.crossRoadMinZ, r.crossRoadMaxZ, "junction");
  addRoadSegment("West_Loop_North", r.westLoopMinX, r.westLoopMaxX, r.loopStraightMinZ, r.crossRoadMinZ, "ns");
  addRoadSegment("East_Loop_South", r.eastLoopMinX, r.eastLoopMaxX, r.crossRoadMaxZ, r.loopStraightMaxZ, "ns");
  addRoadSegment("Junction_East_Cross", r.eastLoopMinX, r.eastLoopMaxX, r.crossRoadMinZ, r.crossRoadMaxZ, "junction");
  addRoadSegment("East_Loop_North", r.eastLoopMinX, r.eastLoopMaxX, r.loopStraightMinZ, r.crossRoadMinZ, "ns");
  addRoadSegment(
    "Top_Loop_North_Road",
    -r.topLoopStraightHalfX,
    r.topLoopStraightHalfX,
    r.topLoopMinZ,
    r.topLoopMaxZ,
    "ew"
  );
  for (const [dir, startAngle] of [
    [-1, Math.PI * 0.5],
    [1, 0]
  ]) {
    const cx = dir * r.topLoopStraightHalfX;
    const cz = r.loopStraightMinZ;
    const arcGeo = trackGeo(
      new THREE3.RingGeometry(r.topCornerInnerR, r.topCornerOuterR, 24, 1, startAngle, Math.PI * 0.5)
    );
    arcGeo.rotateX(-Math.PI * 0.5);
    const arc = setShadow(new THREE3.Mesh(arcGeo, plainAsphaltMat), false, true);
    arc.name = dir < 0 ? "Top_Left_Loop_Arc" : "Top_Right_Loop_Arc";
    arc.position.set(cx, 0.036, cz);
    exportGroup.add(arc);
    for (const rad of [r.topCornerInnerR + 0.22, r.topCornerOuterR - 0.22]) {
      const shGeo = trackGeo(
        new THREE3.RingGeometry(rad - 0.11, rad + 0.11, 24, 1, startAngle, Math.PI * 0.5)
      );
      shGeo.rotateX(-Math.PI * 0.5);
      const sh = new THREE3.Mesh(shGeo, stripePaintMat);
      sh.position.set(cx, 0.038, cz);
      exportGroup.add(sh);
    }
    for (let i = 0; i < 6; i++) {
      const a0 = startAngle + (i + 0.18) / 6 * (Math.PI * 0.5);
      const dGeo = trackGeo(
        new THREE3.RingGeometry(r.topCornerRadius - 0.12, r.topCornerRadius + 0.12, 4, 1, a0, 0.55 / 6 * (Math.PI * 0.5))
      );
      dGeo.rotateX(-Math.PI * 0.5);
      const d = new THREE3.Mesh(dGeo, yellowPaintMat);
      d.position.set(cx, 0.038, cz);
      exportGroup.add(d);
    }
  }
  addRoadSegment(
    "Plaza_Inner_Cross_Road",
    r.crossRoadMinX,
    r.crossRoadMaxX,
    r.crossRoadMinZ,
    r.crossRoadMaxZ,
    "ew"
  );
  const nsStripeGeo = trackGeo(new THREE3.BoxGeometry(2.5, 0.01, 0.42));
  for (const cz of r.entranceCrosswalkZs) {
    for (let s = -3; s <= 3; s++) {
      for (const laneX of [-1.9, 1.9]) {
        const bar = setShadow(new THREE3.Mesh(nsStripeGeo, stripePaintMat), false, true);
        bar.position.set(laneX, 0.037, cz + s * 0.58);
        exportGroup.add(bar);
      }
    }
  }
  const ewStripeGeo = trackGeo(new THREE3.BoxGeometry(0.42, 0.01, 2.3));
  for (const cx of r.crossRoadCrosswalkXs) {
    for (let s = -3; s <= 3; s++) {
      for (const laneZ of [r.crossRoadCenterZ - 1.5, r.crossRoadCenterZ + 1.5]) {
        const bar = setShadow(new THREE3.Mesh(ewStripeGeo, stripePaintMat), false, true);
        bar.position.set(cx + s * 0.58, 0.037, laneZ);
        exportGroup.add(bar);
      }
    }
  }
  for (const cx of r.topLoopCrosswalkXs) {
    for (let s = -3; s <= 3; s++) {
      for (const laneZ of [r.topLoopCenterZ - 1.5, r.topLoopCenterZ + 1.5]) {
        const bar = setShadow(new THREE3.Mesh(ewStripeGeo, stripePaintMat), false, true);
        bar.position.set(cx + s * 0.58, 0.037, laneZ);
        exportGroup.add(bar);
      }
    }
  }
  const gateGroup = new THREE3.Group();
  gateGroup.name = "DEBESMSCAT_Main_Gate";
  gateGroup.position.set(0, 0, r.gateZ);
  exportGroup.add(gateGroup);
  const gateLockStatusMat = trackMat(
    new THREE3.MeshStandardMaterial({
      color: 16281969,
      emissive: 15680580,
      emissiveIntensity: 3,
      roughness: 0.2
    })
  );
  const gatePadlockMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 11817737, roughness: 0.42, metalness: 0.72 })
  );
  const gateLeafSteelMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 1974827, roughness: 0.48, metalness: 0.65 })
  );
  const gateLeafPivots = [];
  const leafWidth = 4.55;
  const leafHeight = 2.6;
  const gateHingeX = 4.55;
  const leafRailGeo = trackGeo(new THREE3.BoxGeometry(leafWidth, 0.09, 0.09));
  const leafStileGeo = trackGeo(new THREE3.BoxGeometry(0.1, leafHeight, 0.1));
  const leafBarGeo = trackGeo(new THREE3.CylinderGeometry(0.025, 0.025, leafHeight + 0.12, 6));
  const leafFinialGeo = trackGeo(new THREE3.ConeGeometry(0.048, 0.16, 4));
  const pikeGeo = trackGeo(new THREE3.CylinderGeometry(0.02, 0.032, 1.4, 5));
  for (const dir of [-1, 1]) {
    const px = dir * 5.2;
    const base = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(1.5, 1.1, 1.6)), gateGreenMat));
    base.position.set(px, 0.55, 0);
    gateGroup.add(base);
    const col = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(1.25, 4.6, 1.3)), gateStoneMat));
    col.position.set(px, 3.4, 0);
    gateGroup.add(col);
    const cap = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(1.55, 0.35, 1.6)), gateGreenMat));
    cap.position.set(px, 5.85, 0);
    gateGroup.add(cap);
    const beacon = new THREE3.Mesh(trackGeo(new THREE3.SphereGeometry(0.14, 8, 6)), redBeaconMat);
    beacon.position.set(px, 6.14, 0);
    gateGroup.add(beacon);
    const wall = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(16, 0.9, 0.35)), gateStoneMat));
    wall.position.set(dir * 14, 0.45, 0);
    gateGroup.add(wall);
    const railTop = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(16, 0.08, 0.08)), gateIronMat));
    railTop.position.set(dir * 14, 1.85, 0);
    gateGroup.add(railTop);
    for (let k = 0; k < 14; k++) {
      const pike = setShadow(new THREE3.Mesh(pikeGeo, gateIronMat));
      pike.position.set(dir * (6.6 + k * 1.05), 1.48, 0);
      pike.rotation.z = (rng() - 0.5) * 0.2;
      gateGroup.add(pike);
    }
    const leafPivot = new THREE3.Group();
    leafPivot.name = dir < 0 ? "MainGate_Leaf_West" : "MainGate_Leaf_East";
    leafPivot.position.set(dir * gateHingeX, 0, 0);
    gateGroup.add(leafPivot);
    gateLeafPivots.push({ pivot: leafPivot, dir });
    const signCenter = -dir;
    const midSpanX = signCenter * (leafWidth * 0.5);
    for (const ry of [0.22, 1.25, 2.48]) {
      const rail = setShadow(new THREE3.Mesh(leafRailGeo, gateIronMat));
      rail.position.set(midSpanX, ry, 0);
      leafPivot.add(rail);
    }
    for (const endX of [0.06 * signCenter, (leafWidth - 0.06) * signCenter]) {
      const stile = setShadow(new THREE3.Mesh(leafStileGeo, gateIronMat));
      stile.position.set(endX, leafHeight * 0.5 + 0.08, 0);
      leafPivot.add(stile);
    }
    for (let p = 1; p <= 8; p++) {
      const bx = signCenter * (p * (leafWidth / 9));
      const bar = setShadow(new THREE3.Mesh(leafBarGeo, gateIronMat));
      bar.position.set(bx, leafHeight * 0.5 + 0.1, 0);
      leafPivot.add(bar);
      const finial = new THREE3.Mesh(leafFinialGeo, gateIronMat);
      finial.position.set(bx, leafHeight + 0.24, 0);
      finial.rotation.y = Math.PI * 0.25;
      leafPivot.add(finial);
    }
    if (dir === -1) {
      const lockPlate = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(0.28, 0.42, 0.18)), gateLeafSteelMat));
      lockPlate.position.set(leafWidth - 0.12, 1.24, 0);
      leafPivot.add(lockPlate);
      const padlockBody = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(0.16, 0.22, 0.12)), gatePadlockMat));
      padlockBody.position.set(leafWidth - 0.04, 1.18, -0.14);
      leafPivot.add(padlockBody);
      const lockLight = new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(0.11, 0.11, 0.05)), gateLockStatusMat);
      lockLight.position.set(leafWidth - 0.12, 1.36, -0.11);
      leafPivot.add(lockLight);
    }
  }
  let gateUnlockedTarget = false;
  let gateOpenProgress = 0;
  const archBeam = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(12.2, 1.75, 0.85)), gateGreenMat));
  archBeam.position.set(0, 5.45, 0);
  gateGroup.add(archBeam);
  const gateBannerFront = new THREE3.Mesh(trackGeo(new THREE3.PlaneGeometry(9.6, 1.45)), gateSignMat);
  gateBannerFront.position.set(0, 5.45, 0.45);
  gateGroup.add(gateBannerFront);
  const gateBannerBack = new THREE3.Mesh(trackGeo(new THREE3.PlaneGeometry(9.6, 1.45)), gateSignMat);
  gateBannerBack.position.set(0, 5.45, -0.45);
  gateBannerBack.rotation.y = Math.PI;
  gateGroup.add(gateBannerBack);
  const addWalkApron = (cx, cz, w, d, y = 0) => {
    const walk = setShadow(
      new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(w, 0.048, d)), sidewalkMat),
      false,
      true
    );
    walk.position.set(cx, y, cz);
    exportGroup.add(walk);
  };
  addWalkApron(-5.1, 327.25, 2.2, 17.5, 0.02);
  addWalkApron(-5.1, 272.5, 2.2, 82, 0.02);
  addWalkApron(-5.1, 213, 2.2, 27, 0.02);
  addWalkApron(-5.1, 117.5, 2.2, 142, 0.02);
  addWalkApron(5.1, 267.75, 2.2, 136.5, 0.02);
  addWalkApron(5.1, 141, 2.2, 95, 0.02);
  addWalkApron(5.1, 67.5, 2.2, 42, 0.02);
  addWalkApron(-27.85, 305, 3.2, 4.4);
  addWalkApron(-27.6, 279.45, 3.4, 4.6);
  addWalkApron(-28.8, 256, 2.2, 5.2);
  addWalkApron(-27.4, 229, 2.2, 4.8);
  addWalkApron(-10.8, 173, 9.4, 3.8);
  addWalkApron(-10.6, 150, 9, 3.8);
  addWalkApron(10.7, 156, 9, 3.8);
  addWalkApron(-10.5, 128.5, 8.8, 3.8);
  addWalkApron(-10.6, 95, 9, 3.8);
  addWalkApron(-10.7, 67.5, 9, 3.8);
  addWalkApron(10.7, 114.25, 9, 3.8);
  addWalkApron(10.7, 70, 9, 3.8);
  const houseTrailEW = new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(3.2, 0.032, 2.6)), gravelPathMat);
  houseTrailEW.position.set(44.2, 5e-3, 91);
  exportGroup.add(houseTrailEW);
  const houseTrailNS = new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(2.6, 0.032, 10.5)), gravelPathMat);
  houseTrailNS.position.set(44.5, 5e-3, 86.8);
  exportGroup.add(houseTrailNS);
  const houseTrailTurn = new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(9, 0.032, 2.6)), gravelPathMat);
  houseTrailTurn.position.set(48.2, 5e-3, 82.6);
  exportGroup.add(houseTrailTurn);
  addWalkApron(0, 15.5, 5.4, 13);
  addWalkApron(-26.5, -24.4, 4.6, 5);
  addWalkApron(0, -24.5, 4.6, 5);
  addWalkApron(24.5, -24.5, 4.6, 5);
  addWalkApron(-48.75, -58, 7.5, 4);
  addWalkApron(-48.05, -85, 8.9, 4.4);
  addWalkApron(0, -40.5, 4.6, 5);
  addWalkApron(0, -87, 4.6, 7);
  addWalkApron(0, -106.5, 4.6, 7);
  addWalkApron(-62.6, -22, 6.6, 4);
  addWalkApron(-62.6, -68, 6.6, 4);
  addWalkApron(49.6, -57.5, 5.8, 4.4);
  addWalkApron(48.7, -94.65, 7.6, 4);
  addWalkApron(62.7, -20, 6.6, 4);
  addWalkApron(62.7, -47.8, 6.6, 4);
  addWalkApron(62.7, -90, 6.6, 4.2);
  addWalkApron(-6, -121, 4.8, 4);
  addWalkApron(15.6, -119.8, 4.4, 5);
  const parkBarkMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 4929062, roughness: 0.96, metalness: 0 })
  );
  const parkLeafDarkMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 1985827, roughness: 0.9, flatShading: true })
  );
  const parkLeafMidMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 3108145, roughness: 0.88, flatShading: true })
  );
  const parkLeafLightMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 4556862, roughness: 0.86, flatShading: true })
  );
  const benchWoodMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 8146988, roughness: 0.82, metalness: 0.04 })
  );
  const waterMat = trackMat(
    new THREE3.MeshStandardMaterial({
      color: 1328472,
      emissive: 334372,
      roughness: 0.16,
      metalness: 0.35
    })
  );
  const paddyGreenMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 3496996, roughness: 0.94, metalness: 0 })
  );
  const paddyStalkMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 7834926, roughness: 0.88 })
  );
  const tentCanopyMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 1920728, roughness: 0.82, side: THREE3.DoubleSide })
  );
  const crownGeo = trackGeo(new THREE3.IcosahedronGeometry(1, 1));
  const addLeafyTree = (parent, tx, tz, trunkH, trunkR, yaw) => {
    const tree = new THREE3.Group();
    tree.position.set(tx, 0.04, tz);
    tree.rotation.y = yaw;
    const trunk = setShadow(
      new THREE3.Mesh(trackGeo(new THREE3.CylinderGeometry(trunkR * 0.58, trunkR * 1.12, trunkH, 8)), parkBarkMat),
      true,
      true
    );
    trunk.position.y = trunkH * 0.5;
    tree.add(trunk);
    for (const [px, py, pz, sx, sy, sz, mat] of [
      [0, trunkH + 0.45, 0, 1.32, 0.92, 1.32, parkLeafDarkMat],
      [-0.78, trunkH + 0.08, 0.48, 0.92, 0.72, 0.88, parkLeafMidMat],
      [0.74, trunkH + 0.12, -0.42, 0.88, 0.7, 0.86, parkLeafMidMat],
      [0.25, trunkH + 0.82, 0.42, 0.82, 0.66, 0.78, parkLeafLightMat]
    ]) {
      const puff = setShadow(new THREE3.Mesh(crownGeo, mat), true, true);
      puff.position.set(px, py, pz);
      puff.scale.set(sx, sy, sz);
      tree.add(puff);
    }
    parent.add(tree);
  };
  const benchSeatGeo = trackGeo(new THREE3.BoxGeometry(2.15, 0.055, 0.125));
  const benchBackGeo = trackGeo(new THREE3.BoxGeometry(2.15, 0.115, 0.045));
  const benchLegGeo = trackGeo(new THREE3.BoxGeometry(0.07, 0.44, 0.48));
  const benchPostGeo = trackGeo(new THREE3.BoxGeometry(0.06, 0.46, 0.06));
  const addLongBenchTo = (parent, bx, bz, rotY) => {
    const bench = new THREE3.Group();
    bench.position.set(bx, 0.04, bz);
    bench.rotation.y = rotY;
    for (const lx of [-0.88, 0, 0.88]) {
      const leg = setShadow(new THREE3.Mesh(benchLegGeo, darkSteelMat), true, true);
      leg.position.set(lx, 0.22, 0);
      bench.add(leg);
      const backPost = setShadow(new THREE3.Mesh(benchPostGeo, darkSteelMat), true, true);
      backPost.position.set(lx, 0.62, -0.22);
      backPost.rotation.x = -0.22;
      bench.add(backPost);
    }
    for (const sz of [-0.14, 0.01, 0.16]) {
      const plank = setShadow(new THREE3.Mesh(benchSeatGeo, benchWoodMat), true, true);
      plank.position.set(0, 0.465, sz);
      bench.add(plank);
    }
    for (const [by, bzOff] of [[0.6, -0.2], [0.74, -0.235], [0.88, -0.27]]) {
      const slat = setShadow(new THREE3.Mesh(benchBackGeo, benchWoodMat), true, true);
      slat.position.set(0, by, bzOff);
      slat.rotation.x = -0.22;
      bench.add(slat);
    }
    parent.add(bench);
  };
  {
    const gh = new THREE3.Group();
    gh.name = "Gate_Guard_House_Tent";
    gh.position.set(11.5, 0, 317);
    exportGroup.add(gh);
    const slab = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(3.8, 0.14, 3.4)), sidewalkMat), false, true);
    slab.position.y = 0.07;
    gh.add(slab);
    const booth = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(2.6, 2.35, 2.4)), gateStoneMat));
    booth.position.set(0, 1.24, 0.2);
    gh.add(booth);
    const boothRoof = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(3.1, 0.22, 2.9)), gateGreenMat));
    boothRoof.position.set(0, 2.52, 0.2);
    gh.add(boothRoof);
    const tentRoof = setShadow(new THREE3.Mesh(trackGeo(new THREE3.ConeGeometry(2.35, 0.95, 4)), tentCanopyMat));
    tentRoof.position.set(-0.2, 2.9, -1.65);
    tentRoof.rotation.y = Math.PI * 0.25;
    gh.add(tentRoof);
    for (const px of [-1.45, 1.05]) {
      const tp = setShadow(new THREE3.Mesh(trackGeo(new THREE3.CylinderGeometry(0.04, 0.04, 2.4, 6)), darkSteelMat));
      tp.position.set(px, 1.2, -2.55);
      gh.add(tp);
    }
    const guardLight = new THREE3.PointLight(16765578, 10, 11, 1.6);
    guardLight.position.set(0, 2.35, -1.2);
    gh.add(guardLight);
  }
  {
    const park = new THREE3.Group();
    park.name = "DEBESMSCAT_Park";
    park.position.set(r.parkCenterX, 0, r.parkCenterZ);
    exportGroup.add(park);
    const parkPad = setShadow(new THREE3.Mesh(trackGeo(new THREE3.CircleGeometry(11.5, 28)), grassMat), false, true);
    parkPad.rotation.x = -Math.PI * 0.5;
    parkPad.position.y = 0.015;
    park.add(parkPad);
    const gazeboPad = setShadow(new THREE3.Mesh(trackGeo(new THREE3.CylinderGeometry(4.2, 4.4, 0.14, 16)), sidewalkMat), false, true);
    gazeboPad.position.y = 0.07;
    park.add(gazeboPad);
    const parkSignTex = createWarningSignTexture(maxAnisotropy, "DEBESMSCAT", "CAMPUS PARK");
    textures.push(parkSignTex);
    const parkSignMat = trackMat(new THREE3.MeshStandardMaterial({ map: parkSignTex, roughness: 0.78 }));
    for (const sx of [-2.2, 2.2]) {
      const post = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(0.16, 2.4, 0.16)), curbConcreteMat));
      post.position.set(sx, 1.2, 5.2);
      park.add(post);
    }
    const signBoard = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(4.8, 1.35, 0.18)), parkSignMat));
    signBoard.position.set(0, 1.85, 5.2);
    park.add(signBoard);
    addLongBenchTo(park, -5.2, 0, Math.PI * 0.5);
    addLongBenchTo(park, 5.2, 0, -Math.PI * 0.5);
    addLongBenchTo(park, 0, -5.2, 0);
    addLeafyTree(park, -7.8, -6.2, 3, 0.2, 0.4);
    addLeafyTree(park, 7.8, -6, 3.2, 0.2, 1.9);
    addLeafyTree(park, -8.2, 4.8, 2.9, 0.19, 3.1);
  }
  {
    const rf = new THREE3.Group();
    rf.name = "Campus_Rice_Field";
    exportGroup.add(rf);
    const basin = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(11.6, 0.08, 25.6)), paddyGreenMat), false, true);
    basin.position.set(-12.5, 0.04, 261);
    rf.add(basin);
    const dikeNSGeo = trackGeo(new THREE3.BoxGeometry(0.32, 0.26, 26));
    for (const dx of [-18.35, -6.65]) {
      const dike = setShadow(new THREE3.Mesh(dikeNSGeo, curbConcreteMat), false, true);
      dike.position.set(dx, 0.13, 261);
      rf.add(dike);
    }
    const stalkGeo = trackGeo(new THREE3.ConeGeometry(0.06, 0.56, 4));
    const stalkCount = 11 * 22;
    const stalkIM = new THREE3.InstancedMesh(stalkGeo, paddyStalkMat, stalkCount);
    let si = 0;
    for (let ix = 0; ix < 11; ix++) {
      for (let iz = 0; iz < 22; iz++) {
        _dummy.position.set(-17.3 + ix * 0.96, 0.3, 249.5 + iz * 1.08);
        _dummy.rotation.set((rng() - 0.5) * 0.16, rng() * Math.PI, (rng() - 0.5) * 0.16);
        _dummy.scale.setScalar(0.9 + rng() * 0.35);
        _dummy.updateMatrix();
        stalkIM.setMatrixAt(si++, _dummy.matrix);
      }
    }
    stalkIM.computeBoundingSphere();
    rf.add(stalkIM);
  }
  {
    const gdn = new THREE3.Group();
    gdn.name = "West_Campus_Garden";
    gdn.position.set(-14.5, 0, 209);
    exportGroup.add(gdn);
    const lawn = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(10.5, 0.08, 10.5)), paddyGreenMat), false, true);
    lawn.position.y = 0.04;
    gdn.add(lawn);
    addLeafyTree(gdn, -3.2, -2.5, 2.7, 0.17, 0.5);
    addLeafyTree(gdn, 3, 2.6, 2.8, 0.17, 2.2);
    const bushBallGeo = trackGeo(new THREE3.DodecahedronGeometry(0.45, 0));
    for (const [bx, bz] of [[-3.5, 3.2], [0, 3.8], [3.5, -3], [-1.5, -3.5]]) {
      const bush = setShadow(new THREE3.Mesh(bushBallGeo, parkLeafMidMat), true, true);
      bush.position.set(bx, 0.35, bz);
      gdn.add(bush);
    }
  }
  {
    const riverGroup = new THREE3.Group();
    riverGroup.name = "Campus_River_Bridge_Dam";
    exportGroup.add(riverGroup);
    const water = new THREE3.Mesh(trackGeo(new THREE3.PlaneGeometry(240, 10.2)), waterMat);
    water.rotation.x = -Math.PI * 0.5;
    water.position.set(0, 0.018, 194);
    riverGroup.add(water);
    const bankWallGeo = trackGeo(new THREE3.BoxGeometry(86, 0.68, 0.55));
    for (const zPos of [188.85, 199.15]) {
      const wBank = setShadow(new THREE3.Mesh(bankWallGeo, curbConcreteMat), false, true);
      wBank.position.set(-49.4, 0.34, zPos);
      riverGroup.add(wBank);
      const eBank = setShadow(new THREE3.Mesh(bankWallGeo, curbConcreteMat), false, true);
      eBank.position.set(49.4, 0.34, zPos);
      riverGroup.add(eBank);
    }
    const bridgeDeck = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(12.8, 0.14, 11.2)), plainAsphaltMat), true, true);
    bridgeDeck.position.set(0, 0.02, 194);
    riverGroup.add(bridgeDeck);
    for (const rx of [-6.32, 6.32]) {
      const parapet = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(0.32, 1.05, 11.2)), curbConcreteMat), true, true);
      parapet.position.set(rx, 0.56, 194);
      riverGroup.add(parapet);
    }
    const wall = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(6.8, 2.2, 0.7)), gateStoneMat), true, true);
    wall.position.set(-15, 1.1, 186);
    riverGroup.add(wall);
    const damBody = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(5.6, 2.4, 7.2)), curbConcreteMat), true, true);
    damBody.position.set(14.5, 0.75, 194);
    riverGroup.add(damBody);
    const gateFrame = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(3.2, 2.8, 0.35)), darkSteelMat), true, true);
    gateFrame.position.set(14.5, 2.1, 194);
    riverGroup.add(gateFrame);
  }
  {
    const fg = new THREE3.Group();
    fg.name = "Roadside_Fences_And_Courtyard";
    exportGroup.add(fg);
    const addFenceSeg = (z0, z1) => {
      const len = z1 - z0;
      const cz = (z0 + z1) * 0.5;
      const rail = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(0.1, 0.9, len)), gateIronMat), true, true);
      rail.position.set(-12.65, 0.7, cz);
      fg.add(rail);
      const count = Math.max(2, Math.round(len / 2.2));
      const postGeo = trackGeo(new THREE3.BoxGeometry(0.18, 1.25, 0.18));
      for (let i = 0; i <= count; i++) {
        const post = setShadow(new THREE3.Mesh(postGeo, curbConcreteMat), true, true);
        post.position.set(-12.65, 0.62, z0 + i / count * len);
        fg.add(post);
      }
    };
    addFenceSeg(175.5, 181.5);
    addFenceSeg(164.5, 170.5);
    addFenceSeg(152.5, 160);
    addFenceSeg(140, 147.5);
    addFenceSeg(130.5, 135.5);
    addFenceSeg(117, 126);
    addFenceSeg(97.5, 105);
    addFenceSeg(85, 92.5);
    addFenceSeg(70, 77);
    addFenceSeg(58.5, 65);
    const courtyardBushGeo = trackGeo(new THREE3.DodecahedronGeometry(0.55, 0));
    for (const [bx, bz] of [
      [-31.5, 295.6],
      [-33.2, 296.4],
      [-34.8, 295.2],
      [-31.6, 267.8],
      [-33.4, 267],
      [-35, 268.2]
    ]) {
      const bMesh = setShadow(new THREE3.Mesh(courtyardBushGeo, parkLeafMidMat), true, true);
      bMesh.position.set(bx, 0.42, bz);
      bMesh.scale.set(1.2, 0.85, 1.15);
      fg.add(bMesh);
    }
    const postBoxGeo = trackGeo(new THREE3.BoxGeometry(0.16, 1.05, 0.16));
    const addBoxFence = (x0, x1, z0, z1) => {
      const w = x1 - x0;
      const d = z1 - z0;
      const cx = (x0 + x1) * 0.5;
      const cz = (z0 + z1) * 0.5;
      for (const rz of [z0, z1]) {
        const railEW = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(w, 0.08, 0.08)), gateIronMat), true, true);
        railEW.position.set(cx, 0.68, rz);
        fg.add(railEW);
      }
      for (const rx of [x0, x1]) {
        const railNS = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(0.08, 0.08, d)), gateIronMat), true, true);
        railNS.position.set(rx, 0.68, cz);
        fg.add(railNS);
      }
      for (let i = 0; i <= 4; i++) {
        const px = x0 + i / 4 * w;
        for (const pz of [z0, z1]) {
          const p = setShadow(new THREE3.Mesh(postBoxGeo, curbConcreteMat), true, true);
          p.position.set(px, 0.52, pz);
          fg.add(p);
        }
      }
      for (let i = 1; i <= 3; i++) {
        const pz = z0 + i / 4 * d;
        for (const px of [x0, x1]) {
          const p = setShadow(new THREE3.Mesh(postBoxGeo, curbConcreteMat), true, true);
          p.position.set(px, 0.52, pz);
          fg.add(p);
        }
      }
    };
    addBoxFence(-18.5, -6.5, 294, 310);
    addLeafyTree(fg, -14.5, 305.5, 2.9, 0.18, 0.4);
    addLeafyTree(fg, -10.5, 298.5, 3, 0.19, 2.1);
    addBoxFence(-18.5, -6.5, 276, 290);
    addLeafyTree(fg, -14.5, 285.5, 2.8, 0.18, 1.3);
    addLeafyTree(fg, -10.5, 280, 2.9, 0.18, 3.5);
    const rfPost = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(0.42, 1.35, 0.42)), gateStoneMat), true, true);
    rfPost.position.set(-8.8, 0.68, 244.2);
    fg.add(rfPost);
    addBoxFence(-18.5, -6.5, 234, 242);
    addLeafyTree(fg, -14.5, 238, 2.7, 0.17, 0.7);
    addLeafyTree(fg, -9.5, 238, 2.8, 0.18, 2.6);
    addBoxFence(-18.5, -6.5, 216, 224);
    addLeafyTree(fg, -14.5, 220, 2.7, 0.17, 1.9);
    addLeafyTree(fg, -9.5, 220, 2.8, 0.18, 4.1);
    addLeafyTree(fg, -10.8, 113.5, 2.8, 0.18, 0.3);
    addLeafyTree(fg, -10.4, 107.2, 2.9, 0.18, 2);
    const tblTop = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(1.6, 0.08, 1.1)), benchWoodMat), true, true);
    tblTop.position.set(-10.2, 0.74, 110.5);
    fg.add(tblTop);
    for (const dx of [-0.62, 0.62]) {
      for (const dz of [-0.4, 0.4]) {
        const leg = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(0.08, 0.72, 0.08)), darkSteelMat));
        leg.position.set(-10.2 + dx, 0.36, 110.5 + dz);
        fg.add(leg);
      }
    }
    addLeafyTree(fg, -10.8, 83.2, 2.8, 0.18, 1.1);
    addLeafyTree(fg, -10.4, 77.5, 2.7, 0.17, 3.6);
    addLongBenchTo(fg, -10.2, 80.5, Math.PI * 0.5);
    addLongBenchTo(fg, 9.2, 123, -Math.PI * 0.5);
  }
  {
    const p4 = new THREE3.Group();
    p4.name = "Page4_Plaza_Stands_And_Garden";
    exportGroup.add(p4);
    const standGeo = trackGeo(new THREE3.BoxGeometry(0.85, 1.1, 0.85));
    const standCapGeo = trackGeo(new THREE3.BoxGeometry(1, 0.14, 1));
    for (const sx of [-10, -6, -2, 2, 6, 10]) {
      const base = setShadow(new THREE3.Mesh(standGeo, curbConcreteMat), true, true);
      base.position.set(sx, 0.55, 11.5);
      p4.add(base);
      const cap = setShadow(new THREE3.Mesh(standCapGeo, gateGreenMat), true, true);
      cap.position.set(sx, 1.16, 11.5);
      p4.add(cap);
    }
    addLeafyTree(p4, -14.5, 16, 3.1, 0.19, 0.2);
    addLeafyTree(p4, -19.5, 7.5, 2.9, 0.18, 1.8);
    addLeafyTree(p4, 15, 15.5, 3, 0.19, 4.1);
    addLeafyTree(p4, 19.5, 11, 3.1, 0.19, 2.7);
    addLeafyTree(p4, 14.5, 7.2, 2.9, 0.18, 0.9);
    const pondRim = setShadow(new THREE3.Mesh(trackGeo(new THREE3.TorusGeometry(2.1, 0.26, 8, 24)), curbConcreteMat), false, true);
    pondRim.rotation.x = Math.PI * 0.5;
    pondRim.position.set(-16, 0.14, 11);
    p4.add(pondRim);
    const pondWater = new THREE3.Mesh(trackGeo(new THREE3.CircleGeometry(2, 24)), waterMat);
    pondWater.rotation.x = -Math.PI * 0.5;
    pondWater.position.set(-16, 0.12, 11);
    p4.add(pondWater);
    for (const zOff of [0, -4.2]) {
      const wavyPts = [
        [34.5, -24.5 + zOff],
        [37.5, -27 + zOff],
        [40.5, -30.5 + zOff],
        [43.8, -33.2 + zOff],
        [46.8, -36.8 + zOff]
      ];
      const wavyMesh = setShadow(
        new THREE3.Mesh(trackGeo(buildPolylineRibbonGeometry(wavyPts, 0.72, 0.04)), sidewalkMat),
        false,
        true
      );
      p4.add(wavyMesh);
    }
  }
  {
    const fieldGrassMat = trackMat(
      new THREE3.MeshStandardMaterial({ color: 2509859, map: grassTex, roughness: 0.94 })
    );
    const fieldPad = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(32, 0.05, 17.5)), fieldGrassMat), false, true);
    fieldPad.name = "Campus_Athletic_Field";
    fieldPad.position.set(r.groundCenterX, 0.018, r.groundCenterZ);
    exportGroup.add(fieldPad);
    const trackOuterGeo = trackGeo(new THREE3.RingGeometry(9.6, 11.4, 40));
    trackOuterGeo.rotateX(-Math.PI * 0.5);
    const trackOval = setShadow(new THREE3.Mesh(trackOuterGeo, trackClayMat), false, true);
    trackOval.position.set(r.groundCenterX, 0.025, r.groundCenterZ);
    trackOval.scale.set(1.52, 1, 0.72);
    exportGroup.add(trackOval);
    const trackLineGeo = trackGeo(new THREE3.RingGeometry(10.45, 10.58, 40));
    trackLineGeo.rotateX(-Math.PI * 0.5);
    const trackLine = new THREE3.Mesh(trackLineGeo, stripePaintMat);
    trackLine.position.set(r.groundCenterX, 0.028, r.groundCenterZ);
    trackLine.scale.set(1.52, 1, 0.72);
    exportGroup.add(trackLine);
  }
  const poleSpecs = [
    // West Entrance Avenue line (0..6 spanning Page 1 Gate Z=318 -> Page 3 Z=49)
    { id: "W0", x: -6.55, z: 316, yaw: Math.PI * 0.5, leanX: 0.04, leanZ: -0.02, hasTransformer: true, hasLamp: true },
    { id: "W1", x: -6.55, z: 274, yaw: Math.PI * 0.5, leanX: -0.035, leanZ: 0.02, hasLamp: true },
    { id: "W2", x: -6.55, z: 218, yaw: Math.PI * 0.5, leanX: 0.04, leanZ: 0.025, hasLamp: true },
    { id: "W3", x: -6.55, z: 162, yaw: Math.PI * 0.5, leanX: -0.03, leanZ: -0.025, hasTransformer: true, hasLamp: true },
    { id: "W4", x: -6.55, z: 118, yaw: Math.PI * 0.5, leanX: 0.04, leanZ: 0.02, hasLamp: true },
    { id: "W5", x: -6.55, z: 82, yaw: Math.PI * 0.5, leanX: -0.035, leanZ: -0.02, hasLamp: true },
    { id: "W6", x: -6.55, z: 49, yaw: Math.PI * 0.5, leanX: 0.04, leanZ: -0.03, hasLamp: true },
    // East Entrance Avenue line (7..13)
    { id: "E0", x: 6.55, z: 316, yaw: -Math.PI * 0.5, leanX: -0.035, leanZ: 0.02, hasLamp: true },
    { id: "E1", x: 6.55, z: 274, yaw: -Math.PI * 0.5, leanX: 0.04, leanZ: -0.02, hasTransformer: true, hasLamp: true },
    { id: "E2", x: 6.55, z: 218, yaw: -Math.PI * 0.5, leanX: -0.04, leanZ: 0.025, hasLamp: true },
    { id: "E3", x: 6.55, z: 162, yaw: -Math.PI * 0.5, leanX: 0.035, leanZ: 0.025, hasLamp: true },
    { id: "E4", x: 6.55, z: 118, yaw: -Math.PI * 0.5, leanX: -0.04, leanZ: -0.02, hasTransformer: true, hasLamp: true },
    { id: "E5", x: 6.55, z: 82, yaw: -Math.PI * 0.5, leanX: 0.035, leanZ: 0.02, hasLamp: true },
    { id: "E6", x: 6.55, z: 49, yaw: -Math.PI * 0.5, leanX: -0.03, leanZ: -0.02, hasLamp: true },
    // Inner Cross Road (14..17)
    { id: "C0", x: -46, z: -14.2, yaw: Math.PI, leanX: 0.04, leanZ: 0.02, hasTransformer: true, hasLamp: true },
    { id: "C1", x: -16, z: -14.2, yaw: Math.PI, leanX: -0.035, leanZ: -0.02, hasLamp: true },
    { id: "C2", x: 14, z: -14.2, yaw: Math.PI, leanX: 0.035, leanZ: 0.025, hasLamp: true },
    { id: "C3", x: 46, z: -14.2, yaw: Math.PI, leanX: -0.04, leanZ: -0.02, hasTransformer: true, hasLamp: true },
    // Outer West, North & East Loop alleys (18..25)
    { id: "WL0", x: -60.5, z: -38, yaw: Math.PI * 0.5, leanX: 0.045, leanZ: 0.02, hasLamp: true },
    { id: "WL1", x: -60.5, z: -55, yaw: Math.PI * 0.5, leanX: -0.04, leanZ: -0.03, hasTransformer: true, hasLamp: true },
    { id: "WL2", x: -60.5, z: -86, yaw: Math.PI * 0.5, leanX: 0.035, leanZ: 0.03, hasLamp: true },
    { id: "NL0", x: -24, z: -118.4, yaw: 0, leanX: -0.03, leanZ: 0.03, hasLamp: true },
    { id: "NL1", x: 18, z: -118.4, yaw: 0, leanX: 0.04, leanZ: -0.025, hasTransformer: true, hasLamp: true },
    { id: "EL0", x: 60.5, z: -72, yaw: -Math.PI * 0.5, leanX: -0.035, leanZ: 0.02, hasLamp: true },
    { id: "EL1", x: 60.5, z: -36, yaw: -Math.PI * 0.5, leanX: 0.045, leanZ: -0.03, hasTransformer: true, hasLamp: true },
    { id: "EL2", x: 60.5, z: -4, yaw: -Math.PI * 0.5, leanX: -0.04, leanZ: 0.02, hasLamp: true }
  ];
  const poleH = 8.4;
  const poleShaftGeo = trackGeo(new THREE3.CylinderGeometry(0.11, 0.165, poleH, 8));
  const poleMoundGeo = trackGeo(new THREE3.CylinderGeometry(0.24, 0.42, 0.24, 8));
  const crossArmGeo = trackGeo(new THREE3.BoxGeometry(2.05, 0.12, 0.12));
  const braceGeo = trackGeo(new THREE3.BoxGeometry(0.045, 0.78, 0.045));
  const stepPegGeo = trackGeo(new THREE3.CylinderGeometry(0.015, 0.015, 0.22, 5));
  const insBaseGeo = trackGeo(new THREE3.CylinderGeometry(0.04, 0.055, 0.15, 6));
  const xformerGeo = trackGeo(new THREE3.CylinderGeometry(0.26, 0.26, 0.72, 10));
  const armCurve = new THREE3.CatmullRomCurve3([
    new THREE3.Vector3(0, 6.2, 0),
    new THREE3.Vector3(0, 6.55, 0.65),
    new THREE3.Vector3(0, 6.42, 1.55)
  ]);
  const lampArmGeo = trackGeo(new THREE3.TubeGeometry(armCurve, 8, 0.038, 6, false));
  const hoodGeo = trackGeo(new THREE3.ConeGeometry(0.28, 0.16, 8, 1, true));
  const bulbGeo = trackGeo(new THREE3.SphereGeometry(0.11, 8, 6));
  const lampConeGeo = trackGeo(new THREE3.ConeGeometry(0.95, 3.6, 12, 1, true));
  const poleInsulatorAnchors = [];
  const sparkFlashes = [];
  const lampCones = [];
  for (const spec of poleSpecs) {
    const pg = new THREE3.Group();
    pg.name = `UtilityPole_${spec.id}`;
    pg.position.set(spec.x, 0.02, spec.z);
    pg.rotation.set(spec.leanZ, spec.yaw, spec.leanX);
    exportGroup.add(pg);
    const mound = setShadow(new THREE3.Mesh(poleMoundGeo, gravelPathMat), false, true);
    mound.position.y = 0.12;
    pg.add(mound);
    const shaft = setShadow(new THREE3.Mesh(poleShaftGeo, creosotePoleMat));
    shaft.position.y = poleH * 0.5;
    pg.add(shaft);
    for (let s = 0; s < 7; s++) {
      const side = s % 2 === 0 ? 1 : -1;
      const peg = new THREE3.Mesh(stepPegGeo, rustedIronMat);
      peg.rotation.z = Math.PI * 0.5;
      peg.position.set(side * 0.17, 2.2 + s * 0.68, 0);
      pg.add(peg);
    }
    const armY = poleH - 0.58;
    const arm = setShadow(new THREE3.Mesh(crossArmGeo, creosotePoleMat));
    arm.position.set(0, armY, 0.08);
    pg.add(arm);
    const lowerArm = setShadow(new THREE3.Mesh(crossArmGeo, creosotePoleMat));
    lowerArm.scale.set(0.75, 0.85, 0.85);
    lowerArm.position.set(0, armY - 0.85, -0.06);
    pg.add(lowerArm);
    for (const bx of [-0.42, 0.42]) {
      const brace = new THREE3.Mesh(braceGeo, rustedIronMat);
      brace.position.set(bx, armY - 0.28, 0.08);
      brace.rotation.z = bx < 0 ? -0.78 : 0.78;
      pg.add(brace);
    }
    pg.updateMatrixWorld(true);
    const anchors = [];
    for (const ix of [-0.84, 0, 0.84]) {
      const ins = new THREE3.Mesh(insBaseGeo, ceramicInsulatorMat);
      ins.position.set(ix, armY + 0.13, 0.08);
      pg.add(ins);
      anchors.push(new THREE3.Vector3(ix, armY + 0.2, 0.08).applyMatrix4(pg.matrixWorld));
    }
    poleInsulatorAnchors.push(anchors);
    if (spec.hasTransformer) {
      const drum = setShadow(new THREE3.Mesh(xformerGeo, rustedIronMat));
      drum.position.set(-0.36, armY - 1.35, -0.02);
      pg.add(drum);
      const spark = new THREE3.Mesh(trackGeo(new THREE3.SphereGeometry(0.18, 6, 6)), sparkMat);
      spark.position.set(-0.36, armY - 0.88, -0.02);
      pg.add(spark);
      sparkFlashes.push(spark);
    }
    if (spec.hasLamp) {
      pg.add(setShadow(new THREE3.Mesh(lampArmGeo, rustedIronMat)));
      const hood = setShadow(new THREE3.Mesh(hoodGeo, darkSteelMat));
      hood.position.set(0, 6.38, 1.55);
      pg.add(hood);
      const bulb = new THREE3.Mesh(bulbGeo, lampBulbMat);
      bulb.position.set(0, 6.31, 1.55);
      pg.add(bulb);
      const cone = new THREE3.Mesh(lampConeGeo, lampConeMat);
      cone.position.set(0, 4.45, 1.55);
      pg.add(cone);
      lampCones.push(cone);
    }
  }
  const addSagWire = (a, b, sag, rad = 0.022) => {
    const mid = new THREE3.Vector3().addVectors(a, b).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE3.QuadraticBezierCurve3(a, mid, b);
    const tube = new THREE3.Mesh(trackGeo(new THREE3.TubeGeometry(curve, 8, rad, 4, false)), powerCableMat);
    exportGroup.add(tube);
  };
  const wireLinks = [
    // West Avenue run (0..6)
    [0, 1, 1.2],
    [1, 2, 1.25],
    [2, 3, 1.2],
    [3, 4, 1.2],
    [4, 5, 1.2],
    [5, 6, 1.2],
    // East Avenue run (7..13)
    [7, 8, 1.2],
    [8, 9, 1.25],
    [9, 10, 1.2],
    [10, 11, 1.2],
    [11, 12, 1.2],
    [12, 13, 1.2],
    // Overhead road crossovers across Entrance Avenue!
    [0, 7, 0.85],
    [1, 8, 0.9],
    [2, 9, 0.88],
    [3, 10, 0.9],
    [4, 11, 0.92],
    [5, 12, 0.9],
    [6, 13, 0.92],
    // Inner Cross Road (14..17)
    [14, 15, 1.1],
    [15, 16, 1.4],
    [16, 17, 1.1],
    // Outer Loop perimeter (18..25)
    [18, 19, 1.25],
    [19, 20, 1.25],
    [20, 21, 1.5],
    [21, 22, 1.3],
    [22, 23, 1.5],
    [23, 24, 1.2],
    [24, 25, 1.25]
  ];
  for (const [idxA, idxB, sag] of wireLinks) {
    for (let w = 0; w < 3; w++) {
      addSagWire(poleInsulatorAnchors[idxA][w], poleInsulatorAnchors[idxB][w], sag + w * 0.12);
    }
  }
  const danglePivots = [];
  for (const [poleIdx, insIdx, swayScale] of [
    [8, 2, 1],
    [3, 0, -0.9],
    [19, 1, 0.85],
    [24, 2, -0.8]
  ]) {
    const pivot = new THREE3.Group();
    pivot.position.copy(poleInsulatorAnchors[poleIdx][insIdx]);
    exportGroup.add(pivot);
    const snapCurve = new THREE3.CatmullRomCurve3([
      new THREE3.Vector3(0, 0, 0),
      new THREE3.Vector3(0.32 * swayScale, -2, 0.25),
      new THREE3.Vector3(0.18 * swayScale, -4.3, -0.18),
      new THREE3.Vector3(0.45 * swayScale, -6.2, 0.3)
    ]);
    const snapMesh = new THREE3.Mesh(
      trackGeo(new THREE3.TubeGeometry(snapCurve, 10, 0.02, 4, false)),
      powerCableMat
    );
    pivot.add(snapMesh);
    danglePivots.push(pivot);
  }
  const fallenPoleSpecs = [
    { id: "FP_GATE_W", x: -6.45, z: 291.8, fallYaw: 2.38, leanPitch: 1.5, hasTransformer: true, hasBrokenLamp: true },
    { id: "FP_AVE_E1", x: 6.45, z: 238, fallYaw: -2.42, leanPitch: 1.49, hasBrokenLamp: true },
    { id: "FP_AVE_W2", x: -6.45, z: 140, fallYaw: 2.45, leanPitch: 1.5, hasTransformer: true, hasBrokenLamp: true },
    { id: "FP_AVE_E2", x: 6.45, z: 60, fallYaw: -2.35, leanPitch: 1.51, hasBrokenLamp: true },
    { id: "FP_CROSS_W", x: -34, z: -14.2, fallYaw: 1.92, leanPitch: 1.48, hasTransformer: true },
    { id: "FP_CROSS_E", x: 34, z: -14.2, fallYaw: -1.86, leanPitch: 1.5, hasBrokenLamp: true },
    { id: "FP_LOOP_W", x: -60.5, z: -72, fallYaw: 1.12, leanPitch: 1.49, hasTransformer: true },
    { id: "FP_LOOP_E", x: 60.5, z: -56, fallYaw: -1.24, leanPitch: 1.5, hasBrokenLamp: true }
  ];
  const splinterWoodMat = trackMat(
    new THREE3.MeshStandardMaterial({ color: 8019008, roughness: 0.94, metalness: 0.02 })
  );
  const scorchOilMat = trackMat(
    new THREE3.MeshBasicMaterial({ color: 329224, transparent: true, opacity: 0.58, depthWrite: false })
  );
  const stumpGeo = trackGeo(new THREE3.CylinderGeometry(0.145, 0.168, 1.15, 8));
  const splinterSpikeGeo = trackGeo(new THREE3.ConeGeometry(0.036, 0.34, 4));
  const fallenShaftGeo = trackGeo(new THREE3.CylinderGeometry(0.105, 0.148, 6.85, 8));
  const scorchDiscGeo = trackGeo(new THREE3.CircleGeometry(1.15, 16));
  for (let fpIdx = 0; fpIdx < fallenPoleSpecs.length; fpIdx++) {
    const fp = fallenPoleSpecs[fpIdx];
    const fg = new THREE3.Group();
    fg.name = `FallenUtilityPole_${fp.id}`;
    fg.position.set(fp.x, 0.02, fp.z);
    fg.rotation.y = fp.fallYaw;
    exportGroup.add(fg);
    const baseMound = setShadow(new THREE3.Mesh(poleMoundGeo, gravelPathMat), false, true);
    baseMound.position.y = 0.12;
    fg.add(baseMound);
    const stumpPivot = new THREE3.Group();
    stumpPivot.rotation.set(0.08, 0, -0.06);
    fg.add(stumpPivot);
    const stump = setShadow(new THREE3.Mesh(stumpGeo, creosotePoleMat));
    stump.position.y = 0.57;
    stumpPivot.add(stump);
    for (let sp = 0; sp < 5; sp++) {
      const ang = sp / 5 * Math.PI * 2;
      const spike = new THREE3.Mesh(splinterSpikeGeo, splinterWoodMat);
      spike.position.set(Math.cos(ang) * 0.075, 1.18 + sp % 2 * 0.06, Math.sin(ang) * 0.075);
      spike.rotation.set(Math.sin(ang) * 0.28, ang, -Math.cos(ang) * 0.28);
      stumpPivot.add(spike);
    }
    const fallPivot = new THREE3.Group();
    fallPivot.position.set(0, 0.22, 0.58);
    fallPivot.rotation.set(fp.leanPitch ?? 1.5, 0.04 * (fpIdx % 2 === 0 ? 1 : -1), 0.14 * (fpIdx % 2 === 0 ? 1 : -1));
    fg.add(fallPivot);
    const shaft = setShadow(new THREE3.Mesh(fallenShaftGeo, creosotePoleMat));
    shaft.position.y = 3.42;
    fallPivot.add(shaft);
    for (let s = 0; s < 5; s++) {
      const side = s % 2 === 0 ? 1 : -1;
      const peg = new THREE3.Mesh(stepPegGeo, rustedIronMat);
      peg.rotation.z = Math.PI * 0.5;
      peg.position.set(side * 0.15, 1.4 + s * 0.9, 0);
      fallPivot.add(peg);
    }
    const topArmY = 6.22;
    const arm = setShadow(new THREE3.Mesh(crossArmGeo, creosotePoleMat));
    arm.position.set(0, topArmY, 0.08);
    arm.rotation.z = 0.18;
    fallPivot.add(arm);
    const lowerArm = setShadow(new THREE3.Mesh(crossArmGeo, creosotePoleMat));
    lowerArm.scale.set(0.75, 0.85, 0.85);
    lowerArm.position.set(0, topArmY - 0.82, -0.06);
    lowerArm.rotation.z = -0.14;
    fallPivot.add(lowerArm);
    for (const bx of [-0.42, 0.42]) {
      const brace = new THREE3.Mesh(braceGeo, rustedIronMat);
      brace.position.set(bx, topArmY - 0.26, 0.08);
      brace.rotation.z = bx < 0 ? -0.72 : 0.72;
      fallPivot.add(brace);
    }
    for (const ix of [-0.84, 0, 0.84]) {
      const ins = new THREE3.Mesh(insBaseGeo, ceramicInsulatorMat);
      ins.position.set(ix, topArmY + 0.12 + ix * 0.18, 0.08);
      fallPivot.add(ins);
    }
    if (fp.hasTransformer) {
      const drum = setShadow(new THREE3.Mesh(xformerGeo, rustedIronMat));
      drum.position.set(-0.36, topArmY - 1.32, -0.02);
      drum.rotation.z = 0.22;
      fallPivot.add(drum);
      const oilPool = new THREE3.Mesh(scorchDiscGeo, scorchOilMat);
      oilPool.rotation.x = -Math.PI * 0.5;
      oilPool.position.set(-0.35, 0.02, 5.2);
      fg.add(oilPool);
    }
    if (fp.hasBrokenLamp) {
      const lampArm = setShadow(new THREE3.Mesh(lampArmGeo, rustedIronMat));
      lampArm.position.y = -0.5;
      fallPivot.add(lampArm);
      const hood = setShadow(new THREE3.Mesh(hoodGeo, darkSteelMat));
      hood.position.set(0, 5.88, 1.55);
      fallPivot.add(hood);
      const bulb = new THREE3.Mesh(bulbGeo, lampBulbMat);
      bulb.position.set(0, 5.81, 1.55);
      fallPivot.add(bulb);
    }
    for (let w = 0; w < 2; w++) {
      const side = w === 0 ? -0.82 : 0.82;
      const groundCable = new THREE3.CatmullRomCurve3([
        new THREE3.Vector3(side, 0.34, 6.75),
        new THREE3.Vector3(side * 1.35, 0.07, 7.6),
        new THREE3.Vector3(side * 0.55, 0.05, 8.65),
        new THREE3.Vector3(side * 1.25, 0.04, 9.55)
      ]);
      const cableMesh = new THREE3.Mesh(
        trackGeo(new THREE3.TubeGeometry(groundCable, 10, 0.02, 4, false)),
        powerCableMat
      );
      fg.add(cableMesh);
    }
    const groundSpark = new THREE3.Mesh(trackGeo(new THREE3.SphereGeometry(0.24, 6, 6)), sparkMat);
    groundSpark.position.set(0.65, 0.14, 7.65);
    fg.add(groundSpark);
    sparkFlashes.push(groundSpark);
  }
  const oakSpecs = [
    // Page 1: Flanking Main Gate (Z=324), DEBESMSCAT Park (-46, 296), Rice Field & Entrance Ave
    { x: -11.5, z: 332, h: 7.8, r: 0.3, leanX: 0.08, leanZ: 0.04, yaw: 0.5, bare: true },
    { x: 11.5, z: 332, h: 7.6, r: 0.29, leanX: -0.09, leanZ: 0.04, yaw: 2.2, bare: false },
    { x: 19.5, z: 314, h: 7.9, r: 0.31, leanX: -0.08, leanZ: -0.04, yaw: 1.4, bare: true },
    { x: 13.5, z: 294, h: 7.6, r: 0.29, leanX: -0.09, leanZ: 0.04, yaw: 3.1, bare: false },
    { x: -42, z: 304, h: 7.7, r: 0.3, leanX: 0.08, leanZ: 0.03, yaw: 2.7, bare: false },
    { x: -62.5, z: 294, h: 8.4, r: 0.33, leanX: 0.07, leanZ: -0.04, yaw: 4.5, bare: true },
    { x: -52, z: 279, h: 8.2, r: 0.32, leanX: -0.06, leanZ: 0.04, yaw: 1.8, bare: false },
    { x: 13.5, z: 268, h: 7.8, r: 0.3, leanX: -0.08, leanZ: 0.03, yaw: 0.7, bare: true },
    { x: 14, z: 238, h: 7.5, r: 0.29, leanX: -0.07, leanZ: -0.04, yaw: 3.8, bare: false },
    { x: -41.5, z: 230, h: 8.3, r: 0.33, leanX: 0.07, leanZ: 0.04, yaw: 2.1, bare: true },
    { x: 12.5, z: 212, h: 7.6, r: 0.3, leanX: -0.09, leanZ: 0.04, yaw: 5, bare: false },
    { x: -27, z: 212, h: 7.9, r: 0.31, leanX: 0.08, leanZ: -0.03, yaw: 1.1, bare: true },
    // Page 2: North of River (Z=186..202) & East Woods / Sidewalk Alleys
    { x: -9.5, z: 180, h: 7.4, r: 0.28, leanX: 0.1, leanZ: 0.05, yaw: 0.4, bare: true },
    { x: 9.5, z: 180, h: 7.3, r: 0.28, leanX: -0.1, leanZ: 0.04, yaw: 2.1, bare: false },
    { x: 12.5, z: 142, h: 7.2, r: 0.27, leanX: -0.09, leanZ: 0.04, yaw: 3.4, bare: false },
    { x: -12, z: 137, h: 7.3, r: 0.28, leanX: 0.08, leanZ: 0.03, yaw: 4.8, bare: true },
    // Page 3: Trees drawn in Courtyard between CCIT / Blue Bldg / Function Hall & East side!
    { x: -14.2, z: 112.5, h: 7.4, r: 0.28, leanX: 0.07, leanZ: -0.03, yaw: 0.9, bare: false },
    { x: -14.4, z: 108.5, h: 7, r: 0.26, leanX: 0.09, leanZ: 0.04, yaw: 2.5, bare: true },
    { x: -14.2, z: 82.8, h: 7.2, r: 0.27, leanX: 0.08, leanZ: -0.04, yaw: 1.6, bare: false },
    { x: 12.8, z: 125, h: 7.1, r: 0.27, leanX: -0.08, leanZ: 0.04, yaw: 3.2, bare: false },
    { x: -10.5, z: 51, h: 7.4, r: 0.28, leanX: 0.08, leanZ: 0.04, yaw: 1.1, bare: true },
    { x: 10.5, z: 51, h: 7.2, r: 0.28, leanX: -0.08, leanZ: -0.04, yaw: 3.7, bare: true },
    // Flanking 2F Campus Plaza & Roundabout (including Page 4 Plaza Stands grove)
    { x: -16.5, z: 15.5, h: 7.6, r: 0.3, leanX: 0.06, leanZ: 0.04, yaw: 1.2, bare: false },
    { x: 14.5, z: 16.5, h: 7.5, r: 0.29, leanX: -0.07, leanZ: 0.03, yaw: 2.8, bare: false },
    { x: -34, z: -2, h: 8.2, r: 0.34, leanX: -0.06, leanZ: 0.04, yaw: 2.7, bare: false },
    { x: -24, z: 3, h: 7.4, r: 0.29, leanX: 0.08, leanZ: -0.04, yaw: 0.6, bare: true },
    { x: 25, z: -3, h: 8.1, r: 0.32, leanX: -0.07, leanZ: 0.05, yaw: 3.9, bare: false },
    { x: 32, z: 5, h: 7.6, r: 0.3, leanX: 0.06, leanZ: -0.05, yaw: 1.9, bare: true },
    { x: 40, z: -2, h: 8.4, r: 0.33, leanX: -0.08, leanZ: 0.04, yaw: 5.1, bare: false },
    // Dense West Horror Woods (clear of River Z=186..202 & Park)
    { x: -31, z: 48, h: 8.4, r: 0.34, leanX: 0.08, leanZ: 0.04, yaw: 0.5, bare: true },
    { x: -38, z: 68, h: 8.8, r: 0.36, leanX: -0.07, leanZ: -0.05, yaw: 2.4, bare: false },
    { x: -31, z: 90, h: 7.9, r: 0.32, leanX: 0.09, leanZ: 0.05, yaw: 4.1, bare: true },
    { x: -40, z: 112, h: 8.6, r: 0.35, leanX: -0.06, leanZ: 0.06, yaw: 1.3, bare: false },
    { x: -32, z: 134, h: 8.2, r: 0.33, leanX: 0.07, leanZ: -0.04, yaw: 3.8, bare: true },
    { x: -38, z: 156, h: 8.5, r: 0.34, leanX: -0.08, leanZ: 0.05, yaw: 5.4, bare: false },
    { x: -31, z: 176, h: 7.8, r: 0.31, leanX: 0.06, leanZ: 0.03, yaw: 2.9, bare: true },
    { x: -52, z: 58, h: 9, r: 0.36, leanX: -0.05, leanZ: 0.05, yaw: 1, bare: false },
    { x: -54, z: 98, h: 8.7, r: 0.35, leanX: 0.07, leanZ: -0.04, yaw: 4.4, bare: true },
    { x: -50, z: 142, h: 9.1, r: 0.37, leanX: -0.06, leanZ: 0.04, yaw: 0.2, bare: false },
    // Dense East Horror Woods (surrounding 3F House at (52, 91) & East Woods Trail at Z=91)
    { x: 30, z: 50, h: 8.3, r: 0.33, leanX: -0.08, leanZ: 0.04, yaw: 1.7, bare: true },
    { x: 36, z: 72, h: 8.7, r: 0.35, leanX: 0.07, leanZ: -0.05, yaw: 3.2, bare: false },
    { x: 64, z: 80, h: 8.9, r: 0.36, leanX: -0.06, leanZ: 0.05, yaw: 5, bare: true },
    { x: 64, z: 105, h: 8.8, r: 0.35, leanX: 0.08, leanZ: 0.04, yaw: 2.1, bare: false },
    { x: 30, z: 140, h: 8.2, r: 0.32, leanX: -0.07, leanZ: -0.04, yaw: 4.6, bare: true },
    { x: 38, z: 162, h: 8.5, r: 0.34, leanX: 0.06, leanZ: 0.05, yaw: 0.8, bare: false },
    { x: 32, z: 178, h: 7.9, r: 0.31, leanX: -0.08, leanZ: 0.03, yaw: 3.5, bare: true },
    { x: 54, z: 60, h: 9.1, r: 0.36, leanX: 0.05, leanZ: -0.05, yaw: 1.4, bare: false },
    { x: 54, z: 164, h: 9, r: 0.36, leanX: -0.06, leanZ: 0.04, yaw: 5.7, bare: true },
    // Inner Quad & Outer Loop Horror Oaks (placed strictly inside gaps)
    { x: -25, z: -60, h: 7.6, r: 0.29, leanX: 0.08, leanZ: 0.03, yaw: 1.8, bare: true },
    { x: 25, z: -60, h: 7.6, r: 0.29, leanX: -0.08, leanZ: -0.03, yaw: 3.1, bare: true },
    { x: -78, z: -44, h: 8.4, r: 0.33, leanX: 0.08, leanZ: 0.03, yaw: 0.7, bare: true },
    { x: 82, z: -72, h: 8.5, r: 0.34, leanX: -0.07, leanZ: 0.04, yaw: 2.8, bare: true },
    { x: 84, z: -18, h: 8.4, r: 0.33, leanX: 0.06, leanZ: -0.05, yaw: 4.3, bare: false },
    { x: -28, z: -126, h: 8.1, r: 0.32, leanX: -0.05, leanZ: 0.05, yaw: 1.3, bare: true },
    { x: 28.5, z: -126, h: 8.2, r: 0.32, leanX: 0.06, leanZ: -0.04, yaw: 3.7, bare: false },
    // Extra Page 1-4 Perimeter & Woods Oaks (clear of River Z=186..202)
    { x: -28, z: 180, h: 8.2, r: 0.33, leanX: 0.07, leanZ: 0.04, yaw: 1.2, bare: true },
    { x: 28, z: 180, h: 8.4, r: 0.33, leanX: -0.07, leanZ: 0.04, yaw: 3.8, bare: false },
    { x: -28, z: 207, h: 8.8, r: 0.35, leanX: 0.06, leanZ: -0.04, yaw: 0.6, bare: false },
    { x: 28, z: 207, h: 8.6, r: 0.34, leanX: -0.06, leanZ: 0.05, yaw: 2.9, bare: true },
    { x: -64, z: 176, h: 9, r: 0.36, leanX: 0.05, leanZ: 0.04, yaw: 4.1, bare: false },
    { x: -68, z: 126, h: 9.2, r: 0.37, leanX: -0.07, leanZ: 0.03, yaw: 1.9, bare: true },
    { x: -68, z: 76, h: 8.9, r: 0.35, leanX: 0.06, leanZ: -0.04, yaw: 5, bare: false },
    { x: -66, z: 30, h: 8.7, r: 0.34, leanX: -0.05, leanZ: 0.05, yaw: 2.4, bare: true },
    { x: 66, z: 178, h: 9.1, r: 0.36, leanX: -0.06, leanZ: 0.04, yaw: 0.9, bare: false },
    { x: 68, z: 146, h: 9, r: 0.36, leanX: 0.07, leanZ: -0.03, yaw: 3.3, bare: true },
    { x: 68, z: 126, h: 8.8, r: 0.35, leanX: -0.06, leanZ: 0.05, yaw: 5.2, bare: false },
    { x: 66, z: 32, h: 8.9, r: 0.35, leanX: 0.05, leanZ: -0.04, yaw: 1.7, bare: true },
    { x: -42, z: -6, h: 7.7, r: 0.3, leanX: 0.06, leanZ: 0.04, yaw: 0.8, bare: true },
    { x: 42, z: -6, h: 7.9, r: 0.31, leanX: -0.07, leanZ: 0.03, yaw: 3.1, bare: false },
    { x: -34, z: 10, h: 7.6, r: 0.29, leanX: 0.08, leanZ: -0.04, yaw: 4.6, bare: true },
    { x: 34, z: 10, h: 7.8, r: 0.3, leanX: -0.08, leanZ: 0.04, yaw: 1.4, bare: false },
    { x: -24, z: -48, h: 7.8, r: 0.3, leanX: 0.07, leanZ: 0.04, yaw: 2.7, bare: false },
    { x: 24, z: -48, h: 7.9, r: 0.3, leanX: -0.06, leanZ: -0.04, yaw: 5.5, bare: true },
    { x: -25, z: -84, h: 8, r: 0.31, leanX: -0.06, leanZ: 0.05, yaw: 1.1, bare: true },
    { x: 25, z: -84, h: 8.1, r: 0.31, leanX: 0.07, leanZ: -0.03, yaw: 3.9, bare: false },
    { x: -86, z: -46, h: 8.8, r: 0.35, leanX: 0.06, leanZ: -0.04, yaw: 2, bare: true },
    { x: 88, z: -44, h: 8.9, r: 0.35, leanX: -0.06, leanZ: 0.04, yaw: 4.7, bare: false },
    { x: -56, z: -136, h: 9.1, r: 0.36, leanX: 0.05, leanZ: 0.04, yaw: 0.4, bare: true },
    { x: 56, z: -136, h: 9, r: 0.36, leanX: -0.06, leanZ: 0.03, yaw: 3.5, bare: false },
    { x: 0, z: -142, h: 9.3, r: 0.37, leanX: 0.04, leanZ: -0.05, yaw: 2.2, bare: true }
  ];
  const pineSpecs = [
    // Page 1 South Woods & Park Perimeter
    { x: -64, z: 312, h: 11.4, r: 0.3, leanX: 0.03, leanZ: 0.02, yaw: 0.8 },
    { x: -62, z: 278, h: 11.8, r: 0.31, leanX: -0.03, leanZ: 0.02, yaw: 2.1 },
    { x: -56, z: 244, h: 11.2, r: 0.29, leanX: 0.03, leanZ: -0.02, yaw: 3.4 },
    { x: -58, z: 214, h: 11.6, r: 0.3, leanX: -0.03, leanZ: 0.02, yaw: 4.9 },
    { x: 26, z: 302, h: 11.2, r: 0.29, leanX: -0.03, leanZ: 0.02, yaw: 1.3 },
    { x: 28, z: 266, h: 11.5, r: 0.3, leanX: 0.03, leanZ: -0.02, yaw: 2.9 },
    { x: 28, z: 226, h: 11.3, r: 0.29, leanX: -0.03, leanZ: 0.02, yaw: 4.4 },
    // Page 2-3 Woods
    { x: -42, z: 46, h: 10.6, r: 0.28, leanX: 0.03, leanZ: 0.02, yaw: 0.5 },
    { x: -46, z: 78, h: 11.4, r: 0.3, leanX: -0.04, leanZ: 0.02, yaw: 1.9 },
    { x: -44, z: 120, h: 11, r: 0.29, leanX: 0.03, leanZ: -0.03, yaw: 3.1 },
    { x: -46, z: 164, h: 10.8, r: 0.28, leanX: -0.03, leanZ: 0.03, yaw: 4.6 },
    { x: 42, z: 48, h: 10.8, r: 0.29, leanX: -0.03, leanZ: 0.02, yaw: 1.1 },
    { x: 44, z: 118, h: 11.6, r: 0.3, leanX: 0.04, leanZ: -0.02, yaw: 2.8 },
    { x: 48, z: 162, h: 11.2, r: 0.29, leanX: -0.04, leanZ: 0.02, yaw: 5.2 },
    // Page 4 Upper Perimeter
    { x: -64, z: -128, h: 11.8, r: 0.31, leanX: 0.03, leanZ: 0.03, yaw: 0.4 },
    { x: -48, z: -131, h: 11.4, r: 0.3, leanX: -0.03, leanZ: 0.02, yaw: 2 },
    { x: -32, z: -134, h: 12, r: 0.32, leanX: 0.02, leanZ: -0.03, yaw: 3.6 },
    { x: 26, z: -134, h: 11.8, r: 0.31, leanX: -0.03, leanZ: 0.02, yaw: 1.5 },
    { x: 48, z: -131, h: 11.5, r: 0.3, leanX: 0.03, leanZ: 0.03, yaw: 4.2 },
    { x: 64, z: -128, h: 11.9, r: 0.32, leanX: -0.04, leanZ: -0.02, yaw: 5.5 },
    { x: -80, z: -90, h: 11.2, r: 0.29, leanX: 0.04, leanZ: 0.02, yaw: 0.9 },
    { x: -80, z: 2, h: 10.9, r: 0.28, leanX: -0.03, leanZ: -0.03, yaw: 2.6 },
    { x: 80, z: -96, h: 11.4, r: 0.3, leanX: -0.04, leanZ: 0.02, yaw: 3.9 },
    { x: 82, z: 4, h: 10.8, r: 0.28, leanX: 0.03, leanZ: -0.02, yaw: 5 },
    { x: -48, z: -10, h: 9.8, r: 0.26, leanX: 0.02, leanZ: 0.02, yaw: 1.7 },
    { x: 48, z: -10, h: 9.8, r: 0.26, leanX: -0.02, leanZ: 0.02, yaw: 4.1 },
    // Extra Perimeter & Open-Lawn Pines
    { x: -22, z: 178, h: 11.4, r: 0.3, leanX: 0.03, leanZ: 0.02, yaw: 0.7 },
    { x: 22, z: 178, h: 11.6, r: 0.31, leanX: -0.03, leanZ: 0.02, yaw: 2.4 },
    { x: -38, z: 174, h: 11.9, r: 0.31, leanX: 0.02, leanZ: -0.02, yaw: 4.1 },
    { x: 38, z: 174, h: 11.8, r: 0.31, leanX: -0.02, leanZ: 0.03, yaw: 5.3 },
    { x: -62, z: 20, h: 11.2, r: 0.29, leanX: 0.03, leanZ: 0.02, yaw: 1.4 },
    { x: 62, z: 20, h: 11.3, r: 0.3, leanX: -0.03, leanZ: -0.02, yaw: 3.8 },
    { x: -72, z: 54, h: 12.1, r: 0.32, leanX: -0.03, leanZ: 0.02, yaw: 0.9 },
    { x: -72, z: 106, h: 12, r: 0.32, leanX: 0.04, leanZ: -0.02, yaw: 2.7 },
    { x: -72, z: 156, h: 11.8, r: 0.31, leanX: -0.02, leanZ: 0.03, yaw: 4.9 },
    { x: 72, z: 54, h: 12.2, r: 0.32, leanX: 0.03, leanZ: 0.02, yaw: 1.6 },
    { x: 72, z: 112, h: 12, r: 0.31, leanX: -0.03, leanZ: -0.02, yaw: 3.4 },
    { x: 72, z: 162, h: 11.9, r: 0.31, leanX: 0.03, leanZ: 0.02, yaw: 5.1 },
    { x: -88, z: -18, h: 11.7, r: 0.31, leanX: -0.03, leanZ: 0.02, yaw: 2.2 },
    { x: -88, z: -72, h: 12.1, r: 0.32, leanX: 0.03, leanZ: -0.02, yaw: 4.5 },
    { x: 90, z: -16, h: 11.8, r: 0.31, leanX: -0.03, leanZ: -0.02, yaw: 0.8 },
    { x: 90, z: -74, h: 12, r: 0.32, leanX: 0.03, leanZ: 0.02, yaw: 3 },
    { x: -38, z: -140, h: 12.4, r: 0.33, leanX: 0.02, leanZ: 0.02, yaw: 1.1 },
    { x: 38, z: -140, h: 12.3, r: 0.33, leanX: -0.02, leanZ: -0.02, yaw: 4.3 },
    { x: -12, z: -141, h: 12.2, r: 0.32, leanX: 0.02, leanZ: -0.02, yaw: 2.5 },
    { x: 14, z: -141, h: 12.1, r: 0.32, leanX: -0.02, leanZ: 0.02, yaw: 5.6 },
    { x: -38, z: -4, h: 10.2, r: 0.27, leanX: 0.02, leanZ: 0.02, yaw: 1.8 },
    { x: 38, z: -4, h: 10.4, r: 0.27, leanX: -0.02, leanZ: 0.02, yaw: 3.7 },
    { x: -24, z: -72, h: 10.5, r: 0.28, leanX: 0.03, leanZ: -0.02, yaw: 0.3 },
    { x: 24, z: -72, h: 10.6, r: 0.28, leanX: -0.03, leanZ: 0.02, yaw: 4.8 }
  ];
  const trunkGeo = trackGeo(new THREE3.CylinderGeometry(0.36, 1, 1, 7));
  const rootGeo = trackGeo(new THREE3.CylinderGeometry(0.24, 1, 1, 5));
  const branchGeo = trackGeo(new THREE3.CylinderGeometry(0.18, 0.68, 1, 5));
  const leafSprayGeo = trackGeo(createCrossedLeafSprayGeometry());
  const mossGeo = trackGeo(new THREE3.PlaneGeometry(0.28, 1.55));
  const pineTierGeo = trackGeo(new THREE3.ConeGeometry(1, 1, 7, 1, false));
  const barkPalette = [2760987, 1972502, 3352352, 1578259];
  const deadLeafPalette = [1515795, 2237974, 3285010, 1186067, 3942166];
  const pinePalette = [726030, 1055249, 1252627, 593931];
  const oakCount = oakSpecs.length;
  const oakTrunkIM = new THREE3.InstancedMesh(trunkGeo, barkMat, oakCount);
  const oakRootIM = new THREE3.InstancedMesh(rootGeo, barkMat, oakCount * 3);
  const oakBranchIM = new THREE3.InstancedMesh(branchGeo, barkMat, oakCount * 4);
  const oakTwigIM = new THREE3.InstancedMesh(branchGeo, barkMat, oakCount * 8);
  const oakSprayIM = new THREE3.InstancedMesh(leafSprayGeo, leafSprayMat, oakCount * 8);
  const oakMossIM = new THREE3.InstancedMesh(mossGeo, mossTendrilMat, oakCount * 4);
  oakTrunkIM.castShadow = !isSoftwareGl;
  oakTrunkIM.receiveShadow = !isSoftwareGl;
  oakBranchIM.castShadow = !isSoftwareGl;
  oakSprayIM.castShadow = !isSoftwareGl;
  let rIdx = 0;
  let bIdx = 0;
  let twIdx = 0;
  let spIdx = 0;
  let msIdx = 0;
  const treePerches = [];
  for (let i = 0; i < oakSpecs.length; i++) {
    const t = oakSpecs[i];
    _dummy.position.set(t.x, t.h * 0.44 - 0.04, t.z);
    _dummy.rotation.set(t.leanZ, t.yaw, t.leanX);
    _dummy.scale.set(t.r, t.h * 0.9, t.r);
    _dummy.updateMatrix();
    oakTrunkIM.setMatrixAt(i, _dummy.matrix);
    _color.setHex(barkPalette[i % barkPalette.length]);
    oakTrunkIM.setColorAt(i, _color);
    for (let k = 0; k < 3; k++) {
      const rAng = t.yaw + k * Math.PI * 2 / 3 + rng() * 0.5;
      _dummy.position.set(
        t.x + Math.cos(rAng) * t.r * 0.9,
        0.36,
        t.z + Math.sin(rAng) * t.r * 0.9
      );
      _dummy.rotation.set(Math.sin(rAng) * 0.58, rAng, -Math.cos(rAng) * 0.58);
      _dummy.scale.set(t.r * 0.65, 1.05, t.r * 0.65);
      _dummy.updateMatrix();
      oakRootIM.setMatrixAt(rIdx, _dummy.matrix);
      oakRootIM.setColorAt(rIdx, _color);
      rIdx++;
    }
    for (let b = 0; b < 4; b++) {
      const bAng = t.yaw + b * Math.PI * 2 / 4 + (rng() - 0.5) * 0.45;
      const bFrac = 0.52 + b / 4 * 0.34;
      const bLen = t.h * (0.36 + rng() * 0.14);
      const bY = t.h * bFrac;
      const tilt = 0.68 + rng() * 0.36;
      const dirX = Math.cos(bAng);
      const dirZ = Math.sin(bAng);
      _dummy.position.set(t.x + dirX * (bLen * 0.42), bY + bLen * 0.22, t.z + dirZ * (bLen * 0.42));
      _dummy.rotation.set(0, -bAng, 0);
      _dummy.rotateZ(-tilt);
      _dummy.scale.set(t.r * 0.42, bLen, t.r * 0.42);
      _dummy.updateMatrix();
      oakBranchIM.setMatrixAt(bIdx, _dummy.matrix);
      oakBranchIM.setColorAt(bIdx, _color);
      bIdx++;
      _dummy.position.set(t.x + dirX * (bLen * 0.72), bY + bLen * 0.16, t.z + dirZ * (bLen * 0.72));
      _dummy.rotation.set(0, bAng, (rng() - 0.5) * 0.12);
      _dummy.scale.set(1, 0.8 + rng() * 0.75, 1);
      _dummy.updateMatrix();
      oakMossIM.setMatrixAt(msIdx++, _dummy.matrix);
      if (t.bare && b === 0 && treePerches.length < 18) {
        treePerches.push(
          new THREE3.Vector3(t.x + dirX * (bLen * 0.75), bY + bLen * 0.44, t.z + dirZ * (bLen * 0.75))
        );
      }
      for (let tw = 0; tw < 2; tw++) {
        const twAng = bAng + (tw === 0 ? 0.58 : -0.6) + (rng() - 0.5) * 0.25;
        const twLen = bLen * (0.58 + rng() * 0.22);
        const startDist = bLen * (0.58 + tw * 0.2);
        const sx = t.x + dirX * startDist;
        const sz = t.z + dirZ * startDist;
        const sy = bY + bLen * 0.42;
        _dummy.position.set(
          sx + Math.cos(twAng) * twLen * 0.4,
          sy + twLen * 0.26,
          sz + Math.sin(twAng) * twLen * 0.4
        );
        _dummy.rotation.set(0, -twAng, 0);
        _dummy.rotateZ(-(0.45 + rng() * 0.48));
        _dummy.scale.set(t.r * 0.2, twLen, t.r * 0.2);
        _dummy.updateMatrix();
        oakTwigIM.setMatrixAt(twIdx, _dummy.matrix);
        oakTwigIM.setColorAt(twIdx, _color);
        twIdx++;
        const sc = t.bare ? tw === 0 && b % 2 === 0 ? 0.45 : 1e-3 : 1.05 + rng() * 0.65;
        _dummy.position.set(
          sx + Math.cos(twAng) * twLen * 0.8,
          sy + twLen * 0.44,
          sz + Math.sin(twAng) * twLen * 0.8
        );
        _dummy.rotation.set((rng() - 0.5) * 0.5, rng() * Math.PI * 2, (rng() - 0.5) * 0.5);
        _dummy.scale.set(sc * 1.15, sc, sc * 1.15);
        _dummy.updateMatrix();
        oakSprayIM.setMatrixAt(spIdx, _dummy.matrix);
        _color.setHex(deadLeafPalette[(spIdx + i) % deadLeafPalette.length]);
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
  oakMossIM.computeBoundingSphere();
  exportGroup.add(oakTrunkIM, oakRootIM, oakBranchIM, oakTwigIM, oakSprayIM, oakMossIM);
  const pineTrunkIM = new THREE3.InstancedMesh(trunkGeo, barkMat, pineSpecs.length);
  const pineTierIM = new THREE3.InstancedMesh(pineTierGeo, pineCanopyMat, pineSpecs.length * 4);
  pineTrunkIM.castShadow = !isSoftwareGl;
  pineTierIM.castShadow = !isSoftwareGl;
  let ptIdx = 0;
  for (let i = 0; i < pineSpecs.length; i++) {
    const p = pineSpecs[i];
    _dummy.position.set(p.x, p.h * 0.45, p.z);
    _dummy.rotation.set(p.leanZ, p.yaw, p.leanX);
    _dummy.scale.set(p.r, p.h * 0.9, p.r);
    _dummy.updateMatrix();
    pineTrunkIM.setMatrixAt(i, _dummy.matrix);
    _color.setHex(barkPalette[(i + 1) % barkPalette.length]);
    pineTrunkIM.setColorAt(i, _color);
    for (let tier = 0; tier < 4; tier++) {
      const frac = tier / 3;
      const tierY = p.h * (0.34 + frac * 0.52);
      const tierRad = (2.1 - frac * 1.15) * (0.9 + rng() * 0.22);
      const tierH = p.h * (0.32 - frac * 0.08);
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
  exportGroup.add(pineTrunkIM, pineTierIM);
  const crowSpots = [
    new THREE3.Vector3(-3.6, 6.42, r.gateZ),
    new THREE3.Vector3(3.9, 6.42, r.gateZ),
    new THREE3.Vector3(0.4, 6.42, r.gateZ),
    ...poleInsulatorAnchors.filter((_, idx) => idx % 3 === 0).map((a) => new THREE3.Vector3(a[1].x, a[1].y + 0.14, a[1].z)),
    ...treePerches
  ];
  const crowGeo = trackGeo(new THREE3.ConeGeometry(0.14, 0.42, 5));
  crowGeo.rotateX(Math.PI * 0.36);
  const crowIM = new THREE3.InstancedMesh(crowGeo, crowMat, crowSpots.length);
  for (let i = 0; i < crowSpots.length; i++) {
    const cp = crowSpots[i];
    _dummy.position.copy(cp);
    _dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    _dummy.scale.setScalar(1 + rng() * 0.25);
    _dummy.updateMatrix();
    crowIM.setMatrixAt(i, _dummy.matrix);
  }
  crowIM.computeBoundingSphere();
  exportGroup.add(crowIM);
  const addWarningPost = (x, z, yaw, danger = false) => {
    const wg = new THREE3.Group();
    wg.position.set(x, 0, z);
    wg.rotation.set((rng() - 0.5) * 0.08, yaw, (rng() - 0.5) * 0.1);
    exportGroup.add(wg);
    const post = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(0.1, 1.9, 0.1)), creosotePoleMat));
    post.position.y = 0.95;
    wg.add(post);
    const board = setShadow(
      new THREE3.Mesh(
        trackGeo(new THREE3.BoxGeometry(1.45, 0.72, 0.06)),
        danger ? dangerSignMat : warnSignMat
      )
    );
    board.position.set(0, 1.68, 0.06);
    wg.add(board);
  };
  addWarningPost(-7.2, 315.5, 0.35, false);
  addWarningPost(7.2, 315.5, -0.35, true);
  addWarningPost(-7, 218, Math.PI * 0.45, true);
  addWarningPost(39.5, 86.2, -0.42, true);
  addWarningPost(-21, -40, 0.4, false);
  addWarningPost(51.8, -58, -Math.PI * 0.5, true);
  const addHazardBarricade = (x, z, yaw) => {
    const bg = new THREE3.Group();
    bg.position.set(x, 0, z);
    bg.rotation.y = yaw;
    exportGroup.add(bg);
    for (const lx of [-0.75, 0.75]) {
      const leg = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(0.08, 0.95, 0.08)), rustedIronMat));
      leg.position.set(lx, 0.45, 0);
      leg.rotation.x = 0.18;
      bg.add(leg);
    }
    const rail = setShadow(new THREE3.Mesh(trackGeo(new THREE3.BoxGeometry(1.85, 0.24, 0.06)), dangerSignMat));
    rail.position.set(0, 0.78, 0.05);
    bg.add(rail);
    const beacon = new THREE3.Mesh(trackGeo(new THREE3.SphereGeometry(0.08, 6, 6)), redBeaconMat);
    beacon.position.set(0.75, 0.96, 0.05);
    bg.add(beacon);
  };
  addHazardBarricade(9.2, 95.8, 0.28);
  addHazardBarricade(9.2, 86.2, -0.22);
  addHazardBarricade(-9.2, 220, Math.PI * 0.45);
  addHazardBarricade(51.8, -72, -0.35);
  addHazardBarricade(-51.8, -72, 0.3);
  const barrelGeo = trackGeo(new THREE3.CylinderGeometry(0.32, 0.34, 0.95, 10));
  const barrelSpots = [
    [-7.1, 314.2],
    [-7.5, 314.9],
    [7.2, 260.5],
    [-7.1, 140.4],
    [7.1, 134.5],
    [27.5, 96.4],
    [-21.2, -39.5],
    [49, -14],
    [51.2, -40.5]
  ];
  const barrelIM = new THREE3.InstancedMesh(barrelGeo, rustedIronMat, barrelSpots.length);
  barrelIM.castShadow = !isSoftwareGl;
  for (let i = 0; i < barrelSpots.length; i++) {
    const [bx, bz] = barrelSpots[i];
    _dummy.position.set(bx, 0.47, bz);
    _dummy.rotation.set((rng() - 0.5) * 0.12, rng() * Math.PI, (rng() - 0.5) * 0.14);
    _dummy.scale.setScalar(0.92 + rng() * 0.22);
    _dummy.updateMatrix();
    barrelIM.setMatrixAt(i, _dummy.matrix);
  }
  barrelIM.computeBoundingSphere();
  exportGroup.add(barrelIM);
  const stoneGeo = trackGeo(new THREE3.BoxGeometry(0.55, 1.15, 0.22));
  const stoneSpots = [
    [30.5, 97.6, 0.14],
    [33.8, 97.9, -0.18],
    [37.2, 97.4, 0.08],
    [31.8, 100.4, -0.11],
    [35.6, 100.6, 0.16],
    [-28, 12, -0.12],
    [30.5, -102, 0.1],
    [31, -105.5, -0.15],
    [33.5, -103, 0.09]
  ];
  const stoneIM = new THREE3.InstancedMesh(stoneGeo, tombStoneMat, stoneSpots.length);
  stoneIM.castShadow = !isSoftwareGl;
  for (let i = 0; i < stoneSpots.length; i++) {
    const [sx, sz, tilt] = stoneSpots[i];
    _dummy.position.set(sx, 0.52, sz);
    _dummy.rotation.set((rng() - 0.5) * 0.12, rng() * 0.5, tilt);
    _dummy.scale.setScalar(0.9 + rng() * 0.35);
    _dummy.updateMatrix();
    stoneIM.setMatrixAt(i, _dummy.matrix);
  }
  stoneIM.computeBoundingSphere();
  exportGroup.add(stoneIM);
  const gravePostGeo = trackGeo(new THREE3.BoxGeometry(0.08, 1.05, 0.08));
  const graveArmGeo = trackGeo(new THREE3.BoxGeometry(0.52, 0.07, 0.07));
  for (const [gx, gz, tilt] of [
    [32.2, 98.4, -0.1],
    [38.6, 98.2, 0.12],
    [32.2, -102.2, 0.08],
    [3.8, 312.4, -0.09],
    [-3.7, 240, 0.07]
  ]) {
    const cg = new THREE3.Group();
    cg.position.set(gx, 0, gz);
    cg.rotation.set(0.06, rng() * 0.6, tilt);
    exportGroup.add(cg);
    const vp = setShadow(new THREE3.Mesh(gravePostGeo, rustedIronMat));
    vp.position.y = 0.52;
    cg.add(vp);
    const ha = setShadow(new THREE3.Mesh(graveArmGeo, rustedIronMat));
    ha.position.y = 0.78;
    cg.add(ha);
  }
  const isClearGroundForProp = (wx, wz, pad = 1.6) => {
    if (Math.abs(wz - r.gateZ) <= 2.6 && Math.abs(wx) <= 26) return false;
    if (wz >= 186 - pad && wz <= 202 + pad) return false;
    if (Math.hypot(wx - r.parkCenterX, wz - r.parkCenterZ) <= 13 + pad) return false;
    if (wx >= 8 - pad && wx <= 15 + pad && wz >= 312 - pad && wz <= 321 + pad) return false;
    if (wx >= -29.5 - pad && wx <= -6 + pad && wz >= 215 - pad && wz <= 321 + pad) return false;
    if (wx >= -20.5 - pad && wx <= -8.5 + pad && wz >= 203 - pad && wz <= 215.5 + pad) return false;
    if (isOnCampusRoadSurface(wx, wz) || isOnCampusRoadSurface(wx + pad, wz) || isOnCampusRoadSurface(wx - pad, wz) || isOnCampusRoadSurface(wx, wz + pad) || isOnCampusRoadSurface(wx, wz - pad)) {
      return false;
    }
    if (Math.abs(wx) <= 7 && wz >= 34 && wz <= 336) return false;
    if (wx >= 4 && wx <= 48 && wz >= 81 - pad && wz <= 95 + pad) return false;
    if (Math.abs(wx - CAMPUS_LOT_TRANSFORMS.house.x) <= 7.8 + pad && Math.abs(wz - CAMPUS_LOT_TRANSFORMS.house.z) <= 9.2 + pad) {
      return false;
    }
    if (Math.abs(wx) <= 22 && wz >= -15 && wz <= 21) return false;
    if (wx >= CAMPUS_LOT_TRANSFORMS.coe.x - 13.5 - pad && wx <= CAMPUS_LOT_TRANSFORMS.coe.x + 13.5 + pad && wz >= -133 && wz <= -118) return false;
    if (Math.abs(wx - CAMPUS_LOT_TRANSFORMS.osas.x) <= 5.5 + pad && Math.abs(wz - CAMPUS_LOT_TRANSFORMS.osas.z) <= 11.8 + pad) return false;
    if (Math.abs(wx) <= 18.5 + pad && wz >= -86 - pad && wz <= -63 + pad) return false;
    if (wx >= 34 - pad && wx <= 50 + pad && wz >= -37 - pad && wz <= -22 + pad) return false;
    for (const lot of EXTRA_CAMPUS_LOTS) {
      const dx = wx - lot.x;
      const dz = wz - lot.z;
      const c = Math.cos(-lot.rotY);
      const s = Math.sin(-lot.rotY);
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      if (Math.abs(lx) <= lot.width * 0.5 + pad + 0.8 && Math.abs(lz) <= lot.depth * 0.5 + pad + 2.4) {
        return false;
      }
    }
    return true;
  };
  const bladeCount = 6;
  const gPos = [];
  for (let b = 0; b < bladeCount; b++) {
    const ang = b / bladeCount * Math.PI * 2 + b % 2 * 0.24;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const rx = -sa;
    const rz = ca;
    const baseOff = 0.045 + b % 2 * 0.025;
    const halfW = 0.036;
    const h = 0.44 + b % 3 * 0.11;
    const lean = 0.14 + b % 2 * 0.08;
    const bx = ca * baseOff;
    const bz = sa * baseOff;
    gPos.push(
      bx - rx * halfW,
      0,
      bz - rz * halfW,
      bx + rx * halfW,
      0,
      bz + rz * halfW,
      ca * (baseOff + lean),
      h,
      sa * (baseOff + lean)
    );
  }
  const wildGrassGeo = trackGeo(new THREE3.BufferGeometry());
  wildGrassGeo.setAttribute("position", new THREE3.Float32BufferAttribute(gPos, 3));
  wildGrassGeo.computeVertexNormals();
  const grassSpots = [];
  for (let attempt = 0; attempt < 5600 && grassSpots.length < 1600; attempt++) {
    const gx = (rng() - 0.5) * 196;
    const gz = -146 + rng() * 490;
    if (isClearGroundForProp(gx, gz, 1.35)) {
      grassSpots.push([gx, gz]);
    }
  }
  const wildGrassIM = new THREE3.InstancedMesh(wildGrassGeo, wildGrassMat, grassSpots.length);
  const grassShades = [1779221, 2239769, 2894615, 1383954, 3287574];
  for (let i = 0; i < grassSpots.length; i++) {
    const [gx, gz] = grassSpots[i];
    const sc = 0.75 + rng() * 1.15;
    _dummy.position.set(gx, -0.02, gz);
    _dummy.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
    _dummy.scale.set(sc * 1.25, sc, sc * 1.25);
    _dummy.updateMatrix();
    wildGrassIM.setMatrixAt(i, _dummy.matrix);
    _color.setHex(grassShades[i % grassShades.length]);
    wildGrassIM.setColorAt(i, _color);
  }
  wildGrassIM.computeBoundingSphere();
  exportGroup.add(wildGrassIM);
  const bushGeo = trackGeo(new THREE3.DodecahedronGeometry(0.65, 1));
  const bushSpots = [];
  for (let attempt = 0; attempt < 1100 && bushSpots.length < 110; attempt++) {
    const bx = (rng() - 0.5) * 188;
    const bz = -142 + rng() * 480;
    if (isClearGroundForProp(bx, bz, 1.85)) {
      bushSpots.push([bx, bz]);
    }
  }
  const bushIM = new THREE3.InstancedMesh(bushGeo, bushMat, bushSpots.length);
  bushIM.castShadow = !isSoftwareGl;
  bushIM.receiveShadow = !isSoftwareGl;
  const bushShades = [1318418, 1713173, 2105619, 923150];
  for (let i = 0; i < bushSpots.length; i++) {
    const [bx, bz] = bushSpots[i];
    const sc = 0.85 + rng() * 1.1;
    _dummy.position.set(bx, 0.38 * sc, bz);
    _dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
    _dummy.scale.set(sc * 1.3, sc * 0.85, sc * 1.25);
    _dummy.updateMatrix();
    bushIM.setMatrixAt(i, _dummy.matrix);
    _color.setHex(bushShades[i % bushShades.length]);
    bushIM.setColorAt(i, _color);
  }
  bushIM.computeBoundingSphere();
  exportGroup.add(bushIM);
  const rockGeo = trackGeo(new THREE3.DodecahedronGeometry(0.45, 0));
  const rockSpots = [];
  for (let attempt = 0; attempt < 600 && rockSpots.length < 48; attempt++) {
    const rx = (rng() - 0.5) * 184;
    const rz = -140 + rng() * 474;
    if (isClearGroundForProp(rx, rz, 1.75)) {
      rockSpots.push([rx, rz]);
    }
  }
  const rockIM = new THREE3.InstancedMesh(rockGeo, rockMat, rockSpots.length);
  const rockShades = [3619638, 2764585, 4342587, 2435619];
  for (let i = 0; i < rockSpots.length; i++) {
    const [rx, rz] = rockSpots[i];
    const sc = 0.75 + rng() * 1.15;
    _dummy.position.set(rx, 0.2 * sc, rz);
    _dummy.rotation.set(rng() * 1.5, rng() * Math.PI, rng() * 1.5);
    _dummy.scale.set(sc * 1.3, sc * 0.75, sc * 1.15);
    _dummy.updateMatrix();
    rockIM.setMatrixAt(i, _dummy.matrix);
    _color.setHex(rockShades[i % rockShades.length]);
    rockIM.setColorAt(i, _color);
  }
  rockIM.computeBoundingSphere();
  exportGroup.add(rockIM);
  const logGeo = trackGeo(new THREE3.CylinderGeometry(0.18, 0.23, 2.8, 7));
  logGeo.rotateZ(Math.PI * 0.5);
  const logSpots = [];
  for (let attempt = 0; attempt < 500 && logSpots.length < 22; attempt++) {
    const lx = (rng() - 0.5) * 176;
    const lz = -138 + rng() * 466;
    if (Math.abs(lx) > 18 && isClearGroundForProp(lx, lz, 2.4)) {
      logSpots.push([lx, lz]);
    }
  }
  const logIM = new THREE3.InstancedMesh(logGeo, barkMat, logSpots.length);
  for (let i = 0; i < logSpots.length; i++) {
    const [lx, lz] = logSpots[i];
    _dummy.position.set(lx, 0.16, lz);
    _dummy.rotation.set(0.04, rng() * Math.PI, (rng() - 0.5) * 0.08);
    _dummy.scale.set(0.9 + rng() * 0.4, 0.85 + rng() * 0.35, 0.9 + rng() * 0.4);
    _dummy.updateMatrix();
    logIM.setMatrixAt(i, _dummy.matrix);
    _color.setHex(barkPalette[i % barkPalette.length]);
    logIM.setColorAt(i, _color);
  }
  logIM.computeBoundingSphere();
  exportGroup.add(logIM);
  const bloodPuddleGeo = trackGeo(new THREE3.CircleGeometry(0.68, 12));
  bloodPuddleGeo.rotateX(-Math.PI * 0.5);
  const outdoorBloodCoords = [
    [3.1, 314, 1.3],
    [-3.1, 282, 1.15],
    [3.1, 215.5, 1.2],
    [-8.6, 260, 1],
    [8.8, 135, 1.25],
    [29.8, 88.2, 1.05],
    [34.2, 94.4, 1.1],
    [45.8, 85, 0.95],
    [-19.5, -38.5, 1.15],
    [31.5, -101.5, 1.2],
    [54.5, -20, 1.3],
    [-54.5, -58, 1.25],
    [0, 32, 1.35],
    [-10.2, 110.5, 1],
    [10.4, 123, 0.95],
    [52, -54, 1.1],
    [-52, -85, 1.05],
    [18.2, -98, 1.1]
  ];
  const outdoorBloodIM = new THREE3.InstancedMesh(bloodPuddleGeo, bloodPoolMat, outdoorBloodCoords.length);
  for (let i = 0; i < outdoorBloodCoords.length; i++) {
    const [bx, bz, bScale] = outdoorBloodCoords[i];
    _dummy.position.set(bx, 0.045, bz);
    _dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    _dummy.scale.set(bScale * 1.35, 1, bScale * 0.95);
    _dummy.updateMatrix();
    outdoorBloodIM.setMatrixAt(i, _dummy.matrix);
  }
  outdoorBloodIM.computeBoundingSphere();
  exportGroup.add(outdoorBloodIM);
  const stalkerGroup = new THREE3.Group();
  stalkerGroup.name = "Haunted_Shadow_Entities";
  group.add(stalkerGroup);
  const stalkerTorsoGeo = trackGeo(new THREE3.CylinderGeometry(0.16, 0.34, 1.55, 7));
  const stalkerHeadGeo = trackGeo(new THREE3.SphereGeometry(0.16, 8, 8));
  const stalkerArmGeo = trackGeo(new THREE3.CylinderGeometry(0.045, 0.03, 0.92, 5));
  const stalkerEyeGeo = trackGeo(new THREE3.SphereGeometry(0.022, 6, 6));
  const stalkerPlacements = [
    [-10.4, 274.5, Math.PI * 0.45],
    [10.4, 134.5, -Math.PI * 0.45],
    [33.5, 88.2, -Math.PI * 0.85],
    [40.5, 94.6, 0.95],
    [60.5, -35.5, -Math.PI * 0.55],
    [-60.5, -44.5, Math.PI * 0.55],
    [-20.8, -104, 0.45],
    [21.5, -99.5, -0.75],
    [14.2, 18.8, -0.8]
  ];
  const stalkers = [];
  for (let i = 0; i < stalkerPlacements.length; i++) {
    const [sx, sz, syaw] = stalkerPlacements[i];
    const sg = new THREE3.Group();
    sg.position.set(sx, 0, sz);
    sg.rotation.y = syaw;
    stalkerGroup.add(sg);
    const torso = new THREE3.Mesh(stalkerTorsoGeo, shadowBodyMat);
    torso.position.y = 0.92;
    sg.add(torso);
    const head = new THREE3.Mesh(stalkerHeadGeo, shadowBodyMat);
    head.position.set(0, 1.84, 0.03);
    head.rotation.z = i % 2 === 0 ? 0.24 : -0.22;
    sg.add(head);
    for (const side of [-1, 1]) {
      const arm = new THREE3.Mesh(stalkerArmGeo, shadowBodyMat);
      arm.position.set(side * 0.24, 1.15, 0.04);
      arm.rotation.z = side * 0.16;
      sg.add(arm);
      const eye = new THREE3.Mesh(stalkerEyeGeo, stalkerEyeMat);
      eye.position.set(side * 0.052, 1.86, 0.155);
      sg.add(eye);
    }
    stalkers.push(sg);
  }
  const candleGroup = new THREE3.Group();
  candleGroup.name = "Roadside_Vigil_Candles";
  group.add(candleGroup);
  const candleWaxGeo = trackGeo(new THREE3.CylinderGeometry(0.032, 0.038, 0.18, 6));
  const candleFlameGeo = trackGeo(new THREE3.ConeGeometry(0.028, 0.09, 5));
  const candleClusters = [
    [28.5, 87.7],
    [32, 87.9],
    [34, 94.5],
    [30.5, -101.6],
    [3.35, 314],
    [-3.35, 215.9],
    [3.35, 53.5],
    [38.5, 95.2]
  ];
  const candleFlames = [];
  for (const [cx, cz] of candleClusters) {
    for (let c = 0; c < 3; c++) {
      const ox = cx + (c - 1) * 0.16 + (rng() - 0.5) * 0.08;
      const oz = cz + (rng() - 0.5) * 0.16;
      const ch = 0.75 + rng() * 0.5;
      const wax = new THREE3.Mesh(candleWaxGeo, candleWaxMat);
      wax.position.set(ox, 0.09 * ch, oz);
      wax.scale.y = ch;
      candleGroup.add(wax);
      const fl = new THREE3.Mesh(candleFlameGeo, candleFlameMat);
      fl.position.set(ox, 0.18 * ch + 0.045, oz);
      candleGroup.add(fl);
      candleFlames.push(fl);
    }
  }
  const skyCrowGroup = new THREE3.Group();
  skyCrowGroup.name = "Circling_Crows";
  group.add(skyCrowGroup);
  const skyCrowGeo = trackGeo(new THREE3.ConeGeometry(0.22, 0.65, 5));
  skyCrowGeo.rotateX(Math.PI * 0.5);
  const skyCrowCount = 14;
  const skyCrowIM = new THREE3.InstancedMesh(skyCrowGeo, crowMat, skyCrowCount);
  skyCrowIM.frustumCulled = false;
  skyCrowGroup.add(skyCrowIM);
  const skyCrowOrbits = Array.from({ length: skyCrowCount }, (_, i) => ({
    cx: i < 5 ? 0 : i < 10 ? 52 : 0,
    cz: i < 5 ? 194 : i < 10 ? 91 : -75,
    radius: 14 + i % 4 * 5.5,
    height: 17 + i % 5 * 2.2,
    speed: (0.28 + i % 3 * 0.08) * (i % 2 === 0 ? 1 : -1),
    phase: i / skyCrowCount * Math.PI * 2
  }));
  const mistGroup = new THREE3.Group();
  mistGroup.name = "Haunted_Ground_Mist";
  group.add(mistGroup);
  const mistGeo = trackGeo(new THREE3.PlaneGeometry(24, 24));
  mistGeo.rotateX(-Math.PI * 0.5);
  const mistCoords = [
    [0, 0.45, 314, 1.3],
    [0, 0.45, 270, 1.35],
    [0, 0.5, 224, 1.3],
    [0, 0.55, 194, 1.65],
    [0, 0.5, 152, 1.3],
    [0, 0.45, 102, 1.3],
    [0, 0.55, 34, 1.55],
    [-22, 0.55, 22, 1.4],
    [22, 0.55, 22, 1.4],
    [0, 0.6, -75, 2.2],
    [18, 0.5, -97, 1.45],
    [-18, 0.5, -97, 1.45],
    [0, 0.5, -114, 1.45],
    [56, 0.55, -20, 1.45],
    [56, 0.5, -54, 1.35],
    [-56, 0.55, -58, 1.4],
    [-56, 0.5, -85, 1.35],
    [36, 0.55, 91, 1.6],
    [52, 0.65, 91, 1.35],
    [-53, 0.55, 296, 1.45],
    [-26, 0.5, -28, 1.3],
    [25, 0.5, -28, 1.3]
  ];
  const mistMeshes = [];
  for (const [mx, my, mz, mScale] of mistCoords) {
    const mm = new THREE3.Mesh(mistGeo, mistMat);
    mm.position.set(mx, my, mz);
    mm.scale.setScalar(mScale);
    mistGroup.add(mm);
    mistMeshes.push(mm);
  }
  const leafShape = new THREE3.Shape();
  leafShape.moveTo(0, -0.1);
  leafShape.quadraticCurveTo(0.06, -0.02, 0.035, 0.055);
  leafShape.lineTo(0, 0.11);
  leafShape.lineTo(-0.035, 0.055);
  leafShape.quadraticCurveTo(-0.06, -0.02, 0, -0.1);
  const singleLeafGeo = trackGeo(new THREE3.ShapeGeometry(leafShape));
  singleLeafGeo.rotateX(-Math.PI * 0.5);
  const groundLeafCount = 620;
  const fallenIM = new THREE3.InstancedMesh(singleLeafGeo, fallenLeafMat, groundLeafCount);
  const leafColors = [5913118, 4401942, 6898976, 3024408, 3811865];
  for (let i = 0; i < groundLeafCount; i++) {
    let lx = 0;
    let lz = 0;
    if (i < 360) {
      lx = (rng() - 0.5) * 14;
      lz = 46 + rng() * 284;
    } else if (i < 480) {
      lx = (rng() - 0.5) * 42;
      lz = 6 + rng() * 38;
    } else {
      lx = (rng() - 0.5) * 90;
      lz = -114 + rng() * 104;
    }
    const sc = 1.4 + rng() * 1.8;
    _dummy.position.set(lx, 0.068 + rng() * 0.015, lz);
    _dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    _dummy.scale.set(sc, 1, sc);
    _dummy.updateMatrix();
    fallenIM.setMatrixAt(i, _dummy.matrix);
    _color.setHex(leafColors[i % leafColors.length]);
    fallenIM.setColorAt(i, _color);
  }
  fallenIM.computeBoundingSphere();
  exportGroup.add(fallenIM);
  const driftingCount = 56;
  const driftingLeaves = [];
  const driftingIM = new THREE3.InstancedMesh(singleLeafGeo, fallenLeafMat, driftingCount);
  driftingIM.frustumCulled = false;
  for (let d = 0; d < driftingCount; d++) {
    driftingLeaves.push({
      bx: (rng() - 0.5) * 28,
      by: 0.6 + rng() * 6.5,
      bz: 32 + rng() * 296,
      phase: rng() * Math.PI * 2,
      speed: 0.35 + rng() * 0.45,
      sway: 1 + rng() * 1.8
    });
    _color.setHex(leafColors[d % leafColors.length]);
    driftingIM.setColorAt(d, _color);
  }
  driftingIM.computeBoundingSphere();
  group.add(driftingIM);
  const emberCount = 64;
  const emberGeo = trackGeo(new THREE3.SphereGeometry(0.055, 5, 5));
  const emberIM = new THREE3.InstancedMesh(emberGeo, emberMat, emberCount);
  emberIM.frustumCulled = false;
  group.add(emberIM);
  const emberSeeds = Array.from({ length: emberCount }, (_, i) => ({
    bx: i < 32 ? (rng() - 0.5) * 26 : i < 48 ? 28 + rng() * 28 : (rng() - 0.5) * 130,
    bz: i < 32 ? 35 + rng() * 295 : i < 48 ? 78 + rng() * 26 : -122 + rng() * 114,
    phase: rng() * Math.PI * 2,
    speed: 0.25 + rng() * 0.35
  }));
  const tricyclesRig = buildCampusTricycles(
    TRICYCLE_PLACEMENTS,
    maxAnisotropy,
    isSoftwareGl
  );
  exportGroup.add(tricyclesRig.group);
  const skipStatic = /* @__PURE__ */ new Set([
    moonGroup,
    mistGroup,
    stalkerGroup,
    candleGroup,
    emberIM,
    driftingIM,
    tricyclesRig.group,
    ...gateLeafPivots.map((l) => l.pivot),
    ...danglePivots,
    ...sparkFlashes,
    ...lampCones
  ]);
  mergeStaticMeshesByMaterial(exportGroup, skipStatic, trackGeo);
  let triangleCount = 0;
  exportGroup.traverse((obj) => {
    if (obj instanceof THREE3.Mesh && obj.geometry) {
      const g = obj.geometry;
      const base = g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
      const inst = obj instanceof THREE3.InstancedMesh ? obj.count : 1;
      triangleCount += Math.round(base * inst);
    }
  });
  return {
    group,
    exportGroup,
    triangleCount,
    setGateUnlocked: (unlocked) => {
      gateUnlockedTarget = unlocked;
      gateLockStatusMat.color.setHex(unlocked ? 3462041 : 16281969);
      gateLockStatusMat.emissive.setHex(unlocked ? 1096065 : 15680580);
      gateLockStatusMat.emissiveIntensity = unlocked ? 2.4 : 3;
    },
    update: (elapsed, isNightLighting, flicker = true) => {
      const targetProgress = gateUnlockedTarget ? 1 : 0;
      gateOpenProgress += (targetProgress - gateOpenProgress) * 0.12;
      for (const leaf of gateLeafPivots) {
        leaf.pivot.rotation.y = leaf.dir * gateOpenProgress * 1.24;
      }
      moonGroup.visible = isNightLighting;
      mistGroup.visible = isNightLighting;
      stalkerGroup.visible = isNightLighting;
      candleGroup.visible = isNightLighting;
      emberIM.visible = isNightLighting;
      for (let c = 0; c < lampCones.length; c++) {
        lampCones[c].visible = isNightLighting;
      }
      if (isNightLighting) {
        moonCloud.position.x = Math.sin(elapsed * 0.08) * 14;
        moonHaloMat.opacity = 0.42 + Math.sin(elapsed * 0.9) * 0.08;
      }
      if (isNightLighting && flicker) {
        const wave = Math.sin(elapsed * 26) * 0.45 + Math.cos(elapsed * 41) * 0.38;
        lampBulbMat.emissiveIntensity = wave < -0.35 ? 0.24 : 3.2;
        lampConeMat.opacity = wave < -0.35 ? 0.015 : 0.085;
        redBeaconMat.emissiveIntensity = 1.8 + Math.abs(Math.sin(elapsed * 3.6)) * 2.8;
        const sparkWave = Math.sin(elapsed * 13.7) * Math.sin(elapsed * 37.3);
        sparkMat.opacity = sparkWave > 0.82 ? 0.96 : 0;
        for (let s = 0; s < sparkFlashes.length; s++) {
          sparkFlashes[s].visible = (s + Math.floor(elapsed * 6)) % 3 === 0 && sparkMat.opacity > 0.1;
        }
      } else {
        lampBulbMat.emissiveIntensity = isNightLighting ? 2.6 : 0.35;
        lampConeMat.opacity = isNightLighting ? 0.065 : 0;
        redBeaconMat.emissiveIntensity = isNightLighting ? 2.6 : 0.25;
        sparkMat.opacity = 0;
      }
      for (let i = 0; i < danglePivots.length; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        danglePivots[i].rotation.z = Math.sin(elapsed * 1.4 + i) * 0.09 * dir;
        danglePivots[i].rotation.x = Math.cos(elapsed * 1.05 + i) * 0.04;
      }
      if (isNightLighting) {
        for (let i = 0; i < stalkers.length; i++) {
          stalkers[i].rotation.z = Math.sin(elapsed * 0.85 + i * 1.7) * 0.045;
        }
        for (let f = 0; f < candleFlames.length; f++) {
          const sc = 0.85 + Math.sin(elapsed * 14 + f * 1.9) * 0.25;
          candleFlames[f].scale.set(1, sc, 1);
        }
        for (let e = 0; e < emberSeeds.length; e++) {
          const em = emberSeeds[e];
          const cy = (elapsed * em.speed + em.phase) % 6 / 6;
          _dummy.position.set(
            em.bx + Math.sin(elapsed * 0.9 + em.phase) * 0.85,
            0.35 + cy * 5.8,
            em.bz + Math.cos(elapsed * 0.75 + em.phase) * 0.85
          );
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.setScalar(0.8 + Math.sin(elapsed * 3 + em.phase) * 0.35);
          _dummy.updateMatrix();
          emberIM.setMatrixAt(e, _dummy.matrix);
        }
        emberIM.instanceMatrix.needsUpdate = true;
      }
      for (let i = 0; i < skyCrowOrbits.length; i++) {
        const orb = skyCrowOrbits[i];
        const ang = elapsed * orb.speed + orb.phase;
        _dummy.position.set(
          orb.cx + Math.cos(ang) * orb.radius,
          orb.height + Math.sin(elapsed * 1.6 + orb.phase) * 1.2,
          orb.cz + Math.sin(ang) * orb.radius
        );
        _dummy.rotation.set(0.12, -ang + (orb.speed > 0 ? 0 : Math.PI), 0.18);
        _dummy.scale.setScalar(1 + i % 3 * 0.14);
        _dummy.updateMatrix();
        skyCrowIM.setMatrixAt(i, _dummy.matrix);
      }
      skyCrowIM.instanceMatrix.needsUpdate = true;
      for (let m = 0; m < mistMeshes.length; m++) {
        mistMeshes[m].rotation.y = elapsed * (m % 2 === 0 ? 0.045 : -0.04) + m;
      }
      for (let i = 0; i < driftingLeaves.length; i++) {
        const lf = driftingLeaves[i];
        const cycle = (elapsed * lf.speed + lf.phase) % 7;
        const frac = cycle / 7;
        _dummy.position.set(
          lf.bx + Math.sin(elapsed * 1.15 + lf.phase) * lf.sway,
          lf.by * (1 - frac) + 0.15,
          lf.bz + Math.cos(elapsed * 0.9 + lf.phase) * lf.sway
        );
        _dummy.rotation.set(
          Math.sin(elapsed * 2.3 + lf.phase) * 0.7,
          elapsed * 2 + lf.phase,
          Math.cos(elapsed * 1.9 + lf.phase) * 0.6
        );
        _dummy.scale.set(2.2, 2.2, 2.2);
        _dummy.updateMatrix();
        driftingIM.setMatrixAt(i, _dummy.matrix);
      }
      driftingIM.instanceMatrix.needsUpdate = true;
      tricyclesRig.update(elapsed, isNightLighting, flicker);
    },
    dispose: () => {
      tricyclesRig.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    }
  };
}

// src/campusBuildings/campusBuildingBuilder.ts
import * as THREE5 from "three";

// src/campusBuildings/campusBuildingMaterials.ts
import * as THREE4 from "three";
function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}
function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = s * 1664525 + 1013904223 >>> 0;
    return s / 4294967296;
  };
}
function addGrimeOverlay(ctx, w, h, seed, strength = 1) {
  const rnd = seededRand(seed);
  for (let i = 0; i < 24; i++) {
    const x = rnd() * w;
    const len = h * (0.28 + rnd() * 0.58);
    const fromTop = rnd() > 0.35;
    const grad = ctx.createLinearGradient(x, fromTop ? 0 : h, x, fromTop ? len : h - len);
    grad.addColorStop(0, `rgba(20, 22, 16, ${0.32 * strength})`);
    grad.addColorStop(0.5, `rgba(34, 40, 24, ${0.14 * strength})`);
    grad.addColorStop(1, "rgba(20, 22, 16, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(x, fromTop ? 0 : h - len, 4 + rnd() * 14, len);
  }
  for (let i = 0; i < 36; i++) {
    const cx = rnd() * w;
    const cy = rnd() * h;
    const r = 8 + rnd() * 28;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
    g.addColorStop(0, `rgba(24, 30, 18, ${0.22 * strength})`);
    g.addColorStop(1, "rgba(24, 30, 18, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = `rgba(14, 12, 10, ${0.52 * strength})`;
  ctx.lineWidth = 1.6;
  for (let c = 0; c < 8; c++) {
    let px = rnd() * w;
    let py = rnd() * h;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let s = 0; s < 5; s++) {
      px += (rnd() - 0.5) * 26;
      py += (rnd() - 0.35) * 24;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  if (strength >= 0.8) {
    for (let b = 0; b < 3; b++) {
      const bx = rnd() * w;
      const by = h * (0.2 + rnd() * 0.55);
      const bh = 18 + rnd() * 34;
      const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
      grad.addColorStop(0, `rgba(74, 14, 12, ${0.26 * strength})`);
      grad.addColorStop(1, "rgba(54, 10, 10, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, 4 + rnd() * 7, bh);
    }
    const cx = w * (0.2 + rnd() * 0.6);
    const cy = h * (0.25 + rnd() * 0.5);
    ctx.strokeStyle = `rgba(68, 12, 10, ${0.34 * strength})`;
    ctx.lineWidth = 1.8;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(cx + k * 5, cy);
      ctx.lineTo(cx + k * 5 + 16, cy + 28);
      ctx.stroke();
    }
  }
}
function createWeatheredWallTex(baseHex, speckHex, seed, aniso, rx = 3, ry = 2) {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  const rnd = seededRand(seed);
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = speckHex;
    ctx.globalAlpha = 0.04 + rnd() * 0.09;
    ctx.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 6, 2 + rnd() * 5);
  }
  ctx.globalAlpha = 1;
  addGrimeOverlay(ctx, 256, 256, seed + 77, 1.18);
  const tex = new THREE4.CanvasTexture(c);
  tex.wrapS = THREE4.RepeatWrapping;
  tex.wrapT = THREE4.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE4.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}
function createBoardedPlankTex(aniso) {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = "#3b281a";
  ctx.fillRect(0, 0, 256, 128);
  const rnd = seededRand(9921);
  for (let y = 0; y < 128; y += 4) {
    ctx.fillStyle = rnd() > 0.5 ? "#2b1c12" : "#4d3524";
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, y, 256, 2 + rnd() * 2);
  }
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = "#1b1410";
  for (const nx of [14, 240]) {
    ctx.beginPath();
    ctx.arc(nx, 36, 4, 0, Math.PI * 2);
    ctx.arc(nx, 92, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  addGrimeOverlay(ctx, 256, 128, 9955, 0.7);
  const tex = new THREE4.CanvasTexture(c);
  tex.colorSpace = THREE4.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}
function createCorrugatedTex(baseHex, hiHex, loHex, aniso, rx = 10, ry = 2) {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 12) {
    ctx.fillStyle = x % 24 === 0 ? hiHex : loHex;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(x, 0, 5, 256);
  }
  ctx.globalAlpha = 1;
  const rnd = seededRand(4411);
  for (let i = 0; i < 28; i++) {
    const cx = rnd() * 256;
    const cy = rnd() * 256;
    const r = 10 + rnd() * 26;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, rnd() > 0.35 ? "rgba(84, 34, 16, 0.46)" : "rgba(26, 38, 18, 0.4)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE4.CanvasTexture(c);
  tex.wrapS = THREE4.RepeatWrapping;
  tex.wrapT = THREE4.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE4.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}
function createBrickTex(aniso) {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = "#472b21";
  ctx.fillRect(0, 0, 256, 128);
  const tones = ["#6e3b2a", "#522c1e", "#784431", "#5f3526"];
  const rw = 32;
  const rh = 16;
  for (let r = 0; r < 8; r++) {
    const off = r % 2 * 16;
    for (let col = -1; col < 9; col++) {
      ctx.fillStyle = tones[(r * 3 + col + 4) % tones.length];
      ctx.fillRect(col * rw + off + 2, r * rh + 2, rw - 4, rh - 4);
    }
  }
  addGrimeOverlay(ctx, 256, 128, 3033, 0.85);
  const tex = new THREE4.CanvasTexture(c);
  tex.wrapS = THREE4.RepeatWrapping;
  tex.wrapT = THREE4.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.colorSpace = THREE4.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}
function createSignTex(lines, bgHex, textHex, aniso, subLine) {
  const [c, ctx] = makeCanvas(512, 192);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 192);
  addGrimeOverlay(ctx, 512, 192, lines.join("").length * 97 + 13, 0.52);
  ctx.fillStyle = textHex;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const startY = subLine ? 46 : lines.length === 1 ? 96 : 56;
  const stepY = lines.length >= 3 ? 34 : 42;
  ctx.font = `800 ${lines.length >= 3 ? 32 : 38}px system-ui, -apple-system, sans-serif`;
  lines.forEach((line, idx) => {
    ctx.fillText(line, 256, startY + idx * stepY, 470);
  });
  if (subLine) {
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.globalAlpha = 0.82;
    ctx.fillText(subLine, 256, 166, 460);
    ctx.globalAlpha = 1;
  }
  const tex = new THREE4.CanvasTexture(c);
  tex.colorSpace = THREE4.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}
function createFoodtechMedallionTex(aniso) {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);
  ctx.fillStyle = "#b6ac97";
  ctx.beginPath();
  ctx.arc(256, 256, 240, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#331d15";
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.arc(256, 256, 224, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#331d15";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(256, 232, 124, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 94, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#331d15";
  ctx.fillRect(108, 254, 296, 14);
  ctx.fillStyle = "#856d4c";
  ctx.beginPath();
  ctx.moveTo(194, 298);
  ctx.lineTo(318, 298);
  ctx.lineTo(280, 366);
  ctx.lineTo(280, 444);
  ctx.lineTo(232, 444);
  ctx.lineTo(232, 366);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#291912";
  ctx.font = "800 28px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("FOOD SERVICE", 256, 198);
  ctx.fillText("BLDG", 256, 232);
  ctx.save();
  ctx.beginPath();
  ctx.arc(256, 256, 238, 0, Math.PI * 2);
  ctx.clip();
  addGrimeOverlay(ctx, 512, 512, 701, 0.75);
  ctx.restore();
  const tex = new THREE4.CanvasTexture(c);
  tex.colorSpace = THREE4.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}
function createAgroforestryMedallionTex(aniso) {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);
  ctx.fillStyle = "#9aa09f";
  ctx.beginPath();
  ctx.arc(256, 266, 232, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#94742d";
  ctx.beginPath();
  ctx.arc(252, 272, 162, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3c2520";
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.arc(252, 272, 174, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#3c2520";
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(395, 160);
  ctx.quadraticCurveTo(320, 62, 195, 84);
  ctx.stroke();
  const drawLeaf = (lx, ly, rx, ry, rot) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = "#3a4f2c";
    ctx.strokeStyle = "#223018";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  drawLeaf(192, 108, 46, 26, -0.52);
  drawLeaf(246, 62, 34, 17, 0.25);
  drawLeaf(336, 74, 38, 19, 0.2);
  drawLeaf(408, 108, 24, 15, -0.35);
  ctx.fillStyle = "#151817";
  ctx.beginPath();
  ctx.arc(252, 392, 92, Math.PI * 1.15, Math.PI * 1.85);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#151817";
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(252, 388);
  ctx.lineTo(252, 316);
  ctx.lineTo(212, 266);
  ctx.moveTo(252, 316);
  ctx.lineTo(298, 276);
  ctx.stroke();
  ctx.fillStyle = "#151817";
  ctx.beginPath();
  ctx.ellipse(244, 242, 128, 28, -0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(302, 286, 56, 15, 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = "900 38px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "rgba(20, 14, 8, 0.5)";
  ctx.fillText("AGRO", 194, 159);
  ctx.fillText("FORESTRY", 180, 199);
  ctx.fillStyle = "#dcd7c9";
  ctx.fillText("AGRO", 191, 156);
  ctx.fillText("FORESTRY", 177, 196);
  ctx.save();
  ctx.beginPath();
  ctx.arc(256, 266, 230, 0, Math.PI * 2);
  ctx.clip();
  addGrimeOverlay(ctx, 512, 512, 811, 0.78);
  ctx.restore();
  const tex = new THREE4.CanvasTexture(c);
  tex.colorSpace = THREE4.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}
function createCrestTex(aniso) {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = "#aba494";
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#14331d";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#1d4728";
  ctx.beginPath();
  ctx.arc(128, 138, 46, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = "#915210";
  ctx.beginPath();
  ctx.moveTo(128, 56);
  ctx.lineTo(148, 118);
  ctx.lineTo(108, 118);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(128, 128, 116, 0, Math.PI * 2);
  ctx.clip();
  addGrimeOverlay(ctx, 256, 256, 602, 0.65);
  ctx.restore();
  const tex = new THREE4.CanvasTexture(c);
  tex.colorSpace = THREE4.SRGBColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}
function createCampusBuildingMaterials(maxAnisotropy, isSoftwareGl) {
  const textures = [];
  const materials = [];
  const trackTex = (t) => {
    textures.push(t);
    return t;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };
  const tealTex = trackTex(createCorrugatedTex("#0e4038", "#22594f", "#07211d", maxAnisotropy));
  const redTex = trackTex(createCorrugatedTex("#5e1e1e", "#823434", "#330d0d", maxAnisotropy));
  const slateTex = trackTex(createCorrugatedTex("#2a333f", "#3c4857", "#131921", maxAnisotropy));
  const brickTex = trackTex(createBrickTex(maxAnisotropy));
  const creamWallTex = trackTex(createWeatheredWallTex("#9e9784", "#6b6453", 101, maxAnisotropy));
  const greyWallTex = trackTex(createWeatheredWallTex("#878d8e", "#595f5e", 202, maxAnisotropy));
  const yellowWallTex = trackTex(createWeatheredWallTex("#9b8d59", "#615632", 303, maxAnisotropy));
  const tanPierTex = trackTex(createWeatheredWallTex("#7c674f", "#4a3b2a", 404, maxAnisotropy, 1, 2));
  const whiteTrimTex = trackTex(createWeatheredWallTex("#aba698", "#757063", 505, maxAnisotropy, 2, 1));
  const plankTex = trackTex(createBoardedPlankTex(maxAnisotropy));
  const ccitTex = trackTex(
    createSignTex(
      ["COLLEGE OF", "COMPUTING &", "INFORMATION", "TECHNOLOGY"],
      "#846f56",
      "#1a110d",
      maxAnisotropy
    )
  );
  const engTex = trackTex(
    createSignTex(["COLLEGE OF ENGINEERING"], "#331c17", "#b9aa95", maxAnisotropy)
  );
  const libTex = trackTex(
    createSignTex(["GENERAL LIBRARY"], "#a59e90", "#211915", maxAnisotropy)
  );
  const sciTex = trackTex(
    createSignTex(["SCIENCE LABORATORY"], "#331e17", "#c2b69e", maxAnisotropy)
  );
  const annexTex = trackTex(
    createSignTex(["ANNEX BUILDING"], "#9a8a58", "#2c1914", maxAnisotropy, "LECTURE ROOMS 1 - 3")
  );
  const abeTex = trackTex(
    createSignTex(["ABE BUILDING"], "#10341c", "#beb8a7", maxAnisotropy, "AGRICULTURAL & BIOSYSTEMS ENG.")
  );
  const compLabTex = trackTex(
    createSignTex(["COMPUTER LABORATORY"], "#331c17", "#c8bd95", maxAnisotropy, "OFFICE & 4 COMPUTER LABS")
  );
  const compOfficeTex = trackTex(
    createSignTex(["OFFICE"], "#131b24", "#c9b23a", maxAnisotropy, "COMPUTER LAB ADMIN")
  );
  const compRoomTexes = [1, 2, 3, 4].map(
    (n) => trackTex(createSignTex([`LAB ${n}`], "#0e361c", "#c8cfc9", maxAnisotropy, "COMPUTER ROOM"))
  );
  const functionHallTex = trackTex(
    createSignTex(["FUNCTION HALL"], "#331c17", "#c8bd95", maxAnisotropy, "EVENTS & ASSEMBLY PAVILION")
  );
  const oldLibTex = trackTex(
    createSignTex(["OLD LIBRARY"], "#0b3a34", "#c2c8cc", maxAnisotropy, "HERITAGE & ARCHIVE HALL")
  );
  const registrarTex = trackTex(
    createSignTex(["REGISTRATION OFFICE"], "#331c17", "#c8bd95", maxAnisotropy, "ADMISSIONS & STUDENT RECORDS")
  );
  const citTex = trackTex(
    createSignTex(["CIT BUILDING"], "#331c17", "#bfb5a1", maxAnisotropy, "COLLEGE OF INDUSTRIAL TECHNOLOGY")
  );
  const yellowBldgTex = trackTex(
    createSignTex(["YELLOW BUILDING"], "#331c17", "#c9b36b", maxAnisotropy, "ACADEMIC CLASSROOMS 101 - 103")
  );
  const blueBldgTex = trackTex(
    createSignTex(["BLUE BUILDING"], "#0b3a34", "#c8cfd4", maxAnisotropy, "GENERAL EDUCATION PAVILION")
  );
  const studentCenterTex = trackTex(
    createSignTex(["STUDENT CENTER"], "#1b3526", "#d4c9a6", maxAnisotropy, "CAMPUS ACTIVITIES & COUNCIL")
  );
  const classroomTex = trackTex(
    createSignTex(["CLASSROOM BUILDING"], "#331c17", "#c8bd95", maxAnisotropy, "ACADEMIC LECTURE WING")
  );
  const nstpTex = trackTex(
    createSignTex(["NSTP BUILDING"], "#1a2f1d", "#d2cfa8", maxAnisotropy, "ROTC \xB7 CWTS \xB7 LTS COMMAND")
  );
  const gymnasiumTex = trackTex(
    createSignTex(["GYMNASIUM"], "#0b3a34", "#e5dfc8", maxAnisotropy, "DEBESMSCAT ATHLETIC PAVILION")
  );
  const hostelTex = trackTex(
    createSignTex(["CAMPUS HOSTEL"], "#4d1b0a", "#c8bd95", maxAnisotropy, "RESIDENCE HALL")
  );
  const clinicTex = trackTex(
    createSignTex(["+ CAMPUS CLINIC"], "#a8a8a2", "#0b4742", maxAnisotropy, "MEDICAL & DENTAL SERVICES")
  );
  const gradSchoolTex = trackTex(
    createSignTex(["GRADUATE SCHOOL"], "#2b1711", "#bfb5a1", maxAnisotropy, "ADVANCED STUDIES")
  );
  const foodMedTex = trackTex(createFoodtechMedallionTex(maxAnisotropy));
  const agroMedTex = trackTex(createAgroforestryMedallionTex(maxAnisotropy));
  const crestTex = trackTex(createCrestTex(maxAnisotropy));
  const creamWallMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: creamWallTex, roughness: 0.94, metalness: 0.01 })
  );
  const lightGreyWallMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: greyWallTex, roughness: 0.94, metalness: 0.01 })
  );
  const yellowWallMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: yellowWallTex, roughness: 0.92, metalness: 0.01 })
  );
  const tanPierMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: tanPierTex, roughness: 0.9, metalness: 0.02 })
  );
  const darkBrownMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 3349783, roughness: 0.82, metalness: 0.06 })
  );
  const whiteTrimMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: whiteTrimTex, roughness: 0.86, metalness: 0.02 })
  );
  const brickBandMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: brickTex, roughness: 0.92, metalness: 0.02 })
  );
  const stonePierMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 7562062, roughness: 0.94, metalness: 0.02 })
  );
  const tealRoofMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: tealTex, roughness: 0.72, metalness: 0.16 })
  );
  const redRoofMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: redTex, roughness: 0.74, metalness: 0.16 })
  );
  const slateRoofMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: slateTex, roughness: 0.72, metalness: 0.18 })
  );
  const terracottaBandMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 6432288, roughness: 0.88, metalness: 0.03 })
  );
  const glassMat = trackMat(
    new THREE4.MeshPhysicalMaterial({
      color: 1451050,
      roughness: 0.18,
      metalness: 0.08,
      transparent: true,
      opacity: isSoftwareGl ? 0.3 : 0.34,
      depthWrite: false,
      side: THREE4.DoubleSide
    })
  );
  const eerieGlowWindowMat = trackMat(
    new THREE4.MeshStandardMaterial({
      color: 1448978,
      emissive: 7308598,
      emissiveIntensity: 0.62,
      roughness: 0.35,
      metalness: 0.05
    })
  );
  const concreteMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 8157552, roughness: 0.94, metalness: 0.01 })
  );
  const darkSteelMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 1711136, roughness: 0.58, metalness: 0.52 })
  );
  const chairTealMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 1851972, roughness: 0.75, metalness: 0.04 })
  );
  const shrubGreenMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 2239767, roughness: 0.98, flatShading: true })
  );
  const flowerRedMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 6035480, roughness: 0.9 })
  );
  const flowerYellowMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 7756318, roughness: 0.88 })
  );
  const boardWhiteMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 12106934, roughness: 0.6 })
  );
  const boardCorkMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 7033628, roughness: 0.92 })
  );
  const ceilingStripMats = [0, 1, 2, 3].map(
    () => trackMat(
      new THREE4.MeshStandardMaterial({
        color: 9280401,
        emissive: 9094302,
        emissiveIntensity: 0.75,
        roughness: 0.38
      })
    )
  );
  const ceilingStripMat = ceilingStripMats[0];
  const boardedPlankMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: plankTex, roughness: 0.92, metalness: 0.02 })
  );
  const vineMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 1713685, roughness: 0.96, metalness: 0 })
  );
  const rustedBarrelMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 4924438, roughness: 0.84, metalness: 0.42 })
  );
  const flagPoleMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 9147033, roughness: 0.52, metalness: 0.65 })
  );
  const ccitSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: ccitTex, roughness: 0.86 }));
  const engSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: engTex, roughness: 0.84 }));
  const libSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: libTex, roughness: 0.84 }));
  const sciSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: sciTex, roughness: 0.84 }));
  const annexSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: annexTex, roughness: 0.84 }));
  const abeSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: abeTex, roughness: 0.84 }));
  const compLabSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: compLabTex, roughness: 0.82 }));
  const compOfficeSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: compOfficeTex, roughness: 0.82 }));
  const compRoomSignMats = compRoomTexes.map(
    (t) => trackMat(new THREE4.MeshStandardMaterial({ map: t, roughness: 0.82 }))
  );
  const functionHallSignMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: functionHallTex, roughness: 0.82 })
  );
  const oldLibSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: oldLibTex, roughness: 0.82 }));
  const registrarSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: registrarTex, roughness: 0.82 }));
  const citSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: citTex, roughness: 0.84 }));
  const yellowBldgSignMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: yellowBldgTex, roughness: 0.84 })
  );
  const blueBldgSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: blueBldgTex, roughness: 0.82 }));
  const studentCenterSignMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: studentCenterTex, roughness: 0.82 })
  );
  const classroomSignMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: classroomTex, roughness: 0.84 })
  );
  const nstpSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: nstpTex, roughness: 0.84 }));
  const gymnasiumSignMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: gymnasiumTex, roughness: 0.82 })
  );
  const hostelSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: hostelTex, roughness: 0.84 }));
  const clinicSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: clinicTex, roughness: 0.82 }));
  const gradSchoolSignMat = trackMat(new THREE4.MeshStandardMaterial({ map: gradSchoolTex, roughness: 0.84 }));
  const deskWoodMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 7296056, roughness: 0.82, metalness: 0.03 })
  );
  const pcTowerMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 1448996, roughness: 0.56, metalness: 0.3 })
  );
  const monitorScreenMat = trackMat(
    new THREE4.MeshStandardMaterial({
      color: 729625,
      emissive: 3903332,
      emissiveIntensity: 0.48,
      roughness: 0.28,
      metalness: 0.1
    })
  );
  const bookSpineMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 5184525, roughness: 0.84, metalness: 0.03 })
  );
  const bedLinenMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 10134436, roughness: 0.92, metalness: 0.01 })
  );
  const stainlessMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 9015963, roughness: 0.5, metalness: 0.62 })
  );
  const foodMedallionMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: foodMedTex, transparent: true, alphaTest: 0.25, roughness: 0.82 })
  );
  const agroMedallionMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: agroMedTex, transparent: true, alphaTest: 0.2, roughness: 0.84 })
  );
  const crestDiscMat = trackMat(
    new THREE4.MeshStandardMaterial({ map: crestTex, transparent: true, alphaTest: 0.25, roughness: 0.7 })
  );
  const bloodPuddleMat = trackMat(
    new THREE4.MeshStandardMaterial({
      color: 4523526,
      emissive: 1573378,
      roughness: 0.16,
      metalness: 0.1
    })
  );
  const cabinetSteelMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 2502195, roughness: 0.62, metalness: 0.45 })
  );
  const cabinetWoodMat = trackMat(
    new THREE4.MeshStandardMaterial({ color: 3876636, roughness: 0.84, metalness: 0.04 })
  );
  const plaqueCache = /* @__PURE__ */ new Map();
  const getRoomPlaqueMat = (title, sub) => {
    const key = `${title}|${sub}`;
    const existing = plaqueCache.get(key);
    if (existing) return existing;
    const [c, ctx] = makeCanvas(256, 96);
    ctx.fillStyle = "#151c24";
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = "#8b4e09";
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, 248, 88);
    addGrimeOverlay(ctx, 256, 96, title.length * 41, 0.42);
    ctx.fillStyle = "#d4c89e";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 26px system-ui, -apple-system, sans-serif";
    ctx.fillText(title, 128, 36, 232);
    ctx.fillStyle = "#9aa5b1";
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.fillText(sub, 128, 68, 232);
    const tex = trackTex(new THREE4.CanvasTexture(c));
    tex.colorSpace = THREE4.SRGBColorSpace;
    tex.anisotropy = Math.min(8, maxAnisotropy);
    const mat = trackMat(new THREE4.MeshStandardMaterial({ map: tex, roughness: 0.74 }));
    plaqueCache.set(key, mat);
    return mat;
  };
  return {
    creamWallMat,
    lightGreyWallMat,
    yellowWallMat,
    tanPierMat,
    darkBrownMat,
    whiteTrimMat,
    brickBandMat,
    stonePierMat,
    tealRoofMat,
    redRoofMat,
    slateRoofMat,
    terracottaBandMat,
    glassMat,
    eerieGlowWindowMat,
    concreteMat,
    darkSteelMat,
    chairTealMat,
    shrubGreenMat,
    flowerRedMat,
    flowerYellowMat,
    boardWhiteMat,
    boardCorkMat,
    ceilingStripMat,
    ceilingStripMats,
    boardedPlankMat,
    vineMat,
    rustedBarrelMat,
    flagPoleMat,
    ccitSignMat,
    engSignMat,
    libSignMat,
    sciSignMat,
    annexSignMat,
    abeSignMat,
    compLabSignMat,
    compOfficeSignMat,
    compRoomSignMats,
    functionHallSignMat,
    oldLibSignMat,
    registrarSignMat,
    citSignMat,
    yellowBldgSignMat,
    blueBldgSignMat,
    studentCenterSignMat,
    classroomSignMat,
    nstpSignMat,
    gymnasiumSignMat,
    hostelSignMat,
    clinicSignMat,
    gradSchoolSignMat,
    deskWoodMat,
    pcTowerMat,
    monitorScreenMat,
    bookSpineMat,
    bedLinenMat,
    stainlessMat,
    foodMedallionMat,
    agroMedallionMat,
    crestDiscMat,
    bloodPuddleMat,
    cabinetSteelMat,
    cabinetWoodMat,
    getRoomPlaqueMat,
    dispose: () => {
      plaqueCache.clear();
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    }
  };
}

// src/lighting/flickerPattern.ts
var CHANNEL_SEEDS = [
  { speedA: 1, speedB: 1, phase: 0, dutyBias: 0 },
  { speedA: 1.13, speedB: 0.91, phase: 1.73, dutyBias: -0.05 },
  { speedA: 0.87, speedB: 1.19, phase: 3.41, dutyBias: 0.04 },
  { speedA: 1.27, speedB: 0.83, phase: 5.12, dutyBias: -0.03 },
  { speedA: 0.95, speedB: 1.09, phase: 2.64, dutyBias: 0.02 },
  { speedA: 1.18, speedB: 0.97, phase: 4.35, dutyBias: -0.04 }
];
function evaluateFlickerChannel(elapsed, channel, flickerEnabled, isNight = true) {
  const t = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
  if (!isNight) {
    return { factor: 0.65, isOn: true };
  }
  if (!flickerEnabled) {
    return { factor: 0.36, isOn: true };
  }
  const idx = Math.abs(Math.floor(channel)) % CHANNEL_SEEDS.length;
  const seed = CHANNEL_SEEDS[idx];
  const localT = t + seed.phase;
  const cycle = localT * (0.21 * seed.speedA) % 1;
  const stutterGate = Math.sin(localT * 17.5 * seed.speedB) * 0.55 + Math.cos(localT * 31.3 * seed.speedA) * 0.45 + seed.dutyBias;
  const microDrop = Math.sin(localT * 43 + seed.phase) * Math.sin(localT * 6.4);
  if (cycle < 0.28 + seed.dutyBias) {
    if (microDrop > 0.88) {
      return { factor: 0.68, isOn: true };
    }
    return { factor: 0.025, isOn: false };
  }
  if (cycle < 0.66) {
    if (stutterGate < -0.04 || microDrop < -0.52) {
      return { factor: 0.03, isOn: false };
    }
    const burst = stutterGate > 0.62 ? 1.12 : 0.78;
    return { factor: burst, isOn: true };
  }
  if (microDrop < -0.62 || stutterGate < -0.58) {
    return { factor: 0.04, isOn: false };
  }
  const hum = 0.64 + Math.sin(localT * 12) * 0.08;
  return { factor: Math.max(0.45, hum), isOn: true };
}

// src/campusBuildings/campusBuildingBuilder.ts
function countTriangles(root) {
  let tris = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE5.Mesh && obj.geometry) {
      const g = obj.geometry;
      const base = g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
      const inst = obj instanceof THREE5.InstancedMesh ? obj.count : 1;
      tris += Math.round(base * inst);
    }
  });
  return tris;
}
function buildExtraCampusBuildings(maxAnisotropy, isSoftwareGl) {
  const mats = createCampusBuildingMaterials(maxAnisotropy, isSoftwareGl);
  const geometries = [];
  const roofGroups = [];
  const interiorLightNodes = [];
  const registerCeilingLight = (lot, lx, ly, lz, channel) => {
    const cosY = Math.cos(lot.rotY);
    const sinY = Math.sin(lot.rotY);
    interiorLightNodes.push({
      worldX: lot.x + lx * cosY + lz * sinY,
      worldY: ly,
      worldZ: lot.z - lx * sinY + lz * cosY,
      channel: (channel % 4 + 4) % 4
    });
  };
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const makeRoofGroup = (parent) => {
    const rg = new THREE5.Group();
    rg.name = `${parent.name || "Building"}_CutawayCap`;
    parent.add(rg);
    roofGroups.push(rg);
    return rg;
  };
  const setShadow = (obj, cast = true, receive = true) => {
    obj.traverse((child) => {
      if (child instanceof THREE5.Mesh) {
        child.castShadow = !isSoftwareGl && cast;
        child.receiveShadow = !isSoftwareGl && receive;
      }
    });
    return obj;
  };
  const addBox = (parent, w, h, d, x, y, z, mat, cast = true) => {
    const m = setShadow(new THREE5.Mesh(trackGeo(new THREE5.BoxGeometry(w, h, d)), mat), cast, true);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const addWindowGrid = (parent, cx, cy, cz, w, h, cols, rows, frameMat) => {
    const glass = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(w, h)), mats.glassMat);
    glass.position.set(cx, cy, cz);
    parent.add(glass);
    for (let r = 0; r <= rows; r++) {
      const py = cy - h * 0.5 + h * r / rows;
      addBox(parent, w, 0.06, 0.08, cx, py, cz + 0.01, frameMat, false);
    }
    for (let c = 0; c <= cols; c++) {
      const px = cx - w * 0.5 + w * c / cols;
      addBox(parent, 0.06, h, 0.08, px, cy, cz + 0.01, frameMat, false);
    }
  };
  const addRearWindowGrid = (parent, cx, cy, cz, w, h, cols, rows, frameMat) => {
    const rearwg = new THREE5.Group();
    rearwg.position.set(cx, cy, cz);
    rearwg.rotation.y = Math.PI;
    parent.add(rearwg);
    addWindowGrid(rearwg, 0, 0, 0, w, h, cols, rows, frameMat);
  };
  const sharedVineLeafGeo = trackGeo(new THREE5.BoxGeometry(0.18, 0.14, 0.06));
  const sharedBarrelGeo = trackGeo(new THREE5.CylinderGeometry(0.27, 0.28, 0.78, 10));
  const sharedBloodDiscGeo = trackGeo(new THREE5.CircleGeometry(1, 14));
  const addInteriorBloodPuddle = (parent, x, baseY, z, rx, rz, yaw = 0) => {
    const bg = new THREE5.Group();
    bg.position.set(x, baseY + 0.048, z);
    bg.rotation.y = yaw;
    parent.add(bg);
    const main = new THREE5.Mesh(sharedBloodDiscGeo, mats.bloodPuddleMat);
    main.rotation.x = -Math.PI / 2;
    main.scale.set(rx, rz, 1);
    bg.add(main);
    const drip1 = new THREE5.Mesh(sharedBloodDiscGeo, mats.bloodPuddleMat);
    drip1.position.set(rx * 0.85, 1e-3, rz * 0.45);
    drip1.rotation.x = -Math.PI / 2;
    drip1.scale.set(rx * 0.34, rz * 0.28, 1);
    bg.add(drip1);
    const drip2 = new THREE5.Mesh(sharedBloodDiscGeo, mats.bloodPuddleMat);
    drip2.position.set(-rx * 0.68, 1e-3, -rz * 0.62);
    drip2.rotation.x = -Math.PI / 2;
    drip2.scale.set(rx * 0.24, rz * 0.22, 1);
    bg.add(drip2);
  };
  const addSchoolHideCabinet = (parent, cab, cyBase) => {
    const cg = new THREE5.Group();
    cg.position.set(cab.lx, cyBase, cab.lz);
    cg.rotation.y = cab.faceDirX === -1 ? Math.PI : 0;
    parent.add(cg);
    const bodyMat = cab.steel ? mats.cabinetSteelMat : mats.cabinetWoodMat;
    const trimMat = cab.steel ? mats.darkSteelMat : mats.darkBrownMat;
    addBox(cg, 0.05, 2.02, 0.88, -0.245, 1.01, 0, bodyMat);
    addBox(cg, 0.5, 2.02, 0.05, -0.02, 1.01, -0.415, bodyMat);
    addBox(cg, 0.5, 2.02, 0.05, -0.02, 1.01, 0.415, bodyMat);
    addBox(cg, 0.54, 0.06, 0.88, 0, 0.03, 0, trimMat, false);
    addBox(cg, 0.54, 0.06, 0.88, 0, 1.99, 0, trimMat, false);
    addBox(cg, 0.05, 0.22, 0.88, 0.245, 1.88, 0, trimMat, false);
    addBox(cg, 0.05, 0.26, 0.88, 0.245, 0.16, 0, trimMat, false);
    addBox(cg, 0.045, 1.52, 0.35, 0.245, 1.02, -0.22, bodyMat);
    addBox(cg, 0.045, 1.52, 0.35, 0.245, 1.02, 0.22, bodyMat);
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
  const addSideTableWithChair = (parent, x, baseY, z, sideSign, tippedChair = false) => {
    addBox(parent, 0.58, 0.06, 1.12, x, baseY + 0.72, z, mats.deskWoodMat);
    for (const lz of [-0.46, 0.46]) {
      addBox(parent, 0.5, 0.7, 0.055, x, baseY + 0.35, z + lz, mats.darkBrownMat);
    }
    addBox(parent, 0.24, 0.035, 0.3, x - sideSign * 0.06, baseY + 0.77, z - 0.18, mats.bedLinenMat, false);
    const cg = new THREE5.Group();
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
  const addBoardedPlanks = (parent, cx, cy, cz, w, h, rotY = 0) => {
    const bg = new THREE5.Group();
    bg.position.set(cx, cy, cz);
    bg.rotation.y = rotY;
    parent.add(bg);
    const plankLen = Math.min(w + 0.18, 3.2);
    const angles = [0.22, -0.18, 0.09];
    const yOffs = [h * 0.24, -h * 0.04, -h * 0.28];
    for (let i = 0; i < 3; i++) {
      const p = setShadow(
        new THREE5.Mesh(trackGeo(new THREE5.BoxGeometry(plankLen, 0.15, 0.045)), mats.boardedPlankMat),
        true,
        false
      );
      p.position.set((i % 2 === 0 ? 1 : -1) * 0.04, yOffs[i], 0.065 + i % 2 * 0.03);
      p.rotation.z = angles[i];
      bg.add(p);
    }
  };
  const addEerieWindowPane = (parent, cx, cy, cz, w, h, rotY = 0) => {
    const pane = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(w * 0.92, h * 0.9)), mats.eerieGlowWindowMat);
    pane.position.set(cx, cy, cz);
    pane.rotation.y = rotY;
    parent.add(pane);
  };
  const addCreepingVines = (parent, x, baseY, z, height, spreadDir = 1) => {
    const vg = new THREE5.Group();
    vg.position.set(x, baseY, z);
    parent.add(vg);
    const segs = 4;
    const segH = height / segs;
    for (let s = 0; s < segs; s++) {
      const stem = new THREE5.Mesh(
        trackGeo(new THREE5.BoxGeometry(0.065, segH * 1.1, 0.065)),
        mats.vineMat
      );
      stem.position.set(spreadDir * Math.sin(s * 1.1) * 0.14, segH * (s + 0.5), 0.03);
      stem.rotation.z = spreadDir * (s % 2 === 0 ? 0.18 : -0.14);
      vg.add(stem);
      for (let l = 0; l < 2; l++) {
        const leaf = new THREE5.Mesh(sharedVineLeafGeo, mats.vineMat);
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
  const addRustedSideBarrel = (parent, x, z, tilt = 0) => {
    const b = setShadow(new THREE5.Mesh(sharedBarrelGeo, mats.rustedBarrelMat));
    b.position.set(x, 0.39, z);
    b.rotation.z = tilt;
    parent.add(b);
  };
  const addFrontPicketFence = (parent, width, zPos, gateGap = 2.6, gateCenterX = 0) => {
    const hw = width * 0.5;
    const gateMin = gateCenterX - gateGap * 0.5;
    const gateMax = gateCenterX + gateGap * 0.5;
    const leftSegW = Math.max(0.4, gateMin + hw);
    const rightSegW = Math.max(0.4, hw - gateMax);
    const leftCx = -hw + leftSegW * 0.5;
    const rightCx = gateMax + rightSegW * 0.5;
    addBox(parent, leftSegW, 0.55, 0.18, leftCx, 0.275, zPos, mats.creamWallMat);
    addBox(parent, rightSegW, 0.55, 0.18, rightCx, 0.275, zPos, mats.creamWallMat);
    for (const ry of [0.68, 1.15]) {
      addBox(parent, leftSegW, 0.035, 0.035, leftCx, ry, zPos, mats.whiteTrimMat, false);
      addBox(parent, rightSegW, 0.035, 0.035, rightCx, ry, zPos, mats.whiteTrimMat, false);
    }
    const picketXs = [];
    for (let x = -hw + 0.35; x <= gateMin - 0.25; x += 0.38) picketXs.push(x);
    for (let x = gateMax + 0.25; x <= hw - 0.35; x += 0.38) picketXs.push(x);
    const picketGeo = trackGeo(new THREE5.BoxGeometry(0.035, 0.68, 0.035));
    const inst = new THREE5.InstancedMesh(picketGeo, mats.whiteTrimMat, picketXs.length);
    const dummy = new THREE5.Object3D();
    picketXs.forEach((px, i) => {
      dummy.position.set(px, 0.89, zPos);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    parent.add(inst);
    const pillarXs = Array.from(
      /* @__PURE__ */ new Set([-hw, (-hw + gateMin) * 0.5, gateMin, gateMax, (gateMax + hw) * 0.5, hw])
    );
    for (const px of pillarXs) {
      addBox(parent, 0.34, 1.32, 0.34, px, 0.66, zPos, mats.darkBrownMat);
      addBox(parent, 0.4, 0.09, 0.4, px, 1.35, zPos, mats.tanPierMat, false);
    }
  };
  const addClosedDoorUnit = (parent, x, baseY, z, w = 1, h = 2.15, frameMat = mats.darkBrownMat) => {
    addBox(parent, w + 0.14, h + 0.08, 0.16, x, baseY + h * 0.5 + 0.04, z, frameMat);
    addBox(parent, w - 0.08, h - 0.06, 0.12, x, baseY + h * 0.5, z + 0.03, mats.stonePierMat);
    addBox(parent, w * 0.44, h * 0.28, 0.04, x, baseY + h * 0.68, z + 0.085, mats.glassMat, false);
    addBox(parent, 0.05, 0.22, 0.06, x + w * 0.3, baseY + 1.02, z + 0.1, mats.flagPoleMat, false);
  };
  const addEntranceDoorPortal = (parent, doorX, baseY, frontZ, doorW = 2.4, doorH = 2.35, frameMat = mats.darkBrownMat, style = "glass") => {
    addBox(parent, 0.14, doorH, 0.34, doorX - doorW * 0.5 - 0.04, baseY + doorH * 0.5, frontZ, frameMat);
    addBox(parent, 0.14, doorH, 0.34, doorX + doorW * 0.5 + 0.04, baseY + doorH * 0.5, frontZ, frameMat);
    addBox(parent, doorW + 0.22, 0.14, 0.36, doorX, baseY + doorH + 0.07, frontZ, frameMat);
    addBox(parent, doorW + 0.45, 0.06, 0.52, doorX, baseY + 0.03, frontZ + 0.14, mats.concreteMat, false);
    const leafW = doorW * 0.44;
    const leafH = doorH - 0.08;
    for (const dir of [-1, 1]) {
      const hinge = new THREE5.Group();
      hinge.position.set(doorX + dir * (doorW * 0.5 - 0.02), baseY, frontZ);
      hinge.rotation.y = dir * 1.08;
      parent.add(hinge);
      const leafCx = -dir * leafW * 0.5;
      if (style === "glass") {
        addBox(hinge, leafW, 0.12, 0.08, leafCx, 0.06, 0, frameMat, false);
        addBox(hinge, leafW, 0.12, 0.08, leafCx, leafH - 0.06, 0, frameMat, false);
        addBox(hinge, 0.09, leafH, 0.08, -dir * (leafW - 0.045), leafH * 0.5, 0, frameMat, false);
        addBox(hinge, 0.09, leafH, 0.08, -dir * 0.045, leafH * 0.5, 0, frameMat, false);
        const glassPane = new THREE5.Mesh(
          trackGeo(new THREE5.BoxGeometry(leafW - 0.18, leafH - 0.24, 0.03)),
          mats.glassMat
        );
        glassPane.position.set(leafCx, leafH * 0.5, 0);
        hinge.add(glassPane);
      } else {
        addBox(hinge, leafW, leafH, 0.08, leafCx, leafH * 0.5, 0, frameMat, false);
        const lite = new THREE5.Mesh(
          trackGeo(new THREE5.BoxGeometry(leafW * 0.52, leafH * 0.34, 0.09)),
          mats.glassMat
        );
        lite.position.set(leafCx, leafH * 0.66, 0);
        hinge.add(lite);
      }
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
  const addHollowHall = (parent, opts) => {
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
      skipFloor = false
    } = opts;
    const thick = 0.28;
    const midY = cyBase + h * 0.5;
    if (!skipFloor) {
      addBox(parent, w - 0.12, 0.04, d - 0.12, cx, cyBase + 0.02, cz, mats.concreteMat, false);
    }
    if (!skipCeiling) {
      addBox(ceilingParent ?? parent, w, 0.22, d, cx, cyBase + h - 0.11, cz, ceilingMat ?? wallMat);
    }
    addBox(parent, w, h, thick, cx, midY, cz - d * 0.5 + thick * 0.5, wallMat);
    if (!openWest) {
      addBox(parent, thick, h, d, cx - w * 0.5 + thick * 0.5, midY, cz, wallMat);
    }
    if (!openEast) {
      addBox(parent, thick, h, d, cx + w * 0.5 - thick * 0.5, midY, cz, wallMat);
    }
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
  const buildFiveRoomInterior = (parent, lot, plan, roofGroup, cyBase, wallH, wallMat, floor = 0, stairSpec = null) => {
    const partThick = 0.18;
    const doorH = 2.24;
    const midY = cyBase + wallH * 0.5;
    const addSegmentedWall = (z, openings, plaqueFace) => {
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
        addBox(parent, 0.09, doorH, 0.24, gL + 0.04, cyBase + doorH * 0.5, z, mats.darkBrownMat, false);
        addBox(parent, 0.09, doorH, 0.24, gR - 0.04, cyBase + doorH * 0.5, z, mats.darkBrownMat, false);
        addBox(parent, op.w + 0.1, 0.09, 0.24, op.cx, cyBase + doorH + 0.04, z, mats.darkBrownMat, false);
        const pMat = mats.getRoomPlaqueMat(op.plaqueTitle, op.plaqueSub);
        const pFront = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(1.06, 0.38)), pMat);
        pFront.position.set(op.cx, cyBase + Math.min(wallH - 0.34, 2.52), z + (plaqueFace === "south" ? 0.11 : -0.11));
        pFront.rotation.y = plaqueFace === "south" ? 0 : Math.PI;
        parent.add(pFront);
        const pBack = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(1.06, 0.38)), pMat);
        pBack.position.set(op.cx, cyBase + Math.min(wallH - 0.34, 2.52), z + (plaqueFace === "south" ? -0.11 : 0.11));
        pBack.rotation.y = plaqueFace === "south" ? Math.PI : 0;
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
        plaqueSub: r.plaqueSub
      })),
      "north"
    );
    addSegmentedWall(
      plan.hallBackZ,
      plan.rooms.slice(3, 5).map((r) => ({
        cx: r.doorX,
        w: r.doorW,
        plaqueTitle: r.plaqueTitle,
        plaqueSub: r.plaqueSub
      })),
      "south"
    );
    const frontRowD = plan.frontZ - plan.hallFrontZ;
    const frontRowCz = (plan.hallFrontZ + plan.frontZ) * 0.5;
    for (const dx of plan.frontDividersX) {
      addBox(parent, partThick, wallH, frontRowD, dx, midY, frontRowCz, wallMat);
    }
    const backRowD = plan.hallBackZ - plan.backZ;
    const backRowCz = (plan.backZ + plan.hallBackZ) * 0.5;
    addBox(parent, partThick, wallH, backRowD, plan.backDividerX, midY, backRowCz, wallMat);
    const hallMidZ = (plan.hallBackZ + plan.hallFrontZ) * 0.5;
    const hallSpan = plan.maxX - plan.minX;
    const lotSeed = Math.abs(Math.round(lot.x * 3 + lot.z * 5)) + floor * 2;
    [plan.minX + hallSpan * 0.28, plan.maxX - hallSpan * 0.28].forEach((hx, idx) => {
      const ch = (lotSeed + idx) % 4;
      addBox(roofGroup, 1.8, 0.05, 0.36, hx, cyBase + wallH - 0.24, hallMidZ, mats.ceilingStripMats[ch], false);
    });
    plan.rooms.forEach((rm, rIdx) => {
      const rx = (rm.minX + rm.maxX) * 0.5;
      const rz = (rm.minZ + rm.maxZ) * 0.5;
      const ch = (lotSeed + rIdx + 1) % 4;
      addBox(roofGroup, 1.5, 0.05, 0.32, rx, cyBase + wallH - 0.24, rz, mats.ceilingStripMats[ch], false);
      if (rIdx === 0 || rIdx === 1 || rIdx === 2 || rIdx === 3) {
        registerCeilingLight(lot, rx, cyBase + wallH - 0.45, rz, ch);
      }
    });
    const furnishBay = (room, cx, cz, bw, faceDirZ) => {
      if (room.kind === "library") {
        addBox(parent, bw, 1.75, 0.44, cx, cyBase + 0.875, cz, mats.darkBrownMat);
        for (const sy of [0.42, 0.88, 1.34]) {
          addBox(parent, bw - 0.18, 0.26, 0.32, cx, cyBase + sy, cz + faceDirZ * 0.08, mats.bookSpineMat, false);
        }
      } else if (room.kind === "clinic" || room.kind === "dorm") {
        addBox(parent, bw * 0.9, 0.42, 0.62, cx, cyBase + 0.21, cz, mats.darkBrownMat);
        addBox(parent, bw * 0.86, 0.14, 0.58, cx, cyBase + 0.48, cz, mats.bedLinenMat);
        addBox(parent, 0.42, 0.1, 0.36, cx - bw * 0.26, cyBase + 0.58, cz, mats.whiteTrimMat, false);
      } else if (room.kind === "kitchen") {
        addBox(parent, bw, 0.84, 0.56, cx, cyBase + 0.42, cz, mats.stainlessMat);
        addBox(parent, bw + 0.06, 0.06, 0.62, cx, cyBase + 0.87, cz, mats.darkSteelMat);
      } else if (room.kind === "storage") {
        addBox(parent, bw, 1.75, 0.5, cx, cyBase + 0.875, cz, mats.darkSteelMat);
        for (const bx of [-bw * 0.25, bw * 0.25]) {
          addBox(parent, 0.36, 0.28, 0.34, cx + bx, cyBase + 0.95, cz + faceDirZ * 0.08, mats.tanPierMat, false);
          addBox(parent, 0.34, 0.26, 0.32, cx + bx, cyBase + 1.45, cz + faceDirZ * 0.08, mats.creamWallMat, false);
        }
      } else if (room.kind === "lab") {
        addBox(parent, bw, 0.06, 0.58, cx, cyBase + 0.74, cz, mats.deskWoodMat);
        addBox(parent, bw - 0.12, 0.7, 0.08, cx, cyBase + 0.35, cz - faceDirZ * 0.2, mats.darkSteelMat);
        const count = bw >= 1.7 ? 2 : 1;
        for (let m = 0; m < count; m++) {
          const mx = count === 1 ? cx : cx + (m === 0 ? -bw * 0.24 : bw * 0.24);
          addBox(parent, 0.46, 0.3, 0.04, mx, cyBase + 0.98, cz, mats.pcTowerMat, false);
          const scr = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(0.4, 0.24)), mats.monitorScreenMat);
          scr.position.set(mx, cyBase + 0.98, cz + faceDirZ * 0.025);
          if (faceDirZ < 0) scr.rotation.y = Math.PI;
          parent.add(scr);
        }
      } else if (room.kind === "stage") {
        addBox(parent, bw, 0.28, 0.62, cx, cyBase + 0.14, cz, mats.darkBrownMat);
        addBox(parent, 0.62, 0.82, 0.45, cx, cyBase + 0.69, cz + faceDirZ * 0.06, mats.tanPierMat);
      } else if (room.kind === "classroom") {
        addBox(parent, bw * 0.92, 0.06, 0.52, cx, cyBase + 0.72, cz, mats.deskWoodMat);
        addBox(parent, bw * 0.86, 0.68, 0.06, cx, cyBase + 0.34, cz - faceDirZ * 0.18, mats.darkSteelMat);
        addBox(parent, 0.44, 0.42, 0.42, cx, cyBase + 0.21, cz + faceDirZ * 0.24, mats.chairTealMat);
      } else {
        addBox(parent, bw * 0.92, 0.07, 0.56, cx, cyBase + 0.74, cz, mats.deskWoodMat);
        addBox(parent, bw * 0.86, 0.7, 0.08, cx, cyBase + 0.35, cz - faceDirZ * 0.2, mats.darkBrownMat);
        addBox(parent, 0.44, 0.28, 0.04, cx, cyBase + 0.96, cz, mats.pcTowerMat, false);
      }
    };
    for (const r of plan.rooms) {
      const rw = r.maxX - r.minX;
      const rcx = (r.minX + r.maxX) * 0.5;
      const rcz = (r.minZ + r.maxZ) * 0.5;
      addBox(roofGroup, Math.min(1.8, rw * 0.45), 0.05, 0.36, rcx, cyBase + wallH - 0.24, rcz, mats.ceilingStripMat, false);
      if (r.wallEdge === "front-entry") {
        const deskW = Math.min(1.4, Math.max(0.95, rw * 0.28));
        const dcx = r.minX + 0.35 + deskW * 0.5;
        const dcz = r.minZ + 1;
        addBox(parent, deskW, 0.82, 0.64, dcx, cyBase + 0.41, dcz, mats.darkBrownMat);
        addBox(parent, deskW + 0.08, 0.06, 0.7, dcx, cyBase + 0.85, dcz, mats.deskWoodMat);
        addBox(parent, 0.42, 0.28, 0.04, dcx, cyBase + 1.05, dcz, mats.pcTowerMat, false);
        addBox(parent, 0.06, 0.85, 1.2, r.minX + 0.14, cyBase + 1.58, rcz, mats.boardCorkMat, false);
        addInteriorBloodPuddle(parent, rcx + 0.42, cyBase, rcz - 0.18, 0.62, 0.46, 0.35);
      } else if (r.wallEdge === "front-to-hall") {
        const itemW = Math.min(2.6, rw * 0.44);
        furnishBay(r, rcx, r.maxZ - 0.58, itemW, -1);
        const tableOnEast = r.id === "r1";
        const tx = tableOnEast ? r.maxX - 0.44 : r.minX + 0.44;
        addSideTableWithChair(parent, tx, cyBase, rcz - 0.15, tableOnEast ? -1 : 1, r.id === "r3");
        addInteriorBloodPuddle(
          parent,
          rcx + (r.id === "r1" ? 0.35 : -0.35),
          cyBase,
          rcz - 0.22,
          0.56,
          0.42,
          r.id === "r1" ? -0.4 : 0.6
        );
        const boardWallX = r.maxX < lot.doorX ? r.maxX - 0.14 : r.minX + 0.14;
        addBox(parent, 0.06, 0.9, 1.35, boardWallX, cyBase + 1.6, rcz, mats.boardWhiteMat, false);
      } else {
        const wingW = Math.min(2.4, rw * 0.28);
        const isStairRoom = Boolean(stairSpec && r.id === "r5");
        if (!isStairRoom) {
          furnishBay(r, r.minX + 0.45 + wingW * 0.5, r.minZ + 0.6, wingW, 1);
        }
        furnishBay(r, r.maxX - 0.45 - wingW * 0.5, r.minZ + 0.6, wingW, 1);
        if (!isStairRoom) {
          const tableOnEast = r.id === "r4";
          const tx = tableOnEast ? r.maxX - 0.46 : r.minX + 0.46;
          addSideTableWithChair(parent, tx, cyBase, rcz + 0.22, tableOnEast ? -1 : 1, r.id === "r4");
        }
        addInteriorBloodPuddle(
          parent,
          r.doorX + (r.id === "r4" ? -0.65 : 0.72),
          cyBase,
          isStairRoom ? rcz + 0.36 : rcz + 0.08,
          0.66,
          0.48,
          r.id === "r4" ? 0.5 : -0.7
        );
        addBox(
          parent,
          isStairRoom ? Math.min(1.9, rw * 0.25) : Math.min(3, rw * 0.38),
          0.95,
          0.06,
          isStairRoom ? rcx + rw * 0.22 : rcx,
          cyBase + 1.62,
          r.minZ + 0.28,
          r.kind === "office" ? mats.boardCorkMat : mats.boardWhiteMat,
          false
        );
      }
    }
    addInteriorBloodPuddle(parent, plan.minX + 2.3, cyBase, hallMidZ, 0.72, 0.44, 0.25);
    addInteriorBloodPuddle(parent, plan.maxX - 2.4, cyBase, hallMidZ + 0.12, 0.58, 0.38, -0.5);
    for (const cab of getSchoolCabinetsForLot(lot)) {
      if (cab.floor === floor) {
        addSchoolHideCabinet(parent, cab, cyBase);
      }
    }
  };
  const buildTwoStoryUpperLevel = (parent, lot, plan, roofGroup, exteriorWallMat, interiorWallMat) => {
    const stairSpec = getTwoStoryStairSpec(lot);
    if (!stairSpec) return;
    const { cyBase1, cyBase2, wallH2, stairMinX, stairMaxX, stairMinZ, stairMaxZ } = stairSpec;
    const totalW = plan.maxX - plan.minX;
    const totalD = plan.frontZ - plan.backZ;
    const cx = (plan.minX + plan.maxX) * 0.5;
    const cz = (plan.backZ + plan.frontZ) * 0.5;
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
    addBox(parent, 0.14, riseTotal - 0.24, stairD, stairMaxX - 0.05, cyBase1 + (riseTotal - 0.24) * 0.5, stairCz, interiorWallMat);
    const railLen = Math.hypot(stairRun, riseTotal);
    const rail = setShadow(new THREE5.Mesh(trackGeo(new THREE5.BoxGeometry(railLen, 0.06, 0.07)), mats.deskWoodMat));
    rail.position.set((stairMinX + stairMaxX) * 0.5, cyBase1 + riseTotal * 0.5 + 0.88, stairMaxZ - 0.04);
    rail.rotation.z = Math.atan2(riseTotal, stairRun);
    parent.add(rail);
    for (let p = 0; p <= 3; p++) {
      const t = p / 3;
      const px = stairMinX + t * stairRun;
      const py = cyBase1 + t * riseTotal;
      addBox(parent, 0.055, 0.88, 0.055, px, py + 0.44, stairMaxZ - 0.04, mats.darkSteelMat, false);
    }
    const guardH = 0.94;
    addBox(parent, stairRun + 0.14, 0.06, 0.07, (stairMinX + stairMaxX) * 0.5, cyBase2 + guardH, stairMaxZ + 0.04, mats.deskWoodMat, false);
    addBox(parent, 0.07, 0.06, stairD + 0.08, stairMinX - 0.04, cyBase2 + guardH, stairCz + 0.02, mats.deskWoodMat, false);
    for (let bx = stairMinX; bx <= stairMaxX + 0.02; bx += 0.46) {
      addBox(parent, 0.045, guardH, 0.045, Math.min(stairMaxX, bx), cyBase2 + guardH * 0.5, stairMaxZ + 0.04, mats.darkSteelMat, false);
    }
    for (let bz = stairMinZ + 0.12; bz <= stairMaxZ; bz += 0.36) {
      addBox(parent, 0.045, guardH, 0.045, stairMinX - 0.04, cyBase2 + guardH * 0.5, bz, mats.darkSteelMat, false);
    }
    addBox(roofGroup, totalW, 0.22, totalD, cx, cyBase2 + wallH2 - 0.11, cz, interiorWallMat);
    const thick = 0.28;
    const midY2 = cyBase2 + wallH2 * 0.5;
    const sillH = 0.84;
    const winH = Math.min(1.56, Math.max(1.15, wallH2 - 1.24));
    const headH = Math.max(0.2, wallH2 - (sillH + winH));
    const winCy = cyBase2 + sillH + winH * 0.5;
    const sillCy = cyBase2 + sillH * 0.5;
    const headCy = cyBase2 + sillH + winH + headH * 0.5;
    const addWindowBayFrame = (wCx, wCz, winW, axis) => {
      const cols = winW >= 2.6 ? 3 : 2;
      if (axis === "x") {
        const glass = new THREE5.Mesh(
          trackGeo(new THREE5.PlaneGeometry(winW - 0.06, winH - 0.06)),
          mats.glassMat
        );
        glass.position.set(wCx, winCy, wCz);
        parent.add(glass);
        addBox(parent, winW + 0.12, 0.07, thick + 0.08, wCx, cyBase2 + sillH + 0.02, wCz, mats.darkBrownMat, false);
        addBox(parent, winW + 0.12, 0.07, thick + 0.06, wCx, cyBase2 + sillH + winH - 0.02, wCz, mats.darkBrownMat, false);
        addBox(parent, winW - 0.04, 0.045, 0.08, wCx, winCy + 0.12, wCz, mats.darkBrownMat, false);
        for (let c = 0; c <= cols; c++) {
          const mx = wCx - winW * 0.5 + winW * c / cols;
          addBox(parent, 0.055, winH, 0.09, mx, winCy, wCz, mats.darkBrownMat, false);
        }
      } else {
        const glass = new THREE5.Mesh(
          trackGeo(new THREE5.PlaneGeometry(winW - 0.06, winH - 0.06)),
          mats.glassMat
        );
        glass.rotation.y = Math.PI * 0.5;
        glass.position.set(wCx, winCy, wCz);
        parent.add(glass);
        addBox(parent, thick + 0.08, 0.07, winW + 0.12, wCx, cyBase2 + sillH + 0.02, wCz, mats.darkBrownMat, false);
        addBox(parent, thick + 0.06, 0.07, winW + 0.12, wCx, cyBase2 + sillH + winH - 0.02, wCz, mats.darkBrownMat, false);
        addBox(parent, 0.08, 0.045, winW - 0.04, wCx, winCy + 0.12, wCz, mats.darkBrownMat, false);
        for (let c = 0; c <= cols; c++) {
          const mz = wCz - winW * 0.5 + winW * c / cols;
          addBox(parent, 0.09, winH, 0.055, wCx, winCy, mz, mats.darkBrownMat, false);
        }
      }
    };
    const buildWindowedWallX = (wallZ, windows) => {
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
        addWindowBayFrame(actualCx, wallZ, actualW, "x");
        cursor = gR;
      }
      if (plan.maxX > cursor + 0.04) {
        addBox(parent, plan.maxX - cursor, wallH2, thick, (cursor + plan.maxX) * 0.5, midY2, wallZ, exteriorWallMat);
      }
    };
    const buildWindowedWallZ = (wallX, windows) => {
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
        addWindowBayFrame(wallX, actualCz, actualW, "z");
        cursor = gR;
      }
      if (plan.frontZ > cursor + 0.04) {
        addBox(parent, thick, wallH2, plan.frontZ - cursor, wallX, midY2, (cursor + plan.frontZ) * 0.5, exteriorWallMat);
      }
    };
    const frontWins = lot.key === "cit" ? [
      { cx: -7.9, w: 2.3 },
      { cx: -4, w: 2.3 },
      { cx: 0, w: 2.4 },
      { cx: 4, w: 2.3 },
      { cx: 7.9, w: 2.3 }
    ] : lot.key === "blue-bldg" ? [
      { cx: -7.8, w: 2.3 },
      { cx: -3.9, w: 2.3 },
      { cx: 0, w: 2.4 },
      { cx: 3.9, w: 2.3 },
      { cx: 7.8, w: 2.3 }
    ] : plan.rooms.slice(0, 3).map((r) => ({
      cx: (r.minX + r.maxX) * 0.5,
      w: Math.min(3.1, Math.max(1.2, r.maxX - r.minX - 1.1))
    }));
    buildWindowedWallX(plan.frontZ - thick * 0.5, frontWins);
    const backWins = [];
    const r4 = plan.rooms[3];
    if (r4) {
      backWins.push({
        cx: (r4.minX + r4.maxX) * 0.5,
        w: Math.min(3.5, Math.max(1.3, r4.maxX - r4.minX - 1.3))
      });
    }
    const r5 = plan.rooms[4];
    if (r5) {
      const r5WinMin = Math.max(r5.minX + 0.4, stairMaxX + 0.55);
      const r5WinMax = r5.maxX - 0.55;
      if (r5WinMax - r5WinMin >= 1.15) {
        backWins.push({
          cx: (r5WinMin + r5WinMax) * 0.5,
          w: Math.min(3.2, r5WinMax - r5WinMin)
        });
      }
    }
    buildWindowedWallX(plan.backZ + thick * 0.5, backWins);
    const sideWins = [
      {
        cz: (plan.backZ + plan.hallBackZ) * 0.5,
        w: Math.min(1.65, Math.max(0.95, plan.hallBackZ - plan.backZ - 0.9))
      },
      {
        cz: (plan.hallFrontZ + plan.frontZ) * 0.5,
        w: Math.min(1.75, Math.max(0.95, plan.frontZ - plan.hallFrontZ - 0.9))
      }
    ];
    buildWindowedWallZ(plan.minX + thick * 0.5, sideWins);
    if (lot.key === "ccit") {
      addBox(parent, thick, wallH2, totalD, plan.maxX - thick * 0.5, midY2, cz, exteriorWallMat);
    } else {
      buildWindowedWallZ(plan.maxX - thick * 0.5, sideWins);
    }
    buildFiveRoomInterior(parent, lot, plan, roofGroup, cyBase2, wallH2, interiorWallMat, 1, stairSpec);
  };
  const addShrubRow = (parent, coords, withRedFlowers = false) => {
    const sGeo = trackGeo(new THREE5.IcosahedronGeometry(0.38, 1));
    const inst = new THREE5.InstancedMesh(sGeo, mats.shrubGreenMat, coords.length);
    const dummy = new THREE5.Object3D();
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
      const fGeo = trackGeo(new THREE5.BoxGeometry(0.11, 0.1, 0.11));
      const fInst = new THREE5.InstancedMesh(fGeo, mats.flowerRedMat, coords.length * 2);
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
  const addGableRoof = (parent, w, d, eaveY, rise, roofMat, gableMat) => {
    const halfRun = d * 0.5 + 0.35;
    const ang = Math.atan2(rise, halfRun);
    const slopeLen = Math.hypot(rise, halfRun) + 0.12;
    const midY = eaveY + rise * 0.5 + 0.05;
    const frontSlope = setShadow(
      new THREE5.Mesh(trackGeo(new THREE5.BoxGeometry(w + 0.6, 0.1, slopeLen)), roofMat)
    );
    frontSlope.position.set(0, midY, halfRun * 0.5);
    frontSlope.rotation.x = ang;
    parent.add(frontSlope);
    const rearSlope = setShadow(
      new THREE5.Mesh(trackGeo(new THREE5.BoxGeometry(w + 0.6, 0.1, slopeLen)), roofMat)
    );
    rearSlope.position.set(0, midY, -halfRun * 0.5);
    rearSlope.rotation.x = -ang;
    parent.add(rearSlope);
    addBox(parent, w + 0.64, 0.14, 0.32, 0, eaveY + rise + 0.04, 0, roofMat, false);
    const gShape = new THREE5.Shape();
    gShape.moveTo(-d * 0.5, 0);
    gShape.lineTo(d * 0.5, 0);
    gShape.lineTo(0, rise);
    gShape.closePath();
    const gGeo = trackGeo(new THREE5.ExtrudeGeometry(gShape, { depth: 0.24, bevelEnabled: false }));
    for (const gx of [-w * 0.5, w * 0.5 - 0.24]) {
      const gMesh = setShadow(new THREE5.Mesh(gGeo, gableMat));
      gMesh.rotation.y = Math.PI * 0.5;
      gMesh.position.set(gx, eaveY, 0);
      parent.add(gMesh);
    }
  };
  const buildCCIT = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_CCIT";
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width + 0.8, 0.22, lot.depth + 0.8, 0, 0.11, 0, mats.concreteMat, false);
    addBox(g, 3, 0.06, 3.6, lot.doorX, 0.03, lot.depth * 0.5 + 1.5, mats.concreteMat, false);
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
      skipCeiling: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.ccit, roofGroup, 0.22, 2.95, mats.creamWallMat, 0, stairSpec);
    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS.ccit, roofGroup, mats.tanPierMat, mats.creamWallMat);
    addBox(roofGroup, 14, 0.72, 8.2, -2.5, 6.26, -0.35, mats.creamWallMat);
    addBox(roofGroup, 13.8, 0.16, 8.26, -2.5, 5.92, -0.35, mats.darkBrownMat, false);
    addBox(roofGroup, 14.1, 0.14, 8.3, -2.5, 6.66, -0.35, mats.darkBrownMat, false);
    addEntranceDoorPortal(g, lot.doorX, 0.22, frontZ1 + 0.12, 2.5, 2.4, mats.darkBrownMat, "glass");
    addBox(g, 12.8, 0.48, 0.3, -2.5, 3.18, 3.45, mats.creamWallMat);
    for (const wx of [-6.4, -2.5, 1.4]) {
      if (Math.abs(wx - lot.doorX) > 0.2) {
        addWindowGrid(g, wx, 1.7, 3.43, 3.3, 2.35, 3, 2, mats.darkBrownMat);
      }
      addRearWindowGrid(g, wx, 1.7, -4.23, 3, 1.85, 3, 2, mats.darkBrownMat);
      addBox(g, 3.45, 0.12, 0.65, wx, 2.86, 3.65, mats.darkBrownMat);
    }
    addBox(g, 4.9, 3, 8.6, 6.65, 1.72, 0.15, mats.tanPierMat);
    addBox(roofGroup, 4.9, 4.2, 8.6, 6.65, 5.32, 0.15, mats.tanPierMat);
    addBox(roofGroup, 5.05, 0.16, 8.75, 6.65, 5.92, 0.15, mats.darkBrownMat, false);
    const crest = new THREE5.Mesh(trackGeo(new THREE5.CircleGeometry(0.68, 22)), mats.crestDiscMat);
    crest.position.set(6.65, 4.92, 4.48);
    roofGroup.add(crest);
    const sign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(3.8, 1.45)), mats.ccitSignMat);
    sign.position.set(6.65, 3.35, 4.48);
    roofGroup.add(sign);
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
  const buildFoodtech = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_Foodtech";
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.24, lot.depth, 0, 0.12, 0, mats.concreteMat, false);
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
      skipDefaultDesk: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.foodtech, roofGroup, 0.24, 3.6, mats.creamWallMat);
    addBox(g, 4.8, 3.6, 5.2, -7.8, 2.04, -1.6, mats.creamWallMat);
    addBox(roofGroup, 20.8, 0.18, 8, 0, 3.92, -0.35, mats.tealRoofMat, false);
    addBox(roofGroup, 21, 0.14, 8.15, 0, 4.05, -0.35, mats.darkBrownMat, false);
    addBox(g, 5.1, 0.12, 3.4, -7.8, 3.18, 2.4, mats.darkSteelMat);
    for (const px of [-10.15, -7.8, -5.45]) {
      addBox(g, 0.1, 2.95, 0.1, px, 1.72, 3.85, mats.darkSteelMat);
    }
    for (const ry of [0.65, 1.05]) {
      addBox(g, 4.9, 0.04, 0.04, -7.8, ry, 3.85, mats.darkSteelMat, false);
    }
    addClosedDoorUnit(g, -7.8, 0.24, 1.02, 1.05, 2.18, mats.darkBrownMat);
    for (const px of [-5.25, 2.45, 9.65]) {
      addBox(g, 0.72, 4.15, 0.9, px, 2.15, 3.72, mats.darkBrownMat);
      addBox(g, 1.15, 0.52, 0.92, px - 0.22, 4, 3.72, mats.darkBrownMat);
    }
    const ringBacking = setShadow(
      new THREE5.Mesh(trackGeo(new THREE5.CylinderGeometry(2.05, 2.05, 0.24, 28)), mats.creamWallMat)
    );
    ringBacking.rotation.x = Math.PI * 0.5;
    ringBacking.position.set(4.5, 2.55, 3.55);
    g.add(ringBacking);
    const medFace = new THREE5.Mesh(trackGeo(new THREE5.CircleGeometry(2.02, 28)), mats.foodMedallionMat);
    medFace.position.set(4.5, 2.55, 3.69);
    g.add(medFace);
    for (let i = 0; i < 6; i++) {
      addBox(g, 0.9, 0.12, 0.24, -2.8, 0.9 + i * 0.34, 3.45, mats.creamWallMat, false);
    }
    addWindowGrid(g, -0.3, 2.35, 3.45, 2.5, 1.1, 4, 2, mats.darkBrownMat);
    for (const rwx of [-2.8, 2.4, 7.2]) {
      addRearWindowGrid(g, rwx, 2, -4.23, 2.6, 1.35, 3, 2, mats.darkBrownMat);
    }
    addEntranceDoorPortal(g, lot.doorX, 0.24, frontZ + 0.1, 2.5, 2.35, mats.darkBrownMat, "glass");
    addBoardedPlanks(g, -0.3, 2.35, 3.46, 2.4, 1.05);
    addEerieWindowPane(g, -2.8, 2, -4.24, 2.4, 1.2, Math.PI);
    addCreepingVines(g, -5.25, 0.24, 4.18, 3.9, 1);
    addCreepingVines(g, 9.65, 0.24, 4.18, 3.7, -1);
    addRustedSideBarrel(g, -10.1, 2.2, -0.06);
    return g;
  };
  const buildFunctionHall = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_FunctionHall";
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
      skipCeiling: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS["function-hall"], roofGroup, 0.24, 3.2, mats.creamWallMat, 0, stairSpec);
    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS["function-hall"], roofGroup, mats.creamWallMat, mats.creamWallMat);
    addGableRoof(roofGroup, 18.2, 8.4, 6.42, 1.45, mats.redRoofMat, mats.creamWallMat);
    addBox(g, 6.2, 0.78, 2.3, 0, 3.42, 3.6, mats.darkBrownMat);
    for (const px of [-2.4, 2.4]) {
      addBox(g, 0.48, 3.15, 0.48, px, 1.75, 4.15, mats.whiteTrimMat);
      addBox(g, 0.62, 0.45, 0.62, px, 0.42, 4.15, mats.darkBrownMat);
    }
    const sign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(5.6, 0.68)), mats.functionHallSignMat);
    sign.position.set(0, 3.42, 4.78);
    g.add(sign);
    addEntranceDoorPortal(g, 0, 0.24, frontZ + 0.12, 2.5, 2.4, mats.darkBrownMat, "glass");
    for (const px of [-8.2, -4.6, 4.6, 8.2]) {
      addBox(g, 0.44, 6, 0.34, px, 3.24, 3.26, mats.terracottaBandMat);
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
        [7.2, 4.1, 0.92]
      ],
      true
    );
    addBoardedPlanks(g, -6.4, 1.78, 3.27, 2, 1.65);
    addBoardedPlanks(g, 6.4, 1.78, 3.27, 2, 1.65);
    addEerieWindowPane(g, -3.5, 1.78, 3.24, 2, 1.65);
    addCreepingVines(g, -8.2, 0.24, 3.44, 5.4, 1);
    addCreepingVines(g, 8.2, 0.24, 3.44, 5.4, -1);
    return g;
  };
  const buildEngineering = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_Engineering";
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
      skipDefaultDesk: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.engineering, roofGroup, 0.22, 2.95, mats.creamWallMat);
    addBox(roofGroup, 21.8, 1.05, 7.8, 0, 3.65, -0.25, mats.darkBrownMat);
    addBox(roofGroup, 22, 0.14, 7.95, 0, 4.22, -0.25, mats.whiteTrimMat, false);
    const engSign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(6.2, 0.86)), mats.engSignMat);
    engSign.position.set(6.4, 3.68, 3.68);
    roofGroup.add(engSign);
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
    for (const bx of [-8.6, -5.8, -3]) {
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
    addEntranceDoorPortal(g, lot.doorX, 0.22, frontZ + 0.1, 2.4, 2.35, mats.darkBrownMat, "glass");
    addWindowGrid(g, 9.2, 1.48, 3.48, 2.4, 1.9, 3, 2, mats.darkBrownMat);
    addBox(g, 0.45, 0.35, 0.45, 10.2, 0.18, 4.5, mats.concreteMat);
    const pole = setShadow(
      new THREE5.Mesh(trackGeo(new THREE5.CylinderGeometry(0.035, 0.055, 6.2, 8)), mats.flagPoleMat)
    );
    pole.position.set(10.2, 3.45, 4.5);
    pole.rotation.z = 0.06;
    g.add(pole);
    addBoardedPlanks(g, -8.6, 1.45, 3.49, 1.8, 2);
    addBoardedPlanks(g, 9.2, 1.48, 3.49, 2.2, 1.8);
    addEerieWindowPane(g, -3, 1.45, 3.46, 1.7, 2);
    addCreepingVines(g, -0.75, 0.22, 4.3, 3.7, -1);
    addCreepingVines(g, -10.5, 0.22, 3.52, 3.4, 1);
    return g;
  };
  const buildGeneralLibrary = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_GeneralLibrary";
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.24, lot.depth, 0, 0.12, 0, mats.concreteMat, false);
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
      skipDefaultDesk: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.library, roofGroup, 0.24, 3.35, mats.creamWallMat);
    addBox(g, 2.45, 3.75, 0.65, -2.65, 2.12, 3.6, mats.whiteTrimMat);
    addBox(g, 2.45, 3.75, 0.65, 2.65, 2.12, 3.6, mats.whiteTrimMat);
    addBox(g, 7.8, 1.25, 0.65, 0, 3.38, 3.6, mats.whiteTrimMat);
    addBox(roofGroup, 22.8, 0.55, 8.4, 0, 3.92, -0.3, mats.whiteTrimMat);
    const sign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(7.2, 0.92)), mats.libSignMat);
    sign.position.set(0, 4.02, 3.94);
    g.add(sign);
    for (let l = 0; l < 4; l++) {
      addBox(g, 4.6, 0.06, 0.08, 0, 3.16 + l * 0.1, 3.94, mats.darkBrownMat, false);
    }
    addBox(g, 0.42, 1.9, 0.12, -1.62, 1.35, 3.96, mats.darkBrownMat, false);
    addBox(g, 6.4, 0.16, 1.5, 0, 0.08, 4.35, mats.whiteTrimMat, false);
    addBox(g, 5.8, 0.16, 1, 0, 0.24, 3.95, mats.whiteTrimMat, false);
    addEntranceDoorPortal(g, 0, 0.24, 3.68, 2.6, 2.4, mats.darkBrownMat, "glass");
    addWindowGrid(g, -7.2, 1.68, 3.48, 6.2, 2.45, 5, 3, mats.darkBrownMat);
    addWindowGrid(g, 7.2, 1.68, 3.48, 6.2, 2.45, 5, 3, mats.darkBrownMat);
    for (const rwx of [-7, 0, 7]) {
      addRearWindowGrid(g, rwx, 1.75, -4.38, 4.4, 1.65, 4, 2, mats.darkBrownMat);
    }
    for (let i = 0; i < 6; i++) {
      const lx = -4.2 - i * 1.15;
      const rx = 4.2 + i * 1.15;
      const h = 3.15 + i * 0.24;
      const zProj = 0.65 + i * 0.18;
      for (const px of [lx, rx]) {
        const vPost = setShadow(
          new THREE5.Mesh(trackGeo(new THREE5.BoxGeometry(0.24, h, 0.28)), mats.darkBrownMat)
        );
        vPost.position.set(px, h * 0.5, 3.45 + zProj);
        g.add(vPost);
        addBox(g, 0.24, 0.28, zProj + 0.5, px, h - 0.12, 3.45 + zProj * 0.5 - 0.1, mats.darkBrownMat);
      }
    }
    addBoardedPlanks(g, -7.2, 1.68, 3.49, 3, 2.2);
    addBoardedPlanks(g, 7.2, 1.68, 3.49, 3, 2.2);
    addEerieWindowPane(g, 6.4, 1.68, 3.46, 3, 2.2);
    addCreepingVines(g, -10.8, 0.24, 3.48, 3.6, 1);
    addCreepingVines(g, 10.8, 0.24, 3.48, 3.6, -1);
    return g;
  };
  const buildOldLibrary = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_OldLibrary";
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
      skipCeiling: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS["old-library"], roofGroup, 0.22, 3.1, mats.creamWallMat, 0, stairSpec);
    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS["old-library"], roofGroup, mats.creamWallMat, mats.creamWallMat);
    addBox(roofGroup, 19.2, 0.35, 8, 0, 6.26, -0.3, mats.whiteTrimMat);
    addGableRoof(roofGroup, 19.4, 8, 6.45, 1.15, mats.tealRoofMat, mats.whiteTrimMat);
    const canopy = setShadow(
      new THREE5.Mesh(trackGeo(new THREE5.BoxGeometry(6.8, 0.16, 2.8)), mats.tealRoofMat)
    );
    canopy.position.set(0, 2.95, 3.45);
    canopy.rotation.x = 0.14;
    g.add(canopy);
    addBox(g, 5.4, 0.62, 0.14, 0, 3.24, 4.78, mats.darkBrownMat);
    const oldSign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(5.2, 0.56)), mats.oldLibSignMat);
    oldSign.position.set(0, 3.24, 4.86);
    g.add(oldSign);
    for (const dir of [-1, 1]) {
      const aStrut = setShadow(
        new THREE5.Mesh(trackGeo(new THREE5.BoxGeometry(0.36, 3.25, 0.4)), mats.whiteTrimMat)
      );
      aStrut.position.set(dir * 2.15, 1.56, 3.9);
      aStrut.rotation.z = dir * 0.36;
      g.add(aStrut);
    }
    addBox(g, 3.6, 0.14, 1.4, 0, 0.14, 3.9, mats.whiteTrimMat, false);
    addEntranceDoorPortal(g, 0, 0.22, frontZ + 0.12, 2.5, 2.35, mats.darkBrownMat, "glass");
    for (const sx of [-5.8, 5.8]) {
      addWindowGrid(g, sx, 1.75, 3.25, 4.6, 2.35, 5, 4, mats.darkBrownMat);
      addRearWindowGrid(g, sx, 1.75, -4.08, 4.2, 1.7, 4, 2, mats.darkBrownMat);
      addBox(g, 4.2, 0.62, 1.15, sx, 0.31, 3.9, mats.whiteTrimMat);
      addShrubRow(
        g,
        [
          [sx - 1.3, 3.9, 0.72],
          [sx, 3.9, 0.78],
          [sx + 1.3, 3.9, 0.72]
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
  const buildYellowBuilding = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_Yellow";
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.22, lot.depth, 0, 0.11, 0, mats.concreteMat, false);
    const stairSpec = getTwoStoryStairSpec(lot);
    const frontZ1 = addHollowHall(g, {
      w: 20.6,
      h: 3,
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
      skipCeiling: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS["yellow-bldg"], roofGroup, 0.22, 3, mats.creamWallMat, 0, stairSpec);
    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS["yellow-bldg"], roofGroup, mats.yellowWallMat, mats.creamWallMat);
    addBox(roofGroup, 21.2, 0.34, 8.2, 0, 6.38, 0.15, mats.darkBrownMat);
    addBox(g, 20.8, 0.22, 1.6, 0, 3.22, 3.35, mats.darkBrownMat);
    addBox(g, 20.8, 0.88, 0.18, 0, 3.72, 4.05, mats.darkBrownMat);
    addBox(g, 20.8, 0.12, 0.18, 0, 4.3, 4.05, mats.darkBrownMat, false);
    for (let x = -10; x <= 10; x += 1) {
      addBox(g, 0.18, 0.18, 0.18, x, 4.18, 4.05, mats.darkBrownMat, false);
    }
    const ySign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(4.8, 0.72)), mats.yellowBldgSignMat);
    ySign.position.set(0, 3.72, 4.16);
    g.add(ySign);
    for (const bx of [-7.5, -2.5, 2.5, 7.5]) {
      const doorPosX = bx - 1.25;
      if (Math.abs(doorPosX - lot.doorX) < 0.2) {
        addEntranceDoorPortal(g, lot.doorX, 0.22, frontZ1 + 0.1, 2.1, 2.28, mats.darkBrownMat, "wood");
      } else {
        addClosedDoorUnit(g, doorPosX, 0.22, 2.94, 0.96, 2.15, mats.darkBrownMat);
      }
      addWindowGrid(g, bx + 0.55, 1.55, 2.94, 2, 1.35, 3, 2, mats.darkBrownMat);
      addRearWindowGrid(g, bx, 1.55, -3.93, 2.4, 1.35, 3, 2, mats.darkBrownMat);
    }
    addBox(g, 1.1, 1.05, 0.08, -5, 1.45, 2.96, mats.boardWhiteMat, false);
    addBox(g, 1.35, 1.05, 0.08, 4.75, 1.45, 2.96, mats.boardCorkMat, false);
    addBoardedPlanks(g, -6.95, 1.55, 2.95, 1.9, 1.3);
    addCreepingVines(g, -10.1, 0.22, 2.95, 5.4, 1);
    return g;
  };
  const buildCIT = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_CIT";
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.22, lot.depth, 0, 0.11, 0, mats.concreteMat, false);
    const stairSpec = getTwoStoryStairSpec(lot);
    const frontZ1 = addHollowHall(g, {
      w: 19.6,
      h: 3,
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
      skipCeiling: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.cit, roofGroup, 0.22, 3, mats.creamWallMat, 0, stairSpec);
    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS.cit, roofGroup, mats.tanPierMat, mats.creamWallMat);
    addBox(roofGroup, 20.6, 0.34, 8.8, 0, 6.4, 0.15, mats.whiteTrimMat);
    addBox(g, 12.8, 1.08, 0.9, 0, 3.55, 3.72, mats.brickBandMat);
    addBox(g, 12.9, 0.16, 0.96, 0, 4.12, 3.72, mats.creamWallMat, false);
    addBox(g, 12.9, 0.18, 0.96, 0, 2.96, 3.72, mats.creamWallMat, false);
    const citSign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(5.8, 0.72)), mats.citSignMat);
    citSign.position.set(0, 3.56, 4.22);
    g.add(citSign);
    for (const px of [-6, -2, 2, 6]) {
      addBox(g, 0.44, 3, 0.48, px, 1.72, 3.76, mats.creamWallMat);
      addBox(g, 0.44, 3, 0.48, px, 4.72, 3.76, mats.creamWallMat);
    }
    addEntranceDoorPortal(g, 0, 0.22, frontZ1 + 0.12, 2.5, 2.38, mats.darkBrownMat, "glass");
    for (const wx of [-4, 4]) {
      addWindowGrid(g, wx, 1.6, 3.38, 2.9, 2, 3, 2, mats.darkBrownMat);
      addRearWindowGrid(g, wx, 1.6, -4.08, 3, 1.65, 3, 2, mats.darkBrownMat);
    }
    for (const sx of [-8, 8]) {
      addBox(g, 3.4, 3.2, 0.5, sx, 1.8, 3.78, mats.darkBrownMat);
      addBox(g, 3.45, 0.12, 0.54, sx, 1.35, 3.78, mats.whiteTrimMat, false);
      addBox(g, 3.45, 0.12, 0.54, sx, 2.25, 3.78, mats.whiteTrimMat, false);
    }
    addFrontPicketFence(g, lot.width - 0.1, lot.depth * 0.5 + 1, 2.6, 0);
    addBoardedPlanks(g, -4, 1.6, 3.39, 2.7, 1.85);
    addCreepingVines(g, -9.6, 0.22, 3.75, 5.6, 1);
    addCreepingVines(g, 9.6, 0.22, 3.75, 5.6, -1);
    return g;
  };
  const buildScienceLab = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_ScienceLab";
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.22, lot.depth, 0, 0.11, 0, mats.concreteMat, false);
    const stairSpec = getTwoStoryStairSpec(lot);
    const frontZ1 = addHollowHall(g, {
      w: 16.4,
      h: 3,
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
      skipCeiling: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.sciencelab, roofGroup, 0.22, 3, mats.creamWallMat, 0, stairSpec);
    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS.sciencelab, roofGroup, mats.yellowWallMat, mats.creamWallMat);
    addGableRoof(roofGroup, 19.8, 8.2, 6.24, 1.55, mats.slateRoofMat, mats.creamWallMat);
    addBox(g, 16.6, 0.92, 0.22, 0, 3.78, 3.88, mats.creamWallMat);
    addBox(g, 16.8, 0.56, 0.92, 0, 3.05, 3.55, mats.darkBrownMat);
    const sciSign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(5.6, 0.5)), mats.sciSignMat);
    sciSign.position.set(0, 3.05, 4.02);
    g.add(sciSign);
    addEntranceDoorPortal(g, 0, 0.22, frontZ1 + 0.12, 2.5, 2.38, mats.darkBrownMat, "glass");
    for (const wx of [-5.2, 5.2]) {
      addWindowGrid(g, wx, 1.55, 3.18, 3.4, 1.85, 4, 2, mats.darkBrownMat);
      addRearWindowGrid(g, wx, 1.55, -4.08, 3.4, 1.65, 4, 2, mats.darkBrownMat);
    }
    for (const dir of [-1, 1]) {
      const stairX = dir * 9.05;
      addBox(g, 1.7, 3.3, 1.65, stairX, 1.65, 3.18, mats.yellowWallMat);
      const ramp = setShadow(
        new THREE5.Mesh(trackGeo(new THREE5.BoxGeometry(2.6, 0.35, 1.2)), mats.creamWallMat)
      );
      ramp.position.set(dir * 9, 1.65, 3.3);
      ramp.rotation.z = dir * -0.82;
      g.add(ramp);
    }
    for (const px of [-2.85, 2.85]) {
      const planter = setShadow(
        new THREE5.Mesh(trackGeo(new THREE5.CylinderGeometry(0.75, 0.85, 0.42, 14)), mats.darkBrownMat)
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
  const buildRegistrar = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_Registrar";
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.2, lot.depth, 0, 0.1, 0, mats.concreteMat, false);
    const frontZ = addHollowHall(g, {
      w: 23.6,
      h: 3.1,
      d: 7,
      cx: 0,
      cyBase: 0.2,
      cz: -0.5,
      wallMat: mats.yellowWallMat,
      doorX: lot.doorX,
      doorW: 2.5,
      doorH: 2.35,
      ceilingMat: mats.creamWallMat,
      ceilingParent: roofGroup,
      skipDefaultDesk: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.registrar, roofGroup, 0.2, 3.1, mats.creamWallMat);
    addGableRoof(roofGroup, 24, 8.6, 3.3, 1.25, mats.redRoofMat, mats.creamWallMat);
    addBox(g, 5.4, 0.84, 1.9, 0, 3.24, 3.45, mats.creamWallMat);
    for (const px of [-2.05, 2.05]) {
      addBox(g, 0.56, 1.35, 0.56, px, 0.78, 3.9, mats.darkBrownMat);
      addBox(g, 0.46, 1.5, 0.46, px, 2.2, 3.9, mats.creamWallMat);
    }
    const regSign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(4.9, 0.66)), mats.registrarSignMat);
    regSign.position.set(0, 3.24, 4.42);
    g.add(regSign);
    const crest = new THREE5.Mesh(trackGeo(new THREE5.CircleGeometry(0.42, 20)), mats.crestDiscMat);
    crest.position.set(0, 4.02, 4.42);
    roofGroup.add(crest);
    addEntranceDoorPortal(g, 0, 0.2, frontZ + 0.12, 2.5, 2.35, mats.darkBrownMat, "glass");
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
    const chairXs = [];
    for (let x = -11; x <= -3.6; x += 0.75) chairXs.push(x);
    for (let x = 3.6; x <= 11; x += 0.75) chairXs.push(x);
    const chairGeo = trackGeo(new THREE5.BoxGeometry(0.48, 0.52, 0.45));
    const chairInst = new THREE5.InstancedMesh(chairGeo, mats.chairTealMat, chairXs.length);
    const dummy = new THREE5.Object3D();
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
  const buildBlueBuilding = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_Blue";
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.24, lot.depth, 0, 0.12, 0, mats.concreteMat, false);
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
      skipCeiling: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS["blue-bldg"], roofGroup, 0.24, 2.95, mats.creamWallMat, 0, stairSpec);
    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS["blue-bldg"], roofGroup, mats.creamWallMat, mats.creamWallMat);
    addGableRoof(roofGroup, 21, 8.6, 6.15, 1.45, mats.tealRoofMat, mats.creamWallMat);
    addBox(g, 20.7, 0.78, 0.7, 0, 3.12, 3.45, mats.terracottaBandMat);
    addBox(g, 20.7, 0.24, 0.75, 0, 3.62, 3.45, mats.creamWallMat);
    const canopy = setShadow(
      new THREE5.Mesh(trackGeo(new THREE5.BoxGeometry(6.8, 0.14, 2.3)), mats.tealRoofMat)
    );
    canopy.position.set(0, 2.88, 4.15);
    canopy.rotation.x = 0.22;
    g.add(canopy);
    addBox(g, 6.8, 0.35, 1.3, 0, 3.05, 3.85, mats.darkBrownMat);
    const blueSign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(5.2, 0.62)), mats.blueBldgSignMat);
    blueSign.position.set(0, 3.12, 4.52);
    g.add(blueSign);
    const spandrelGeo = trackGeo(new THREE5.BoxGeometry(0.95, 0.45, 0.28));
    for (const bx of [-7.8, -3.9, 0, 3.9, 7.8]) {
      addBox(g, 0.56, 2.95, 0.58, bx - 1.9, 1.7, 3.55, mats.creamWallMat);
      addBox(g, 0.56, 2.95, 0.58, bx - 1.9, 4.66, 3.55, mats.creamWallMat);
      if (bx === 0) {
        addEntranceDoorPortal(g, 0, 0.24, frontZ1 + 0.12, 2.5, 2.38, mats.darkBrownMat, "glass");
      } else {
        addWindowGrid(g, bx, 1.55, 3.18, 2.8, 1.9, 3, 2, mats.darkBrownMat);
        addRearWindowGrid(g, bx, 1.55, -4.08, 2.6, 1.65, 3, 2, mats.darkBrownMat);
      }
      const archL = setShadow(new THREE5.Mesh(spandrelGeo, mats.creamWallMat));
      archL.position.set(bx - 1.25, 5.82, 3.55);
      archL.rotation.z = 0.42;
      g.add(archL);
      const archR = setShadow(new THREE5.Mesh(spandrelGeo, mats.creamWallMat));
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
  const buildAnnex = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_Annex";
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.24, lot.depth, 0, 0.12, 0, mats.concreteMat, false);
    const frontZ = addHollowHall(g, {
      w: 15,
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
      skipDefaultDesk: true
    });
    addHollowHall(g, {
      w: 7.4,
      h: 3.95,
      d: 7,
      cx: -7.6,
      cyBase: 0.24,
      cz: -0.6,
      wallMat: mats.creamWallMat,
      openFront: false,
      openEast: true,
      ceilingParent: roofGroup,
      skipDefaultDesk: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.annex, roofGroup, 0.24, 3.45, mats.creamWallMat);
    addBox(roofGroup, 15.2, 0.2, 1.9, 3.6, 3.22, 3.15, mats.yellowWallMat);
    addBox(g, 15.3, 0.36, 0.42, 3.6, 3.14, 3.92, mats.darkBrownMat);
    addBox(g, 15.3, 0.56, 0.38, 3.6, 3.6, 3.9, mats.yellowWallMat);
    addBox(g, 15.36, 0.1, 0.44, 3.6, 3.92, 3.9, mats.darkBrownMat, false);
    for (const cx of [-3.5, -0.05, 3.4, 6.85, 10.4]) {
      addBox(g, 0.36, 3.02, 0.36, cx, 1.62, 3.85, mats.darkBrownMat);
    }
    addEntranceDoorPortal(g, lot.doorX, 0.24, frontZ + 0.12, 2.2, 2.35, mats.darkBrownMat, "wood");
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
    const sign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(3.4, 0.46)), mats.annexSignMat);
    sign.position.set(3.4, 3.6, 4.11);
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
        [6, 4.3, 1],
        [7.4, 4.32, 0.92],
        [8.8, 4.3, 1.02],
        [10.2, 4.28, 0.98]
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
  const buildStudentCenter = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_StudentCenter";
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.24, lot.depth, 0, 0.12, 0, mats.concreteMat, false);
    const frontZ = addHollowHall(g, {
      w: 17.2,
      h: 3.35,
      d: 7,
      cx: 0,
      cyBase: 0.24,
      cz: -0.45,
      wallMat: mats.creamWallMat,
      doorX: lot.doorX,
      doorW: 2.5,
      doorH: 2.38,
      ceilingMat: mats.whiteTrimMat,
      ceilingParent: roofGroup,
      skipDefaultDesk: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS["student-center"], roofGroup, 0.24, 3.35, mats.creamWallMat);
    addGableRoof(roofGroup, 18.2, 8.2, 3.65, 1.35, mats.tealRoofMat, mats.creamWallMat);
    addBox(g, 6, 0.68, 2.1, 0, 3.2, 3.55, mats.darkBrownMat);
    for (const px of [-2.3, 2.3]) {
      addBox(g, 0.42, 3.05, 0.42, px, 1.72, 4.1, mats.whiteTrimMat);
    }
    const sign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(5.2, 0.68)), mats.studentCenterSignMat);
    sign.position.set(0, 3.2, 4.62);
    g.add(sign);
    addEntranceDoorPortal(g, 0, 0.24, frontZ + 0.12, 2.5, 2.38, mats.darkBrownMat, "glass");
    for (const wx of [-5.8, -3.2, 3.2, 5.8]) {
      addWindowGrid(g, wx, 1.68, frontZ + 0.16, 2.1, 1.65, 3, 2, mats.darkBrownMat);
      addRearWindowGrid(g, wx, 1.68, -4, 2.1, 1.5, 3, 2, mats.darkBrownMat);
    }
    addShrubRow(
      g,
      [
        [-6.6, 4, 0.9],
        [-4.5, 4, 0.88],
        [4.5, 4, 0.88],
        [6.6, 4, 0.9]
      ],
      true
    );
    addBoardedPlanks(g, -5.8, 1.68, frontZ + 0.17, 2, 1.55);
    addEerieWindowPane(g, 5.8, 1.68, frontZ + 0.14, 2, 1.55);
    addCreepingVines(g, -8.4, 0.24, 3.2, 3.2, 1);
    return g;
  };
  const buildABE = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_ABE";
    const roofGroup = makeRoofGroup(g);
    addBox(g, lot.width, 0.24, lot.depth, 0, 0.12, 0, mats.concreteMat, false);
    const stairSpec = getTwoStoryStairSpec(lot);
    const frontZ = addHollowHall(g, {
      w: 18.6,
      h: 3.2,
      d: 7,
      cx: 0,
      cyBase: 0.24,
      cz: -0.45,
      wallMat: mats.creamWallMat,
      doorX: lot.doorX,
      doorW: 2.5,
      doorH: 2.38,
      ceilingParent: roofGroup,
      skipDefaultDesk: true,
      skipCeiling: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.abe, roofGroup, 0.24, 3.2, mats.creamWallMat, 0, stairSpec);
    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS.abe, roofGroup, mats.creamWallMat, mats.creamWallMat);
    addGableRoof(roofGroup, 19, 8.2, 6.4, 1.45, mats.tealRoofMat, mats.creamWallMat);
    addBox(g, 18.8, 0.56, 1.45, 0, 3.22, 3.45, mats.darkBrownMat);
    const sign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(5.8, 0.85)), mats.abeSignMat);
    sign.position.set(0, 3.6, 4.18);
    g.add(sign);
    for (const px of [-8.6, -4.4, -1.8, 1.8, 4.4, 8.6]) {
      addBox(g, 0.36, 3.15, 0.36, px, 1.72, 3.85, mats.tanPierMat);
      addBox(g, 0.36, 2.85, 0.36, px, 4.85, 3.85, mats.tanPierMat);
    }
    addEntranceDoorPortal(g, 0, 0.24, frontZ + 0.12, 2.5, 2.38, mats.darkBrownMat, "glass");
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
        [7.2, 4.15, 0.9]
      ],
      true
    );
    addBoardedPlanks(g, -6.4, 1.68, frontZ + 0.17, 2.1, 1.55);
    addEerieWindowPane(g, 6.4, 1.68, frontZ + 0.14, 2.1, 1.55);
    addCreepingVines(g, -8.6, 0.24, 4.03, 5.4, 1);
    addCreepingVines(g, 8.6, 0.24, 4.03, 5.4, -1);
    return g;
  };
  const buildComputerLab = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_ComputerLab";
    const roofGroup = makeRoofGroup(g);
    const cl = COMPUTER_LAB_LAYOUT;
    const hallW = cl.maxX - cl.minX;
    const hallD = cl.frontZ - cl.backZ;
    const hallCz = (cl.backZ + cl.frontZ) * 0.5;
    const wallH = 3.35;
    const cyBase = 0.22;
    addBox(g, lot.width, 0.22, lot.depth, 0, 0.11, 0, mats.concreteMat, false);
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
      skipDefaultDesk: true
    });
    addBox(roofGroup, 11.4, 0.88, 4.4, 0, 3.98, -0.8, mats.creamWallMat);
    addBox(roofGroup, 11.8, 0.14, 4.7, 0, 4.46, -0.8, mats.darkBrownMat, false);
    addBox(g, 28, 0.38, 1.85, 0, 3.55, cl.frontZ + 0.9, mats.darkBrownMat);
    addBox(g, 6.2, 0.46, 2.2, 0, 3.5, cl.frontZ + 1.15, mats.darkBrownMat);
    const sign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(5.6, 0.78)), mats.compLabSignMat);
    sign.position.set(0, 4.18, cl.frontZ + 2.28);
    g.add(sign);
    addBox(g, 5.8, 0.84, 0.14, 0, 4.18, cl.frontZ + 2.19, mats.darkBrownMat);
    for (const sy of [2.8, 3.03, 3.25]) {
      addBox(g, 27.2, 0.08, 0.1, 0, sy, frontZ + 0.15, mats.darkBrownMat, false);
    }
    addEntranceDoorPortal(g, 0, cyBase, frontZ + 0.12, cl.doors.mainW, 2.38, mats.darkBrownMat, "glass");
    for (const sx of [-1.85, 1.85]) {
      const stonePier = setShadow(
        new THREE5.Mesh(trackGeo(new THREE5.BoxGeometry(0.48, 3.4, 0.56)), mats.stonePierMat)
      );
      stonePier.position.set(sx, 1.85, cl.frontZ + 1.48);
      stonePier.rotation.z = sx < 0 ? -0.1 : 0.1;
      g.add(stonePier);
    }
    const addVStrut = (xBottom, xTop) => {
      const dx = xTop - xBottom;
      const dy = 3.25;
      const len = Math.hypot(dx, dy);
      const strut = setShadow(
        new THREE5.Mesh(trackGeo(new THREE5.BoxGeometry(0.32, len, 0.36)), mats.darkBrownMat)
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
      [13.1, 11.5]
    ]) {
      addVStrut(xb, xt);
    }
    for (const wx of [-11.3, -7.3, 7.3, 11.3]) {
      addWindowGrid(g, wx, 1.5, frontZ + 0.16, 2.8, 1.9, 3, 2, mats.darkBrownMat);
    }
    addShrubRow(
      g,
      [
        [-12.2, cl.frontZ + 2.05, 0.92],
        [-9.4, cl.frontZ + 2.05, 1.02],
        [-6.6, cl.frontZ + 2.05, 0.95],
        [-4, cl.frontZ + 2.05, 0.9],
        [4, cl.frontZ + 2.05, 0.9],
        [6.6, cl.frontZ + 2.05, 0.95],
        [9.4, cl.frontZ + 2.05, 1.02],
        [12.2, cl.frontZ + 2.05, 0.92]
      ],
      true
    );
    addBoardedPlanks(g, -11.3, 1.5, frontZ + 0.17, 2.6, 1.75);
    addBoardedPlanks(g, 11.3, 1.5, frontZ + 0.17, 2.6, 1.75);
    addEerieWindowPane(g, -7.3, 1.5, frontZ + 0.14, 2.6, 1.75);
    addCreepingVines(g, -13.1, 0.22, cl.frontZ + 1.55, 3.2, 1);
    addCreepingVines(g, 13.1, 0.22, cl.frontZ + 1.55, 3.2, -1);
    const addPartitionWithOpenings = (z, minX, maxX, openings) => {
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
        addBox(g, 0.1, op.h, 0.28, gL + 0.04, cyBase + op.h * 0.5, z, mats.darkBrownMat, false);
        addBox(g, 0.1, op.h, 0.28, gR - 0.04, cyBase + op.h * 0.5, z, mats.darkBrownMat, false);
        addBox(g, op.w + 0.12, 0.1, 0.28, op.cx, cyBase + op.h + 0.05, z, mats.darkBrownMat, false);
        cursor = Math.max(cursor, gR);
      }
      if (maxX > cursor + 0.08) {
        addBox(g, maxX - cursor, wallH, thick, (cursor + maxX) * 0.5, midY, z, mats.creamWallMat);
      }
    };
    addPartitionWithOpenings(cl.hallFrontZ, cl.minX + 0.28, cl.maxX - 0.28, [
      { cx: cl.doors.lab1X, w: cl.doors.frontLabW, h: 2.3 },
      { cx: cl.doors.officeRearX, w: cl.doors.officeRearW, h: 2.3 },
      { cx: cl.doors.lab2X, w: cl.doors.frontLabW, h: 2.3 }
    ]);
    addPartitionWithOpenings(cl.hallBackZ, cl.minX + 0.28, cl.maxX - 0.28, [
      { cx: cl.doors.lab3X, w: cl.doors.backLabW, h: 2.3 },
      { cx: cl.doors.lab4X, w: cl.doors.backLabW, h: 2.3 }
    ]);
    const frontRowD = cl.frontZ - cl.hallFrontZ;
    const frontRowCz = (cl.hallFrontZ + cl.frontZ) * 0.5;
    addBox(g, 0.22, wallH, frontRowD, cl.officeMinX, cyBase + wallH * 0.5, frontRowCz, mats.creamWallMat);
    addBox(g, 0.22, wallH, frontRowD, cl.officeMaxX, cyBase + wallH * 0.5, frontRowCz, mats.creamWallMat);
    const backRowD = cl.hallBackZ - cl.backZ;
    const backRowCz = (cl.backZ + cl.hallBackZ) * 0.5;
    addBox(g, 0.22, wallH, backRowD, cl.backMidX, cyBase + wallH * 0.5, backRowCz, mats.creamWallMat);
    const addRoomPlaque = (x, z, rotY, mat) => {
      const plaque = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(1.15, 0.42)), mat);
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
    [
      [-9.2, 2.3],
      [0, 2.3],
      [9.2, 2.3],
      [-6.8, -0.35],
      [0, -0.35],
      [6.8, -0.35],
      [-6.9, -3.9],
      [6.9, -3.9]
    ].forEach(([lx, lz], idx) => {
      const ch = (idx + 1) % 4;
      addBox(roofGroup, 2.2, 0.06, 0.45, lx, cyBase + wallH - 0.24, lz, mats.ceilingStripMats[ch], false);
      if (idx === 0 || idx === 1 || idx === 2 || idx === 6 || idx === 7) {
        registerCeilingLight(lot, lx, cyBase + wallH - 0.45, lz, ch);
      }
    });
    for (const dir of [-1, 1]) {
      const dx = dir * 2.85;
      addBox(g, 2, 0.08, 0.85, dx, cyBase + 0.74, 2.3, mats.deskWoodMat);
      addBox(g, 1.9, 0.7, 0.08, dx, cyBase + 0.35, 2.66, mats.darkBrownMat);
      addBox(g, 0.08, 0.7, 0.78, dx - 0.9, cyBase + 0.35, 2.3, mats.darkBrownMat);
      addBox(g, 0.08, 0.7, 0.78, dx + 0.9, cyBase + 0.35, 2.3, mats.darkBrownMat);
      if (dir === -1) {
        addBox(g, 0.65, 1.65, 0.6, dir * 4.1, cyBase + 0.825, 1.35, mats.darkSteelMat);
      }
    }
    addBox(g, 1.6, 1, 0.06, -4.46, cyBase + 1.65, 2.4, mats.boardCorkMat, false);
    addBox(g, 1.6, 1, 0.06, 4.46, cyBase + 1.65, 2.4, mats.boardWhiteMat, false);
    addBox(g, 0.06, 1.05, 2.2, -13.48, cyBase + 1.65, 2.3, mats.boardWhiteMat, false);
    addBox(g, 0.06, 1.05, 2.2, 13.48, cyBase + 1.65, 2.3, mats.boardWhiteMat, false);
    addBox(g, 3.6, 1.1, 0.06, -6.9, cyBase + 1.75, cl.backZ + 0.32, mats.boardWhiteMat, false);
    addBox(g, 3.6, 1.1, 0.06, 6.9, cyBase + 1.75, cl.backZ + 0.32, mats.boardWhiteMat, false);
    const stations = [
      // Office admin PCs
      { x: -2.85, z: 2.3, yaw: Math.PI * 0.5 },
      { x: 2.85, z: 2.3, yaw: -Math.PI * 0.5 }
    ];
    for (let i = 0; i < 4; i++) {
      const sz = 1.25 + i * 0.72;
      stations.push({ x: -12.75, z: sz, yaw: Math.PI * 0.5 });
      stations.push({ x: -5.65, z: sz, yaw: -Math.PI * 0.5 });
      stations.push({ x: 5.65, z: sz, yaw: Math.PI * 0.5 });
      stations.push({ x: 12.75, z: sz, yaw: -Math.PI * 0.5 });
    }
    for (const zRow of [-2.9, -4.95]) {
      for (const sx of [-12.2, -11.1, -10, -8.9, -4.9, -3.8, -2.7, -1.6]) {
        stations.push({ x: sx, z: zRow, yaw: Math.PI });
      }
      for (const sx of [1.6, 2.7, 3.8, 4.9, 8.9, 10, 11.1, 12.2]) {
        stations.push({ x: sx, z: zRow, yaw: Math.PI });
      }
    }
    const n = stations.length;
    const deskTopInst = new THREE5.InstancedMesh(trackGeo(new THREE5.BoxGeometry(0.96, 0.06, 0.62)), mats.deskWoodMat, n);
    const deskLegInst = new THREE5.InstancedMesh(trackGeo(new THREE5.BoxGeometry(0.9, 0.7, 0.06)), mats.darkSteelMat, n);
    const monFrameInst = new THREE5.InstancedMesh(trackGeo(new THREE5.BoxGeometry(0.56, 0.36, 0.045)), mats.pcTowerMat, n);
    const monScreenInst = new THREE5.InstancedMesh(trackGeo(new THREE5.PlaneGeometry(0.5, 0.3)), mats.monitorScreenMat, n);
    const towerInst = new THREE5.InstancedMesh(trackGeo(new THREE5.BoxGeometry(0.18, 0.4, 0.38)), mats.pcTowerMat, n);
    const kbdInst = new THREE5.InstancedMesh(trackGeo(new THREE5.BoxGeometry(0.36, 0.025, 0.13)), mats.darkSteelMat, n);
    const chairSeatInst = new THREE5.InstancedMesh(trackGeo(new THREE5.BoxGeometry(0.42, 0.06, 0.42)), mats.chairTealMat, n);
    const chairBackInst = new THREE5.InstancedMesh(trackGeo(new THREE5.BoxGeometry(0.4, 0.42, 0.05)), mats.chairTealMat, n);
    const dummy = new THREE5.Object3D();
    const placeLocal = (inst, idx, st, ox, oy, oz, extraYaw = 0) => {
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
        placeLocal(deskTopInst, idx, st, 0, -5, 0);
        placeLocal(deskLegInst, idx, st, 0, -5, 0);
      } else {
        placeLocal(deskTopInst, idx, st, 0, 0.74, 0);
        placeLocal(deskLegInst, idx, st, 0, 0.35, 0.25);
      }
      placeLocal(monFrameInst, idx, st, -0.06, 1, 0.12);
      placeLocal(monScreenInst, idx, st, -0.06, 1, 0.095, Math.PI);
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
      chairBackInst
    ]) {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      g.add(inst);
    }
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
  const buildHostel = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_Hostel";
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
      skipCeiling: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.hostel, roofGroup, 0.22, 2.95, mats.creamWallMat, 0, stairSpec);
    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS.hostel, roofGroup, mats.creamWallMat, mats.creamWallMat);
    addGableRoof(roofGroup, 17.2, 8.4, 6.15, 1.4, mats.redRoofMat, mats.creamWallMat);
    addBox(g, 16.8, 0.22, 1.5, 0, 3.2, 3.35, mats.terracottaBandMat);
    addBox(g, 16.8, 0.78, 0.16, 0, 3.68, 4.02, mats.darkBrownMat);
    const sign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(5.6, 0.72)), mats.hostelSignMat);
    sign.position.set(0, 3.68, 4.12);
    g.add(sign);
    addEntranceDoorPortal(g, 0, 0.22, frontZ1 + 0.12, 2.4, 2.35, mats.darkBrownMat, "wood");
    for (const wx of [-5.8, -2.9, 2.9, 5.8]) {
      addWindowGrid(g, wx, 1.65, frontZ1 + 0.16, 2.1, 1.5, 3, 2, mats.darkBrownMat);
      addRearWindowGrid(g, wx, 1.65, -4.03, 2.1, 1.45, 3, 2, mats.darkBrownMat);
    }
    addBoardedPlanks(g, -5.8, 1.65, frontZ1 + 0.17, 2, 1.4);
    addCreepingVines(g, -8.1, 0.22, frontZ1 + 0.18, 5.5, 1);
    return g;
  };
  const buildClinic = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_Clinic";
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
      skipDefaultDesk: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS.clinic, roofGroup, 0.22, 3.3, mats.whiteTrimMat);
    addBox(roofGroup, 15, 0.35, 7.6, 0, 3.7, -0.2, mats.tealRoofMat);
    addBox(g, 5.2, 0.18, 2.6, 0, 2.92, 3.9, mats.whiteTrimMat);
    addBox(g, 5.2, 0.1, 2.6, 0, 3.04, 3.9, mats.tealRoofMat, false);
    for (const px of [-2.2, 2.2]) {
      addBox(g, 0.28, 2.75, 0.28, px, 1.55, 4.9, mats.tealRoofMat);
    }
    const sign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(4.8, 0.78)), mats.clinicSignMat);
    sign.position.set(0, 3.35, 3.72);
    g.add(sign);
    addBox(roofGroup, 0.9, 0.28, 0.12, 0, 4.18, 3.72, mats.flowerRedMat, false);
    addBox(roofGroup, 0.28, 0.9, 0.12, 0, 4.18, 3.72, mats.flowerRedMat, false);
    addEntranceDoorPortal(g, 0, 0.22, frontZ + 0.12, 2.5, 2.38, mats.darkSteelMat, "glass");
    for (const wx of [-4.6, 4.6]) {
      addWindowGrid(g, wx, 1.75, frontZ + 0.16, 3.2, 1.65, 4, 2, mats.darkSteelMat);
      addRearWindowGrid(g, wx, 1.75, -3.83, 3, 1.45, 4, 2, mats.darkSteelMat);
    }
    addBoardedPlanks(g, -4.6, 1.75, frontZ + 0.17, 3, 1.55);
    addEerieWindowPane(g, 4.6, 1.75, frontZ + 0.14, 3, 1.55);
    addCreepingVines(g, -7.1, 0.22, frontZ + 0.18, 3.2, 1);
    return g;
  };
  const buildGraduateSchool = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_GraduateSchool";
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
      skipCeiling: true
    });
    buildFiveRoomInterior(g, lot, FIVE_ROOM_BUILDING_PLANS["graduate-school"], roofGroup, 0.24, 3.1, mats.creamWallMat, 0, stairSpec);
    buildTwoStoryUpperLevel(g, lot, FIVE_ROOM_BUILDING_PLANS["graduate-school"], roofGroup, mats.creamWallMat, mats.creamWallMat);
    addBox(roofGroup, 19.4, 0.52, 8.2, 0, 6.56, -0.1, mats.darkBrownMat);
    for (const px of [-7.5, -3.5, 3.5, 7.5]) {
      addBox(g, 0.56, 3.1, 0.62, px, 1.75, 3.65, mats.tanPierMat);
      addBox(g, 0.56, 3.1, 0.62, px, 4.85, 3.65, mats.tanPierMat);
    }
    addBox(g, 7.8, 0.7, 1.5, 0, 3.45, 3.65, mats.darkBrownMat);
    const sign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(6.6, 0.82)), mats.gradSchoolSignMat);
    sign.position.set(0, 6.58, 4.02);
    roofGroup.add(sign);
    addEntranceDoorPortal(g, 0, 0.24, frontZ1 + 0.12, 2.6, 2.4, mats.darkBrownMat, "glass");
    for (const wx of [-5.5, 5.5]) {
      addWindowGrid(g, wx, 1.72, frontZ1 + 0.16, 2.8, 1.75, 3, 2, mats.darkBrownMat);
      addRearWindowGrid(g, wx, 1.72, -4.03, 2.8, 1.55, 3, 2, mats.darkBrownMat);
    }
    addBoardedPlanks(g, 5.5, 1.72, frontZ1 + 0.17, 2.6, 1.65);
    addCreepingVines(g, -7.5, 0.24, 3.96, 5.6, 1);
    return g;
  };
  const buildGymnasium = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_Gymnasium";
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
    const midRing = new THREE5.Mesh(trackGeo(new THREE5.RingGeometry(1.5, 1.66, 24)), mats.whiteTrimMat);
    midRing.rotation.x = -Math.PI * 0.5;
    midRing.position.set(0, 0.27, hallCz);
    g.add(midRing);
    const segW = (hallW - gm.doorW) * 0.5;
    for (const pz of [gm.backZ, gm.frontZ]) {
      addBox(g, segW, wallH, 0.28, gm.minX + segW * 0.5, cyBase + wallH * 0.5, pz, mats.creamWallMat);
      addBox(g, segW, wallH, 0.28, gm.maxX - segW * 0.5, cyBase + wallH * 0.5, pz, mats.creamWallMat);
      addBox(g, gm.doorW + 0.4, wallH - 3, 0.28, 0, cyBase + 3 + (wallH - 3) * 0.5, pz, mats.creamWallMat);
      addEntranceDoorPortal(g, 0, cyBase, pz + (pz > 0 ? 0.14 : -0.14), gm.doorW, 2.95, mats.darkSteelMat, "glass");
    }
    addBox(g, 0.28, wallH, hallD, gm.minX, cyBase + wallH * 0.5, hallCz, mats.creamWallMat);
    addBox(g, 0.28, wallH, hallD, gm.maxX, cyBase + wallH * 0.5, hallCz, mats.creamWallMat);
    addBox(g, 16.4, 0.9, 1.15, 0, cyBase + 0.45, gm.backZ + 0.95, mats.terracottaBandMat);
    addBox(g, 6, 0.9, 1.15, -6.2, cyBase + 0.45, gm.frontZ - 0.95, mats.terracottaBandMat);
    addBox(g, 6, 0.9, 1.15, 6.2, cyBase + 0.45, gm.frontZ - 0.95, mats.terracottaBandMat);
    for (const dir of [-1, 1]) {
      addBox(g, 0.18, 3, 0.18, dir * 10.6, cyBase + 1.5, hallCz, mats.darkSteelMat);
      addBox(g, 0.8, 0.14, 0.14, dir * 10.2, cyBase + 2.95, hallCz, mats.darkSteelMat);
      addBox(g, 0.08, 1, 1.5, dir * 9.8, cyBase + 3.08, hallCz, mats.whiteTrimMat, false);
      addBox(g, 0.42, 0.06, 0.42, dir * 9.5, cyBase + 2.75, hallCz, mats.flowerRedMat, false);
    }
    for (const cab of getSchoolCabinetsForLot(lot)) {
      addSchoolHideCabinet(g, cab, cyBase);
    }
    for (const lx of [-6.5, 0, 6.5]) {
      const strip = new THREE5.Mesh(trackGeo(new THREE5.BoxGeometry(2.4, 0.08, 0.35)), mats.ceilingStripMats[0]);
      strip.position.set(lx, cyBase + wallH - 0.25, hallCz);
      roofGroup.add(strip);
      registerCeilingLight(lot, lx, cyBase + wallH - 0.3, hallCz, 0);
    }
    addGableRoof(roofGroup, lot.width, lot.depth, cyBase + wallH, 2.2, mats.tealRoofMat, mats.whiteTrimMat);
    addBox(g, 7.6, 1.1, 0.25, 0, cyBase + wallH - 0.4, gm.frontZ + 0.16, mats.tealRoofMat);
    const sign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(7, 0.95)), mats.gymnasiumSignMat);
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
  const buildNSTP = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_NSTP";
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
      skipDefaultDesk: true
    });
    buildFiveRoomInterior(g, lot, plan, roofGroup, 0.22, 3.15, mats.creamWallMat);
    addGableRoof(roofGroup, lot.width + 0.4, lot.depth - 0.4, 3.4, 1.15, mats.tealRoofMat, mats.creamWallMat);
    addBox(g, 5.4, 0.58, 1.8, 0, 3.1, 3.3, mats.darkBrownMat);
    const sign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(4.8, 0.58)), mats.nstpSignMat);
    sign.position.set(0, 3.1, 4.22);
    g.add(sign);
    for (const px of [-2.1, 2.1]) {
      addBox(g, 0.34, 2.95, 0.34, px, 1.65, 3.85, mats.tanPierMat);
    }
    addEntranceDoorPortal(g, 0, 0.22, frontZ + 0.12, 2.3, 2.35, mats.darkBrownMat, "wood");
    for (const wx of [-5, 5]) {
      addWindowGrid(g, wx, 1.68, frontZ + 0.16, 2.4, 1.5, 3, 2, mats.darkBrownMat);
      addRearWindowGrid(g, wx, 1.68, plan.backZ - 0.16, 2.4, 1.4, 3, 2, mats.darkBrownMat);
    }
    const pole = setShadow(
      new THREE5.Mesh(trackGeo(new THREE5.CylinderGeometry(0.03, 0.05, 5.2, 8)), mats.flagPoleMat)
    );
    pole.position.set(6.8, 2.7, 3.8);
    g.add(pole);
    addCreepingVines(g, -7.5, 0.22, frontZ + 0.16, 2.8, 1);
    return g;
  };
  const buildClassroomBuilding = (lot) => {
    const g = new THREE5.Group();
    g.name = `Building_${lot.key}`;
    const roofGroup = makeRoofGroup(g);
    const plan = FIVE_ROOM_BUILDING_PLANS[lot.key];
    const stairSpec = getTwoStoryStairSpec(lot);
    const wallH = stairSpec ? stairSpec.wallH1 : 3.05;
    const hallW = plan.maxX - plan.minX;
    const hallD = plan.frontZ - plan.backZ;
    const hallCz = (plan.backZ + plan.frontZ) * 0.5;
    const wallMat = lot.key === "classroom-row" ? mats.yellowWallMat : mats.creamWallMat;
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
      skipCeiling: Boolean(stairSpec)
    });
    buildFiveRoomInterior(g, lot, plan, roofGroup, 0.22, wallH, mats.creamWallMat, 0, stairSpec);
    if (stairSpec) {
      buildTwoStoryUpperLevel(g, lot, plan, roofGroup, mats.yellowWallMat, mats.creamWallMat);
      addGableRoof(roofGroup, lot.width + 0.4, lot.depth - 0.3, stairSpec.cyBase2 + stairSpec.wallH2 + 0.1, 1.35, mats.redRoofMat, mats.creamWallMat);
    } else {
      addGableRoof(roofGroup, lot.width + 0.4, lot.depth - 0.3, 0.22 + wallH + 0.1, 1.15, mats.redRoofMat, mats.creamWallMat);
    }
    addBox(g, 5.2, 0.55, 1.5, 0, 3.08, frontZ + 0.55, mats.darkBrownMat);
    const sign = new THREE5.Mesh(trackGeo(new THREE5.PlaneGeometry(4.6, 0.55)), mats.classroomSignMat);
    sign.position.set(0, 3.08, frontZ + 1.32);
    g.add(sign);
    if (lot.key === "classroom-row") {
      addEntranceDoorPortal(g, 0, 0.22, frontZ + 0.12, 2.3, 2.32, mats.darkBrownMat, "wood");
      for (const sideDoorX of [-7, 7]) {
        addEntranceDoorPortal(g, sideDoorX, 0.22, frontZ + 0.12, 1.85, 2.24, mats.darkBrownMat, "wood");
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
      addEntranceDoorPortal(g, 0, 0.22, frontZ + 0.12, 2.3, 2.32, mats.darkBrownMat, "wood");
      const winStep = Math.max(4.4, hallW * 0.32);
      for (const wx of [-winStep, winStep]) {
        addWindowGrid(g, wx, 1.65, frontZ + 0.16, 2.4, 1.45, 3, 2, mats.darkBrownMat);
        addRearWindowGrid(g, wx, 1.65, plan.backZ - 0.16, 2.4, 1.4, 3, 2, mats.darkBrownMat);
      }
      if (lot.key === "classroom-2f") {
        addFrontPicketFence(g, lot.width - 0.4, lot.depth * 0.5 + 0.9, 2.8, 0);
      }
      addBoardedPlanks(g, -winStep, 1.65, frontZ + 0.17, 2.2, 1.35);
    }
    addCreepingVines(g, plan.minX + 0.4, 0.22, frontZ + 0.16, stairSpec ? 5.2 : 2.8, 1);
    return g;
  };
  const buildBCourtBleacher = (lot) => {
    const g = new THREE5.Group();
    g.name = "Building_BCourt_Bleacher";
    addBox(g, 22.8, 0.12, 13.6, 0, 0.06, -2.5, mats.concreteMat, false);
    addBox(g, 20.6, 0.03, 11.4, 0, 0.13, -2.5, mats.slateRoofMat, false);
    addBox(g, 0.16, 0.02, 11.4, 0, 0.15, -2.5, mats.whiteTrimMat, false);
    const midRing = new THREE5.Mesh(trackGeo(new THREE5.RingGeometry(1.5, 1.65, 24)), mats.whiteTrimMat);
    midRing.rotation.x = -Math.PI * 0.5;
    midRing.position.set(0, 0.155, -2.5);
    g.add(midRing);
    for (const dir of [-1, 1]) {
      addBox(g, 0.16, 3, 0.16, dir * 10, 1.62, -2.5, mats.darkSteelMat);
      addBox(g, 0.8, 0.12, 0.12, dir * 9.6, 3.05, -2.5, mats.darkSteelMat);
      addBox(g, 0.08, 1, 1.55, dir * 9.2, 3.18, -2.5, mats.whiteTrimMat, false);
      addBox(g, 0.42, 0.05, 0.42, dir * 8.95, 2.82, -2.5, mats.flowerRedMat, false);
    }
    for (const dir of [-1, 1]) {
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
  const group = new THREE5.Group();
  group.name = "DEBESMSCAT_Extra_Buildings";
  const exportGroup = new THREE5.Group();
  exportGroup.name = "DEBESMSCAT_Extra_Buildings_Collection";
  group.add(exportGroup);
  for (const lot of EXTRA_CAMPUS_LOTS) {
    let bGroup;
    switch (lot.key) {
      case "ccit":
        bGroup = buildCCIT(lot);
        break;
      case "foodtech":
        bGroup = buildFoodtech(lot);
        break;
      case "function-hall":
        bGroup = buildFunctionHall(lot);
        break;
      case "engineering":
        bGroup = buildEngineering(lot);
        break;
      case "library":
        bGroup = buildGeneralLibrary(lot);
        break;
      case "old-library":
        bGroup = buildOldLibrary(lot);
        break;
      case "yellow-bldg":
        bGroup = buildYellowBuilding(lot);
        break;
      case "cit":
        bGroup = buildCIT(lot);
        break;
      case "sciencelab":
        bGroup = buildScienceLab(lot);
        break;
      case "registrar":
        bGroup = buildRegistrar(lot);
        break;
      case "blue-bldg":
        bGroup = buildBlueBuilding(lot);
        break;
      case "annex":
        bGroup = buildAnnex(lot);
        break;
      case "student-center":
        bGroup = buildStudentCenter(lot);
        break;
      case "abe":
        bGroup = buildABE(lot);
        break;
      case "computer-lab":
        bGroup = buildComputerLab(lot);
        break;
      case "hostel":
        bGroup = buildHostel(lot);
        break;
      case "clinic":
        bGroup = buildClinic(lot);
        break;
      case "graduate-school":
        bGroup = buildGraduateSchool(lot);
        break;
      case "gymnasium":
        bGroup = buildGymnasium(lot);
        break;
      case "nstp":
        bGroup = buildNSTP(lot);
        break;
      case "bcourt-bleacher":
        bGroup = buildBCourtBleacher(lot);
        break;
      case "classroom-south":
      case "classroom-row":
      case "classroom-2f":
      case "classroom-east":
      case "classroom-educ":
        bGroup = buildClassroomBuilding(lot);
        break;
    }
    bGroup.position.set(lot.x, 0, lot.z);
    bGroup.rotation.y = lot.rotY;
    exportGroup.add(bGroup);
  }
  const roofGroupSet = new Set(roofGroups);
  for (let i = 0; i < roofGroups.length; i++) {
    mergeStaticMeshesByMaterial(roofGroups[i], roofGroupSet, trackGeo, {
      includeTransparentDepthWriteFalse: true
    });
  }
  for (let i = 0; i < exportGroup.children.length; i++) {
    const child = exportGroup.children[i];
    if (child instanceof THREE5.Group) {
      mergeStaticMeshesByMaterial(child, roofGroupSet, trackGeo, {
        includeTransparentDepthWriteFalse: true
      });
    }
  }
  const pooledInteriorLights = [0, 1].map(() => {
    const pt = new THREE5.PointLight(12314313, 0, 11.5, 1.85);
    group.add(pt);
    return pt;
  });
  const bestIndices = [-1, -1];
  const bestDistSq = [Infinity, Infinity];
  const channelSamples = [
    { factor: 0.4, isOn: true },
    { factor: 0.4, isOn: true },
    { factor: 0.4, isOn: true },
    { factor: 0.4, isOn: true }
  ];
  const triangleCount = countTriangles(group);
  return {
    group,
    exportGroup,
    triangleCount,
    setCutaway: (cutaway) => {
      for (const rg of roofGroups) {
        rg.visible = !cutaway;
      }
    },
    update: (elapsed, flicker, isNight = true, focusX = 0, focusZ = 90) => {
      for (let c = 0; c < 4; c++) {
        const s = evaluateFlickerChannel(elapsed, c, flicker, isNight);
        channelSamples[c] = s;
        mats.ceilingStripMats[c].emissiveIntensity = !isNight ? 0.55 : s.isOn ? 0.62 * s.factor : 0.02;
      }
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
        pt.intensity = !isNight ? 0.55 : s.isOn ? 0.45 * s.factor : 0;
      }
      if (!flicker) {
        mats.eerieGlowWindowMat.emissiveIntensity = isNight ? 0.38 : 0.08;
        mats.eerieGlowWindowMat.emissive.setHex(7308598);
        mats.monitorScreenMat.emissiveIntensity = 0.45;
      } else {
        const winSample = channelSamples[2];
        const bloodGlitch = isNight && Math.sin(elapsed * 1.9) > 0.88;
        mats.eerieGlowWindowMat.emissive.setHex(bloodGlitch ? 10033947 : 7308598);
        mats.eerieGlowWindowMat.emissiveIntensity = isNight ? winSample.isOn ? bloodGlitch ? 0.78 : 0.48 * winSample.factor : 0.03 : 0.05;
        mats.monitorScreenMat.emissiveIntensity = Math.sin(elapsed * 31) < -0.58 ? 0.06 : 0.62;
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      mats.dispose();
    }
  };
}

// src/coe/coeBuilder.ts
import * as THREE7 from "three";

// src/coe/coeMaterials.ts
import * as THREE6 from "three";
function makeCanvas2(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  return [canvas, ctx];
}
function createStuccoTex(baseHex, speckLight, speckDark, aniso, repeatX = 2, repeatY = 1) {
  const [canvas, ctx] = makeCanvas2(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  let s = 4219;
  const rnd = () => {
    s = s * 1664525 + 1013904223 >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = rnd() > 0.5 ? speckLight : speckDark;
    ctx.globalAlpha = 0.05 + rnd() * 0.08;
    ctx.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 6, 2 + rnd() * 5);
  }
  ctx.globalAlpha = 0.06;
  for (let i = 0; i < 24; i++) {
    const x = rnd() * 512;
    const grad = ctx.createLinearGradient(x, 0, x, 512);
    grad.addColorStop(0, "#261e16");
    grad.addColorStop(0.5, "transparent");
    grad.addColorStop(1, "#261e16");
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 12 + rnd() * 24, 512);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE6.CanvasTexture(canvas);
  tex.wrapS = THREE6.RepeatWrapping;
  tex.wrapT = THREE6.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE6.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createTerracottaBrickTex(aniso) {
  const [canvas, ctx] = makeCanvas2(512, 512);
  const [bCanvas, bCtx] = makeCanvas2(512, 512);
  ctx.fillStyle = "#33211c";
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = "#202020";
  bCtx.fillRect(0, 0, 512, 512);
  const palette = ["#682c1f", "#753526", "#5e271b", "#7d3d2d", "#6b2f21", "#542218"];
  let s = 8841;
  const rnd = () => {
    s = s * 1664525 + 1013904223 >>> 0;
    return s / 4294967296;
  };
  const rows = 14;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = r % 2 === 0 ? 0 : -45;
    while (x < 512) {
      const w = 96 + Math.floor(rnd() * 34);
      const col = palette[Math.floor(rnd() * palette.length)];
      ctx.fillStyle = col;
      ctx.fillRect(x + 3, r * rowH + 3, w - 6, rowH - 6);
      ctx.fillStyle = "rgba(200,175,155,0.08)";
      ctx.fillRect(x + 3, r * rowH + 3, w - 6, 4);
      const bumpShade = 165 + Math.floor(rnd() * 75);
      bCtx.fillStyle = `rgb(${bumpShade},${bumpShade},${bumpShade})`;
      bCtx.fillRect(x + 3, r * rowH + 3, w - 6, rowH - 6);
      x += w;
    }
  }
  const map = new THREE6.CanvasTexture(canvas);
  map.wrapS = THREE6.RepeatWrapping;
  map.wrapT = THREE6.RepeatWrapping;
  map.repeat.set(1, 2.2);
  map.colorSpace = THREE6.SRGBColorSpace;
  map.anisotropy = aniso;
  const bumpMap = new THREE6.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE6.RepeatWrapping;
  bumpMap.wrapT = THREE6.RepeatWrapping;
  bumpMap.repeat.set(1, 2.2);
  bumpMap.anisotropy = aniso;
  return { map, bumpMap };
}
function createCoeSignTexture(aniso) {
  const [canvas, ctx] = makeCanvas2(1408, 128);
  const bg = ctx.createLinearGradient(0, 0, 0, 128);
  bg.addColorStop(0, "#eef1f4");
  bg.addColorStop(0.5, "#e2e6eb");
  bg.addColorStop(1, "#cfd5dc");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1408, 128);
  ctx.strokeStyle = "rgba(110,120,134,0.28)";
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 1400, 120);
  ctx.fillStyle = "#334155";
  ctx.beginPath();
  ctx.arc(240, 64, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d4d8de";
  ctx.beginPath();
  ctx.arc(240, 64, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(716, 66);
  ctx.scale(0.82, 1);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '700 54px "Arial Narrow", "Trebuchet MS", sans-serif';
  ctx.fillStyle = "rgba(20, 24, 30, 0.34)";
  ctx.fillText("COLLEGE OF EDUCATION", 2, 3);
  ctx.fillStyle = "#242a32";
  ctx.fillText("COLLEGE OF EDUCATION", 0, 0);
  ctx.restore();
  ctx.fillStyle = "#475569";
  ctx.fillRect(1148, 52, 22, 22);
  const tex = new THREE6.CanvasTexture(canvas);
  tex.colorSpace = THREE6.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createStonePlanterTex(aniso) {
  const [canvas, ctx] = makeCanvas2(512, 256);
  ctx.fillStyle = "#7c766e";
  ctx.fillRect(0, 0, 512, 256);
  const stones = ["#9e9587", "#8a8276", "#a89f91", "#6e675d", "#b3aa9c"];
  let s = 3311;
  const rnd = () => {
    s = s * 1664525 + 1013904223 >>> 0;
    return s / 4294967296;
  };
  for (let r = 0; r < 5; r++) {
    let x = r % 2 === 0 ? 0 : -35;
    while (x < 512) {
      const w = 64 + Math.floor(rnd() * 48);
      ctx.fillStyle = stones[Math.floor(rnd() * stones.length)];
      ctx.fillRect(x + 3, r * 51 + 3, w - 6, 45);
      x += w;
    }
  }
  const tex = new THREE6.CanvasTexture(canvas);
  tex.wrapS = THREE6.RepeatWrapping;
  tex.wrapT = THREE6.RepeatWrapping;
  tex.repeat.set(5, 1);
  tex.colorSpace = THREE6.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createGrassTex(aniso) {
  const [canvas, ctx] = makeCanvas2(512, 512);
  ctx.fillStyle = "#252f19";
  ctx.fillRect(0, 0, 512, 512);
  let s = 5509;
  const rnd = () => {
    s = s * 1664525 + 1013904223 >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 6500; i++) {
    const pick = rnd();
    ctx.fillStyle = pick > 0.65 ? "#2f3a1e" : pick > 0.3 ? "#1c2413" : "#3a341e";
    ctx.globalAlpha = 0.28 + rnd() * 0.35;
    ctx.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 3, 4 + rnd() * 8);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE6.CanvasTexture(canvas);
  tex.wrapS = THREE6.RepeatWrapping;
  tex.wrapT = THREE6.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.colorSpace = THREE6.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createHallTileTex(aniso) {
  const [canvas, ctx] = makeCanvas2(512, 512);
  ctx.fillStyle = "#999284";
  ctx.fillRect(0, 0, 512, 512);
  const step = 128;
  ctx.strokeStyle = "#6c665a";
  ctx.lineWidth = 3;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      ctx.fillStyle = (x / step + y / step) % 2 === 0 ? "#9e9788" : "#8c8577";
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeRect(x, y, step, step);
    }
  }
  const tex = new THREE6.CanvasTexture(canvas);
  tex.wrapS = THREE6.RepeatWrapping;
  tex.wrapT = THREE6.RepeatWrapping;
  tex.repeat.set(6, 3);
  tex.colorSpace = THREE6.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createChalkboardTex(aniso) {
  const [canvas, ctx] = makeCanvas2(512, 256);
  ctx.fillStyle = "#1f4531";
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = "#6f4b2b";
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 242);
  ctx.fillStyle = "rgba(235, 245, 238, 0.72)";
  ctx.font = "600 22px Georgia, serif";
  ctx.fillText("COLLEGE OF EDUCATION", 38, 62);
  ctx.font = "16px sans-serif";
  ctx.fillStyle = "rgba(235, 245, 238, 0.55)";
  ctx.fillText("Curriculum & Pedagogy \xB7 Room 101", 38, 100);
  ctx.fillRect(38, 124, 240, 2);
  ctx.fillRect(38, 148, 190, 2);
  ctx.fillRect(38, 172, 215, 2);
  const tex = new THREE6.CanvasTexture(canvas);
  tex.colorSpace = THREE6.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createLeafClusterTex(aniso) {
  const [canvas, ctx] = makeCanvas2(256, 256);
  const [aCanvas, aCtx] = makeCanvas2(256, 256);
  ctx.fillStyle = "#2d6223";
  ctx.fillRect(0, 0, 256, 256);
  aCtx.fillStyle = "#000000";
  aCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 16; i++) {
    const angle = i / 16 * Math.PI * 2;
    const len = 64 + i % 3 * 18;
    const cx = 128 + Math.cos(angle) * (len * 0.48);
    const cy = 128 + Math.sin(angle) * (len * 0.48);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = i % 2 === 0 ? "#3e7f2b" : "#2c5f22";
    ctx.beginPath();
    ctx.ellipse(0, 0, len * 0.44, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    aCtx.save();
    aCtx.translate(cx, cy);
    aCtx.rotate(angle);
    aCtx.fillStyle = "#ffffff";
    aCtx.beginPath();
    aCtx.ellipse(0, 0, len * 0.44, 15, 0, 0, Math.PI * 2);
    aCtx.fill();
    aCtx.restore();
  }
  const map = new THREE6.CanvasTexture(canvas);
  map.colorSpace = THREE6.SRGBColorSpace;
  map.anisotropy = aniso;
  const alphaMap = new THREE6.CanvasTexture(aCanvas);
  alphaMap.anisotropy = aniso;
  return { map, alphaMap };
}
function createCoeMaterials(maxAnisotropy, isSoftwareGl) {
  const textures = [];
  const materials = [];
  const trackTex = (t) => {
    textures.push(t);
    return t;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };
  const creamTex = trackTex(createStuccoTex("#9f967f", "#b2a98f", "#6b6451", maxAnisotropy, 3, 1));
  const terracottaTex = trackTex(
    createStuccoTex("#7d412e", "#94513b", "#56291c", maxAnisotropy, 2, 1)
  );
  const brick = createTerracottaBrickTex(maxAnisotropy);
  trackTex(brick.map);
  trackTex(brick.bumpMap);
  const coeSignTex = trackTex(createCoeSignTexture(maxAnisotropy));
  const planterTex = trackTex(createStonePlanterTex(maxAnisotropy));
  const grassTex = trackTex(createGrassTex(maxAnisotropy));
  const hallTileTex = trackTex(createHallTileTex(maxAnisotropy));
  const chalkTex = trackTex(createChalkboardTex(maxAnisotropy));
  const leaf = createLeafClusterTex(maxAnisotropy);
  trackTex(leaf.map);
  trackTex(leaf.alphaMap);
  const creamWallMat = trackMat(
    new THREE6.MeshStandardMaterial({
      map: creamTex,
      roughness: 0.94,
      metalness: 0.01
    })
  );
  const terracottaTrimMat = trackMat(
    new THREE6.MeshStandardMaterial({
      map: terracottaTex,
      roughness: 0.9,
      metalness: 0.02
    })
  );
  const brickPierMat = trackMat(
    new THREE6.MeshStandardMaterial({
      map: brick.map,
      bumpMap: brick.bumpMap,
      bumpScale: 0.03,
      roughness: 0.94,
      metalness: 0.02
    })
  );
  const canopyFasciaMat = trackMat(
    new THREE6.MeshStandardMaterial({
      color: 10462635,
      roughness: 0.72,
      metalness: 0.06
    })
  );
  const coeSignMat = trackMat(
    new THREE6.MeshStandardMaterial({
      map: coeSignTex,
      color: 12764876,
      roughness: 0.58,
      metalness: 0.06
    })
  );
  const stonePlanterMat = trackMat(
    new THREE6.MeshStandardMaterial({
      map: planterTex,
      color: 11973286,
      roughness: 0.94,
      metalness: 0.01
    })
  );
  const concreteStepMat = trackMat(
    new THREE6.MeshStandardMaterial({
      color: 8091758,
      roughness: 0.92,
      metalness: 0.02
    })
  );
  const darkWoodMat = trackMat(
    new THREE6.MeshStandardMaterial({
      color: 2758928,
      roughness: 0.72,
      metalness: 0.08
    })
  );
  const glassMat = trackMat(
    new THREE6.MeshPhysicalMaterial({
      color: 725526,
      roughness: 0.22,
      metalness: 0.12,
      transparent: true,
      opacity: isSoftwareGl ? 0.5 : 0.58,
      side: THREE6.DoubleSide,
      depthWrite: false
    })
  );
  const grassMat = trackMat(
    new THREE6.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.96,
      metalness: 0
    })
  );
  const hallTileMat = trackMat(
    new THREE6.MeshStandardMaterial({
      map: hallTileTex,
      roughness: 0.65,
      metalness: 0.03
    })
  );
  const interiorWallMat = trackMat(
    new THREE6.MeshStandardMaterial({
      color: 10459010,
      roughness: 0.92,
      metalness: 0.01
    })
  );
  const chalkboardMat = trackMat(
    new THREE6.MeshStandardMaterial({
      map: chalkTex,
      roughness: 0.78,
      metalness: 0.02
    })
  );
  const deskWoodMat = trackMat(
    new THREE6.MeshStandardMaterial({
      color: 9067572,
      roughness: 0.62,
      metalness: 0.05
    })
  );
  const steelMat = trackMat(
    new THREE6.MeshStandardMaterial({
      color: 10265519,
      roughness: 0.35,
      metalness: 0.75
    })
  );
  const redBinMat = trackMat(
    new THREE6.MeshStandardMaterial({
      color: 12131356,
      roughness: 0.42,
      metalness: 0.08
    })
  );
  const blackBinMat = trackMat(
    new THREE6.MeshStandardMaterial({
      color: 1974824,
      roughness: 0.45,
      metalness: 0.1
    })
  );
  const blueBinMat = trackMat(
    new THREE6.MeshStandardMaterial({
      color: 2450411,
      roughness: 0.45,
      metalness: 0.06
    })
  );
  const topiaryMat = trackMat(
    new THREE6.MeshStandardMaterial({
      color: 2437145,
      roughness: 0.98,
      metalness: 0,
      envMapIntensity: 0.1
    })
  );
  const treeCanopyMat = trackMat(
    new THREE6.MeshStandardMaterial({
      color: 1581331,
      roughness: 0.99,
      metalness: 0,
      envMapIntensity: 0.08,
      flatShading: true
    })
  );
  const treeTrunkMat = trackMat(
    new THREE6.MeshStandardMaterial({
      color: 2826264,
      roughness: 0.96,
      metalness: 0
    })
  );
  const leafCutoutMat = trackMat(
    new THREE6.MeshStandardMaterial({
      map: leaf.map,
      alphaMap: leaf.alphaMap,
      color: 7367237,
      alphaTest: 0.42,
      side: THREE6.DoubleSide,
      roughness: 0.88,
      metalness: 0.01
    })
  );
  const roofCapMat = trackMat(
    new THREE6.MeshStandardMaterial({
      color: 5518890,
      roughness: 0.9,
      metalness: 0.04
    })
  );
  const lightFixtureMat = trackMat(
    new THREE6.MeshStandardMaterial({
      color: 13686994,
      emissive: 12046770,
      emissiveIntensity: 0.72,
      roughness: 0.35
    })
  );
  return {
    creamWallMat,
    terracottaTrimMat,
    brickPierMat,
    canopyFasciaMat,
    coeSignMat,
    stonePlanterMat,
    concreteStepMat,
    darkWoodMat,
    glassMat,
    grassMat,
    hallTileMat,
    interiorWallMat,
    chalkboardMat,
    deskWoodMat,
    steelMat,
    redBinMat,
    blackBinMat,
    blueBinMat,
    topiaryMat,
    treeCanopyMat,
    treeTrunkMat,
    leafCutoutMat,
    roofCapMat,
    lightFixtureMat,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    }
  };
}

// src/coe/coeBuilder.ts
function countTriangles2(root) {
  let tris = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE7.Mesh && obj.geometry) {
      const geo = obj.geometry;
      const baseTris = geo.index ? geo.index.count / 3 : (geo.attributes.position?.count ?? 0) / 3;
      const instances = obj instanceof THREE7.InstancedMesh ? obj.count : 1;
      tris += Math.round(baseTris * instances);
    }
  });
  return tris;
}
function buildCoeBuilding(maxAnisotropy, isSoftwareGl) {
  const mats = createCoeMaterials(maxAnisotropy, isSoftwareGl);
  const geometries = [];
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const setShadow = (obj, cast = true, receive = true) => {
    obj.traverse((child) => {
      if (child instanceof THREE7.Mesh) {
        child.castShadow = !isSoftwareGl && cast;
        child.receiveShadow = !isSoftwareGl && receive;
      }
    });
    return obj;
  };
  const group = new THREE7.Group();
  group.name = "DEBESMSCAT_CollegeOfEducation";
  const exportGroup = new THREE7.Group();
  exportGroup.name = "DEBESMSCAT_COE_Model";
  group.add(exportGroup);
  const roofCapGroup = new THREE7.Group();
  roofCapGroup.name = "COE_RoofCap";
  exportGroup.add(roofCapGroup);
  const lawn = new THREE7.Mesh(trackGeo(new THREE7.PlaneGeometry(46, 36)), mats.grassMat);
  lawn.name = "COE_Lawn";
  lawn.rotation.x = -Math.PI * 0.5;
  lawn.position.set(0, 0, 2);
  lawn.receiveShadow = true;
  exportGroup.add(lawn);
  const buildingSlab = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(26.1, COE_CONSTANTS.porchY, 8.08)), mats.concreteStepMat),
    false,
    true
  );
  buildingSlab.position.set(0, COE_CONSTANTS.porchY * 0.5, -0.88);
  exportGroup.add(buildingSlab);
  const interiorTile = new THREE7.Mesh(
    trackGeo(new THREE7.BoxGeometry(25.6, 0.03, 5.95)),
    mats.hallTileMat
  );
  interiorTile.position.set(0, COE_CONSTANTS.porchY + 0.015, -1.9);
  interiorTile.receiveShadow = true;
  exportGroup.add(interiorTile);
  const stepLower = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(5.8, 0.17, 0.55)), mats.concreteStepMat),
    false,
    true
  );
  stepLower.position.set(-0.1, 0.085, 3.44);
  exportGroup.add(stepLower);
  const stepUpper = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(5.8, 0.17, 0.34)), mats.concreteStepMat),
    false,
    true
  );
  stepUpper.position.set(-0.1, 0.255, 3.22);
  exportGroup.add(stepUpper);
  const backWall = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(26, 3.45, 0.22)), mats.creamWallMat)
  );
  backWall.position.set(0, 1.725, -4.9);
  exportGroup.add(backWall);
  for (const sx of [-12.9, 12.9]) {
    const sideWall = setShadow(
      new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(0.22, 3.45, 6.1)), mats.creamWallMat)
    );
    sideWall.position.set(sx, 1.725, -1.9);
    exportGroup.add(sideWall);
  }
  const centerParapet = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(6.9, 1.12, 0.32)), mats.creamWallMat)
  );
  centerParapet.position.set(-0.2, 3.74, 1.15);
  exportGroup.add(centerParapet);
  const centerCoping = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(7.05, 0.12, 0.38)), mats.terracottaTrimMat)
  );
  centerCoping.position.set(-0.2, 4.32, 1.15);
  exportGroup.add(centerCoping);
  const canopyCore = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(6.7, 0.64, 2.25)), mats.canopyFasciaMat)
  );
  canopyCore.position.set(0, 2.94, 2.16);
  exportGroup.add(canopyCore);
  const canopySign = new THREE7.Mesh(
    trackGeo(new THREE7.PlaneGeometry(6.58, 0.58)),
    mats.coeSignMat
  );
  canopySign.position.set(0, 2.94, 3.295);
  exportGroup.add(canopySign);
  const canopyRoofTrim = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(6.8, 0.08, 2.3)), mats.terracottaTrimMat)
  );
  canopyRoofTrim.position.set(0, 3.28, 2.16);
  exportGroup.add(canopyRoofTrim);
  for (const px of [-2.4, -1.15, 1.15, 2.4]) {
    const creamCol = setShadow(
      new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(0.34, 2.34, 0.34)), mats.creamWallMat)
    );
    creamCol.position.set(px, COE_CONSTANTS.porchY + 1.17, 2.9);
    exportGroup.add(creamCol);
    const brickPier = setShadow(
      new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(0.42, 2.34, 0.42)), mats.brickPierMat)
    );
    brickPier.position.set(px + (px < 0 ? 0.16 : -0.16), COE_CONSTANTS.porchY + 1.17, 2.42);
    exportGroup.add(brickPier);
  }
  for (const [wx, ww] of [
    [-2.15, 2.4],
    [1.9, 2.7]
  ]) {
    const lowWall = setShadow(
      new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(ww, 0.84, 0.2)), mats.creamWallMat)
    );
    lowWall.position.set(wx, COE_CONSTANTS.porchY + 0.42, 1.08);
    exportGroup.add(lowWall);
    const topWall = setShadow(
      new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(ww, 0.8, 0.2)), mats.creamWallMat)
    );
    topWall.position.set(wx, COE_CONSTANTS.porchY + 2.48, 1.08);
    exportGroup.add(topWall);
  }
  const doorHeader = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(1.56, 0.56, 0.22)), mats.creamWallMat)
  );
  doorHeader.position.set(-0.2, COE_CONSTANTS.porchY + 2.58, 1.08);
  exportGroup.add(doorHeader);
  const addMultiPaneWindow = (cx, cy, cz, w, h, cols, rows) => {
    const glass = new THREE7.Mesh(trackGeo(new THREE7.PlaneGeometry(w, h)), mats.glassMat);
    glass.position.set(cx, cy, cz + 0.01);
    exportGroup.add(glass);
    for (const [fx, fy, fw, fh] of [
      [cx, cy + h * 0.5, w + 0.08, 0.06],
      [cx, cy - h * 0.5, w + 0.08, 0.06],
      [cx - w * 0.5, cy, 0.06, h],
      [cx + w * 0.5, cy, 0.06, h]
    ]) {
      const bar = new THREE7.Mesh(
        trackGeo(new THREE7.BoxGeometry(fw, fh, 0.09)),
        mats.darkWoodMat
      );
      bar.position.set(fx, fy, cz);
      exportGroup.add(bar);
    }
    for (let c = 1; c < cols; c++) {
      const mx = cx - w * 0.5 + w * c / cols;
      const vBar = new THREE7.Mesh(
        trackGeo(new THREE7.BoxGeometry(0.04, h, 0.07)),
        mats.darkWoodMat
      );
      vBar.position.set(mx, cy, cz);
      exportGroup.add(vBar);
    }
    for (let r = 1; r < rows; r++) {
      const my = cy - h * 0.5 + h * r / rows;
      const hBar = new THREE7.Mesh(
        trackGeo(new THREE7.BoxGeometry(w, 0.035, 0.07)),
        mats.darkWoodMat
      );
      hBar.position.set(cx, my, cz);
      exportGroup.add(hBar);
    }
  };
  addMultiPaneWindow(-1.82, COE_CONSTANTS.porchY + 1.48, 1.08, 1.18, 1.26, 3, 2);
  addMultiPaneWindow(1.52, COE_CONSTANTS.porchY + 1.48, 1.08, 1.3, 1.26, 3, 2);
  const doorW = 1.48;
  const doorH = 2.24;
  for (const side of [-1, 1]) {
    const jamb = new THREE7.Mesh(
      trackGeo(new THREE7.BoxGeometry(0.07, doorH, 0.14)),
      mats.darkWoodMat
    );
    jamb.position.set(-0.2 + side * (doorW * 0.5), COE_CONSTANTS.porchY + doorH * 0.5, 1.08);
    exportGroup.add(jamb);
    const leafPivot = new THREE7.Group();
    leafPivot.position.set(-0.2 + side * (doorW * 0.5 - 0.04), COE_CONSTANTS.porchY, 1.08);
    leafPivot.rotation.y = side * 1.15;
    exportGroup.add(leafPivot);
    const leafW = doorW * 0.47;
    const panelLower = setShadow(
      new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(leafW, 0.96, 0.05)), mats.darkWoodMat)
    );
    panelLower.position.set(-side * (leafW * 0.5), 0.48, 0);
    leafPivot.add(panelLower);
    const upperGlass = new THREE7.Mesh(
      trackGeo(new THREE7.PlaneGeometry(leafW - 0.12, 1.12)),
      mats.glassMat
    );
    upperGlass.position.set(-side * (leafW * 0.5), 1.56, 0);
    leafPivot.add(upperGlass);
    for (const [rx, ry, rw, rh] of [
      [-side * (leafW * 0.5), 2.18, leafW, 0.07],
      [-side * 0.03, 1.58, 0.06, 1.22],
      [-side * (leafW - 0.03), 1.58, 0.06, 1.22]
    ]) {
      const stile = new THREE7.Mesh(
        trackGeo(new THREE7.BoxGeometry(rw, rh, 0.05)),
        mats.darkWoodMat
      );
      stile.position.set(rx, ry, 0);
      leafPivot.add(stile);
    }
    const handle = new THREE7.Mesh(
      trackGeo(new THREE7.CylinderGeometry(0.013, 0.013, 0.3, 8)),
      mats.steelMat
    );
    handle.position.set(-side * (leafW - 0.09), 1.05, 0.04);
    leafPivot.add(handle);
  }
  const westLower = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(9.55, 0.92, 0.22)), mats.creamWallMat)
  );
  westLower.position.set(-8.12, COE_CONSTANTS.porchY + 0.46, 1.08);
  exportGroup.add(westLower);
  const westHeader = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(9.55, 0.98, 0.26)), mats.creamWallMat)
  );
  westHeader.position.set(-8.12, COE_CONSTANTS.porchY + 2.75, 1.1);
  exportGroup.add(westHeader);
  const westRoofCoping = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(9.65, 0.14, 0.32)), mats.terracottaTrimMat)
  );
  westRoofCoping.position.set(-8.12, COE_CONSTANTS.porchY + 3.28, 1.12);
  exportGroup.add(westRoofCoping);
  for (const [px, pw, mat] of [
    [-12.5, 0.85, mats.creamWallMat],
    [-9.2, 0.95, mats.creamWallMat],
    [-5.8, 1.35, mats.creamWallMat],
    [-5.05, 0.46, mats.terracottaTrimMat],
    [-3.42, 0.46, mats.terracottaTrimMat]
  ]) {
    const pier = setShadow(
      new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(pw, 1.48, 0.28)), mat)
    );
    pier.position.set(px, COE_CONSTANTS.porchY + 1.66, 1.1);
    exportGroup.add(pier);
  }
  addMultiPaneWindow(-10.85, COE_CONSTANTS.porchY + 1.66, 1.1, 2.2, 1.38, 4, 2);
  addMultiPaneWindow(-7.55, COE_CONSTANTS.porchY + 1.66, 1.1, 2.2, 1.38, 4, 2);
  addMultiPaneWindow(-4.22, COE_CONSTANTS.porchY + 1.66, 1.1, 1.15, 1.34, 3, 2);
  const eastLower = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(9.65, 0.94, 0.22)), mats.creamWallMat)
  );
  eastLower.position.set(8.08, COE_CONSTANTS.porchY + 0.47, 1.08);
  exportGroup.add(eastLower);
  const eastTerracottaBeam = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(9.75, 0.92, 0.3)), mats.terracottaTrimMat)
  );
  eastTerracottaBeam.position.set(8.08, COE_CONSTANTS.porchY + 2.74, 1.14);
  exportGroup.add(eastTerracottaBeam);
  for (const [px, pw, mat] of [
    [3.65, 0.85, mats.terracottaTrimMat],
    [6.35, 1.1, mats.creamWallMat],
    [9.15, 1.05, mats.terracottaTrimMat],
    [12.55, 0.72, mats.darkWoodMat]
  ]) {
    const pier = setShadow(
      new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(pw, 1.48, 0.28)), mat)
    );
    pier.position.set(px, COE_CONSTANTS.porchY + 1.66, 1.1);
    exportGroup.add(pier);
  }
  addMultiPaneWindow(4.95, COE_CONSTANTS.porchY + 1.66, 1.1, 1.62, 1.34, 3, 3);
  addMultiPaneWindow(7.72, COE_CONSTANTS.porchY + 1.66, 1.1, 1.62, 1.34, 3, 3);
  addMultiPaneWindow(11.15, COE_CONSTANTS.porchY + 1.66, 1.1, 1.48, 1.32, 3, 3);
  const poleBase = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.CylinderGeometry(0.18, 0.22, 0.42, 12)), mats.concreteStepMat)
  );
  poleBase.position.set(-5.3, 0.21, 1.6);
  exportGroup.add(poleBase);
  const flagpole = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.CylinderGeometry(0.032, 0.048, 7.2, 10)), mats.terracottaTrimMat)
  );
  flagpole.position.set(-5.3, 3.8, 1.6);
  exportGroup.add(flagpole);
  for (const [bx, mat] of [
    [1.68, mats.redBinMat],
    [2.05, mats.blackBinMat]
  ]) {
    const bin = setShadow(
      new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(0.32, 0.68, 0.32)), mat)
    );
    bin.position.set(bx, COE_CONSTANTS.porchY + 0.34, 2.02);
    exportGroup.add(bin);
  }
  const blueBin = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.CylinderGeometry(0.17, 0.16, 0.56, 14)), mats.blueBinMat)
  );
  blueBin.position.set(-7.15, 0.56, 1.85);
  exportGroup.add(blueBin);
  const planterWest = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(9.35, 0.42, 1.05)), mats.stonePlanterMat)
  );
  planterWest.position.set(-7.85, 0.21, 1.8);
  exportGroup.add(planterWest);
  const planterEast = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(9.65, 0.42, 1.05)), mats.stonePlanterMat)
  );
  planterEast.position.set(7.75, 0.21, 1.8);
  exportGroup.add(planterEast);
  const topiaryGeo = trackGeo(new THREE7.IcosahedronGeometry(0.42, 2));
  const topiarySpecs = [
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
    [-11.8, 0.58, 1.86, 0.86]
  ];
  const topiaryMesh = new THREE7.InstancedMesh(
    topiaryGeo,
    mats.topiaryMat,
    topiarySpecs.length
  );
  topiaryMesh.castShadow = !isSoftwareGl;
  topiaryMesh.receiveShadow = true;
  const dummy = new THREE7.Object3D();
  const cColor = new THREE7.Color();
  const shrubPalette = [2371608, 2963484, 1910292, 3880220];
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
  const leafPlaneGeo = trackGeo(new THREE7.PlaneGeometry(0.92, 0.92));
  const leafSpots = [
    [-3.1, 0.85, 2.55],
    [-3.6, 0.82, 2.6],
    [-10.9, 0.62, 4.9],
    [-11.5, 0.78, 4.6],
    [2.75, 0.78, 2.45]
  ];
  const leafInst = new THREE7.InstancedMesh(
    leafPlaneGeo,
    mats.leafCutoutMat,
    leafSpots.length * 4
  );
  let li = 0;
  for (const [lx, ly, lz] of leafSpots) {
    for (let k = 0; k < 4; k++) {
      dummy.position.set(lx + (k - 1.5) * 0.12, ly + k % 2 * 0.14, lz);
      dummy.rotation.set(-0.25, k / 4 * Math.PI, 0.15 * (k % 2 ? 1 : -1));
      dummy.scale.setScalar(0.85 + k % 3 * 0.18);
      dummy.updateMatrix();
      leafInst.setMatrixAt(li++, dummy.matrix);
    }
  }
  leafInst.instanceMatrix.needsUpdate = true;
  leafInst.computeBoundingSphere();
  exportGroup.add(leafInst);
  const treeCoords = [
    [-14.8, -8.2, 1.28],
    [-11.4, -9.2, 1.38],
    [-7.6, -8.8, 1.24],
    [-3.6, -9.3, 1.32],
    [0.5, -9.5, 1.36],
    [4.4, -9, 1.26],
    [8.2, -9.2, 1.32],
    [11.8, -8.8, 1.25],
    [15.4, -7.8, 1.28],
    [-16.2, -2.2, 1.15],
    [16, -2.5, 1.15]
  ];
  const trunkGeo = trackGeo(new THREE7.CylinderGeometry(0.22, 0.34, 4.2, 7));
  const trunkInst = new THREE7.InstancedMesh(trunkGeo, mats.treeTrunkMat, treeCoords.length);
  const canopyGeo = trackGeo(new THREE7.IcosahedronGeometry(2.35, 2));
  const canopyInst = new THREE7.InstancedMesh(
    canopyGeo,
    mats.treeCanopyMat,
    treeCoords.length * 3
  );
  canopyInst.castShadow = !isSoftwareGl;
  const canopyPalette = [1515537, 1976342, 2567448, 1317646];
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
        (4.5 + lobe % 2 * 0.9) * sc,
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
  for (const px of [-8.5, -4.12, 3.55, 8.2]) {
    const partN = setShadow(
      new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(0.18, 3.05, 2.25)), mats.interiorWallMat)
    );
    partN.position.set(px, COE_CONSTANTS.porchY + 1.525, -3.72);
    exportGroup.add(partN);
    const partS = setShadow(
      new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(0.18, 3.05, 2.1)), mats.interiorWallMat)
    );
    partS.position.set(px, COE_CONSTANTS.porchY + 1.525, -0.02);
    exportGroup.add(partS);
    const header = setShadow(
      new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(0.18, 0.72, 1.6)), mats.interiorWallMat)
    );
    header.position.set(px, COE_CONSTANTS.porchY + 2.69, -1.85);
    exportGroup.add(header);
  }
  const lobbyDesk = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(1.15, 0.88, 0.72)), mats.deskWoodMat)
  );
  lobbyDesk.position.set(-1.98, COE_CONSTANTS.porchY + 0.44, -3.05);
  exportGroup.add(lobbyDesk);
  const lobbyCab = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(1.2, 1.9, 0.48)), mats.darkWoodMat)
  );
  lobbyCab.position.set(2.08, COE_CONSTANTS.porchY + 0.95, -4.42);
  exportGroup.add(lobbyCab);
  for (const roomX of [-10.65, -6.3, 5.9, 10.55]) {
    const board = new THREE7.Mesh(
      trackGeo(new THREE7.BoxGeometry(2.6, 1.12, 0.06)),
      mats.chalkboardMat
    );
    board.position.set(roomX, COE_CONSTANTS.porchY + 1.68, -4.76);
    exportGroup.add(board);
    const podium = setShadow(
      new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(1.35, 0.78, 0.6)), mats.deskWoodMat)
    );
    podium.position.set(roomX, COE_CONSTANTS.porchY + 0.39, -3.72);
    exportGroup.add(podium);
    for (const dxOff of [-0.95, 0.95]) {
      const dx = roomX + dxOff;
      const dz = -0.55;
      const deskTop = setShadow(
        new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(0.76, 0.06, 0.5)), mats.deskWoodMat)
      );
      deskTop.position.set(dx, COE_CONSTANTS.porchY + 0.72, dz);
      exportGroup.add(deskTop);
      const deskBase = new THREE7.Mesh(
        trackGeo(new THREE7.BoxGeometry(0.68, 0.68, 0.05)),
        mats.steelMat
      );
      deskBase.position.set(dx, COE_CONSTANTS.porchY + 0.34, dz - 0.18);
      exportGroup.add(deskBase);
    }
  }
  const indoorLights = [];
  for (const lx of [-10.6, -6.3, -0.2, 5.9, 10.5]) {
    const bar = new THREE7.Mesh(
      trackGeo(new THREE7.BoxGeometry(1.3, 0.06, 0.18)),
      mats.lightFixtureMat
    );
    bar.position.set(lx, COE_CONSTANTS.porchY + 3.04, -2.1);
    roofCapGroup.add(bar);
    const pt = new THREE7.PointLight(12903116, 0.9, 10, 1.85);
    pt.position.set(lx, COE_CONSTANTS.porchY + 2.75, -2);
    group.add(pt);
    indoorLights.push(pt);
  }
  const mainRoof = setShadow(
    new THREE7.Mesh(trackGeo(new THREE7.BoxGeometry(26.2, 0.2, 6.25)), mats.roofCapMat)
  );
  mainRoof.position.set(0, 3.55, -1.9);
  roofCapGroup.add(mainRoof);
  const coeVineGeo = trackGeo(new THREE7.BoxGeometry(0.07, 1.35, 0.07));
  for (const [vx, vz] of [
    [-12.6, 1.25],
    [12.6, 1.25],
    [-2.4, 3.08],
    [2.4, 3.08]
  ]) {
    for (let s = 0; s < 2; s++) {
      const v = new THREE7.Mesh(coeVineGeo, mats.treeCanopyMat);
      v.position.set(vx + (s ? 0.12 : -0.12), COE_CONSTANTS.porchY + 0.8 + s * 1.1, vz);
      v.rotation.z = s ? -0.16 : 0.18;
      exportGroup.add(v);
    }
  }
  const coePlankGeo = trackGeo(new THREE7.BoxGeometry(2.05, 0.14, 0.05));
  for (const [bx, by, rot] of [
    [-10.85, COE_CONSTANTS.porchY + 1.52, 0.19],
    [-10.85, COE_CONSTANTS.porchY + 1.88, -0.15],
    [11.15, COE_CONSTANTS.porchY + 1.52, -0.18],
    [11.15, COE_CONSTANTS.porchY + 1.88, 0.14]
  ]) {
    const p = setShadow(new THREE7.Mesh(coePlankGeo, mats.darkWoodMat), true, false);
    p.position.set(bx, by, 1.14);
    p.rotation.z = rot;
    exportGroup.add(p);
  }
  const skipCoe = /* @__PURE__ */ new Set([roofCapGroup, lawn]);
  mergeStaticMeshesByMaterial(roofCapGroup, skipCoe, trackGeo, {
    includeTransparentDepthWriteFalse: true
  });
  mergeStaticMeshesByMaterial(exportGroup, skipCoe, trackGeo, {
    includeTransparentDepthWriteFalse: true
  });
  const triangleCount = countTriangles2(group);
  return {
    group,
    exportGroup,
    triangleCount,
    setCutaway: (cutaway) => {
      roofCapGroup.visible = !cutaway;
    },
    setStandaloneGroundVisible: (visible) => {
      lawn.visible = visible;
    },
    setIndoorLightsVisible: (visible) => {
      for (let i = 0; i < indoorLights.length; i++) {
        indoorLights[i].visible = visible;
      }
    },
    update: (elapsed, flicker, isNight = true, isActiveNear = true) => {
      for (let i = 0; i < indoorLights.length; i++) {
        const s = evaluateFlickerChannel(elapsed, i, flicker, isNight);
        indoorLights[i].intensity = !isActiveNear ? 0 : !isNight ? 0.85 : s.isOn ? 0.95 * s.factor : 0;
      }
      const fixSample = evaluateFlickerChannel(elapsed, 1, flicker, isNight);
      mats.lightFixtureMat.emissiveIntensity = !isNight ? 0.52 : fixSample.isOn ? 1.3 * fixSample.factor : 0.03;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      mats.dispose();
    }
  };
}

// src/house/houseBuilder.ts
import * as THREE10 from "three";

// src/house/exteriorBuilder.ts
import * as THREE8 from "three";
var _dummy2 = new THREE8.Object3D();
var _color2 = new THREE8.Color();
function createCrossedLeafSprayGeometry2() {
  const planes = [];
  const angles = [0, Math.PI / 3, 2 * Math.PI / 3];
  for (let i = 0; i < angles.length; i++) {
    const g = new THREE8.PlaneGeometry(0.95, 0.72, 2, 2);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const px = pos.getX(v);
      const py = pos.getY(v);
      const edgeDrop = Math.abs(px) * 0.18;
      pos.setY(v, py - edgeDrop);
      pos.setZ(v, Math.sin(px * 3.1 + i) * 0.08);
    }
    g.rotateY(angles[i]);
    g.rotateX((i - 1) * 0.24);
    g.computeVertexNormals();
    planes.push(g);
  }
  let totalVerts = 0;
  let totalIdx = 0;
  for (const p of planes) {
    totalVerts += p.attributes.position.count;
    totalIdx += p.index.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint16Array(totalIdx);
  let vOffset = 0;
  let iOffset = 0;
  for (const p of planes) {
    const count = p.attributes.position.count;
    positions.set(p.attributes.position.array, vOffset * 3);
    normals.set(p.attributes.normal.array, vOffset * 3);
    uvs.set(p.attributes.uv.array, vOffset * 2);
    const idxArr = p.index.array;
    for (let k = 0; k < idxArr.length; k++) {
      indices[iOffset + k] = idxArr[k] + vOffset;
    }
    vOffset += count;
    iOffset += idxArr.length;
    p.dispose();
  }
  const merged = new THREE8.BufferGeometry();
  merged.setAttribute("position", new THREE8.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE8.BufferAttribute(normals, 3));
  merged.setAttribute("uv", new THREE8.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE8.BufferAttribute(indices, 1));
  return merged;
}
function buildExteriorEnvironment(mats, trackGeo, setShadow) {
  const group = new THREE8.Group();
  group.name = "ExteriorHorrorGrounds";
  const GROUND_Y = -0.16;
  const rng = createSeededRng(4049);
  const pathPoints = [
    new THREE8.Vector3(0, GROUND_Y + 0.014, 8.3),
    new THREE8.Vector3(-0.22, GROUND_Y + 0.014, 10.6),
    new THREE8.Vector3(0.24, GROUND_Y + 0.014, 13),
    new THREE8.Vector3(0, GROUND_Y + 0.014, 15.4)
  ];
  const pathCurve = new THREE8.CatmullRomCurve3(pathPoints);
  const pathSampleCount = 26;
  const pathSteppingGeo = trackGeo(new THREE8.CylinderGeometry(0.95, 1.08, 0.03, 9));
  for (let i = 0; i <= pathSampleCount; i++) {
    const pt = pathCurve.getPoint(i / pathSampleCount);
    const pad = new THREE8.Mesh(pathSteppingGeo, mats.dirtPathMat);
    pad.position.set(pt.x, GROUND_Y + 0.012, pt.z);
    pad.scale.set(0.88 + rng() * 0.28, 1, 0.72 + rng() * 0.2);
    pad.rotation.y = rng() * Math.PI;
    pad.receiveShadow = true;
    group.add(pad);
  }
  const postGeo = trackGeo(new THREE8.BoxGeometry(0.11, 1.05, 0.11));
  const railGeo = trackGeo(new THREE8.BoxGeometry(2.2, 0.06, 0.05));
  const picketGeo = trackGeo(new THREE8.BoxGeometry(0.08, 0.86, 0.03));
  for (const [startX, endX] of [
    [-8.6, -2],
    [2, 8.6]
  ]) {
    const spans = 3;
    const step = (endX - startX) / spans;
    for (let s = 0; s <= spans; s++) {
      const px = startX + s * step;
      const post = setShadow(new THREE8.Mesh(postGeo, mats.oakWoodMat));
      post.position.set(px, GROUND_Y + 0.5, 10.4);
      post.rotation.z = (rng() - 0.5) * 0.16;
      post.rotation.x = (rng() - 0.5) * 0.08;
      group.add(post);
      if (s < spans) {
        const midX = px + step * 0.5;
        for (const ry of [0.34, 0.74]) {
          const rail = setShadow(new THREE8.Mesh(railGeo, mats.oakWoodMat));
          rail.position.set(midX, GROUND_Y + ry, 10.4);
          rail.rotation.z = (rng() - 0.5) * 0.05;
          group.add(rail);
        }
        for (let k = 1; k <= 5; k++) {
          if (rng() < 0.24) continue;
          const pMesh = setShadow(new THREE8.Mesh(picketGeo, mats.oakWoodMat));
          pMesh.position.set(px + step * k / 6, GROUND_Y + 0.44 + (rng() - 0.5) * 0.07, 10.44);
          pMesh.rotation.z = (rng() - 0.5) * 0.22;
          group.add(pMesh);
        }
      }
    }
  }
  const oakTrees = [
    // Flanking the front yard wide enough so porch, fence, poles & wires remain 100% unobstructed
    { x: -6.9, z: 8.4, height: 6.1, radius: 0.25, leanX: 0.09, leanZ: 0.04, yaw: 0.4, bare: false },
    { x: 7.4, z: 8.6, height: 5.9, radius: 0.24, leanX: -0.08, leanZ: 0.03, yaw: 2.1, bare: true },
    { x: -8.3, z: -3.2, height: 6.8, radius: 0.28, leanX: 0.06, leanZ: -0.04, yaw: 0.9, bare: false },
    { x: 8.5, z: -2.2, height: 7, radius: 0.29, leanX: -0.05, leanZ: 0.04, yaw: 2.3, bare: false },
    { x: -8.8, z: 3.4, height: 6.4, radius: 0.26, leanX: 0.07, leanZ: 0.05, yaw: 4.1, bare: true },
    { x: 9, z: 4.3, height: 6.5, radius: 0.26, leanX: -0.06, leanZ: -0.04, yaw: 3.1, bare: false },
    { x: -7.4, z: -8.6, height: 7.6, radius: 0.32, leanX: 0.04, leanZ: 0.06, yaw: 5, bare: false },
    { x: 7.4, z: -8.4, height: 7.4, radius: 0.3, leanX: -0.05, leanZ: 0.05, yaw: 1.2, bare: true }
  ];
  const pineTrees = [
    { x: -0.6, z: -9.8, height: 8.4, radius: 0.22, leanX: 0.03, leanZ: 0.02, yaw: 0.8 },
    { x: -11.6, z: -6.8, height: 8.8, radius: 0.24, leanX: -0.04, leanZ: 0.02, yaw: 1.7 },
    { x: 11.4, z: -6.2, height: 8.6, radius: 0.23, leanX: 0.03, leanZ: -0.03, yaw: 2.9 },
    { x: -15.5, z: 2.2, height: 8.4, radius: 0.22, leanX: 0.04, leanZ: -0.02, yaw: 4.2 },
    { x: 11.8, z: 10.4, height: 8.9, radius: 0.24, leanX: -0.03, leanZ: 0.04, yaw: 0.5 }
  ];
  let attempts = 0;
  while (oakTrees.length + pineTrees.length < 44 && attempts < 300) {
    attempts++;
    const angle = rng() * Math.PI * 2;
    const dist = 11.5 + rng() * 14;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    if (tz > 14) continue;
    if (Math.abs(tx) < 6.4 && tz > 6.5) continue;
    if (tx > 6.5 && tz > 7 && tx < 16.5 && tz < 17) continue;
    if (tx < -6.5 && tz > 7 && tx > -17 && tz < 17) continue;
    const tooClose = oakTrees.some((t) => Math.hypot(t.x - tx, t.z - tz) < 2.8) || pineTrees.some((t) => Math.hypot(t.x - tx, t.z - tz) < 2.8);
    if (tooClose) continue;
    if (rng() < 0.48) {
      oakTrees.push({
        x: tx,
        z: tz,
        height: 5.8 + rng() * 3,
        radius: 0.2 + rng() * 0.12,
        leanX: (rng() - 0.5) * 0.14,
        leanZ: (rng() - 0.5) * 0.14,
        yaw: rng() * Math.PI * 2,
        bare: rng() < 0.35
      });
    } else {
      pineTrees.push({
        x: tx,
        z: tz,
        height: 7.4 + rng() * 3.2,
        radius: 0.18 + rng() * 0.08,
        leanX: (rng() - 0.5) * 0.08,
        leanZ: (rng() - 0.5) * 0.08,
        yaw: rng() * Math.PI * 2
      });
    }
  }
  const trunkGeo = trackGeo(new THREE8.CylinderGeometry(0.38, 1, 1, 8));
  const rootGeo = trackGeo(new THREE8.CylinderGeometry(0.24, 1, 1, 6));
  const branchGeo = trackGeo(new THREE8.CylinderGeometry(0.2, 0.72, 1, 6));
  const leafSprayGeo = trackGeo(createCrossedLeafSprayGeometry2());
  const pineTierGeo = trackGeo(new THREE8.ConeGeometry(1, 1, 8, 1, false));
  const barkPalette = [4010796, 3024674, 4667952, 2564897];
  const leafPalette = [1845272, 2633756, 3876887, 1450008, 4533530];
  const pinePalette = [1055763, 1450775, 1647897, 923666];
  const isInsideCompactLot = (tx, tz) => tx >= -10.5 && tx <= 7.6 && tz >= -7.5 && tz <= 13.5;
  const innerOakTrees = oakTrees.filter((t) => isInsideCompactLot(t.x, t.z));
  const outerOakTrees = oakTrees.filter((t) => !isInsideCompactLot(t.x, t.z));
  const innerPineTrees = pineTrees.filter((p) => isInsideCompactLot(p.x, p.z));
  const outerPineTrees = pineTrees.filter((p) => !isInsideCompactLot(p.x, p.z));
  const outerWoodsGroup = new THREE8.Group();
  outerWoodsGroup.name = "HouseOuterWoodsPerimeter";
  group.add(outerWoodsGroup);
  const buildOakBatch = (batch, targetParent) => {
    const oakCount = batch.length;
    if (oakCount === 0) return;
    const oakTrunkIM = new THREE8.InstancedMesh(trunkGeo, mats.barkMat, oakCount);
    const oakRootIM = new THREE8.InstancedMesh(rootGeo, mats.barkMat, oakCount * 3);
    const oakBranchIM = new THREE8.InstancedMesh(branchGeo, mats.barkMat, oakCount * 4);
    const oakTwigIM = new THREE8.InstancedMesh(branchGeo, mats.barkMat, oakCount * 8);
    const oakSprayIM = new THREE8.InstancedMesh(leafSprayGeo, mats.leafSprayMat, oakCount * 8);
    oakTrunkIM.castShadow = oakTrunkIM.receiveShadow = true;
    oakBranchIM.castShadow = true;
    oakSprayIM.castShadow = oakSprayIM.receiveShadow = true;
    let rIdx = 0;
    let bIdx = 0;
    let twIdx = 0;
    let spIdx = 0;
    for (let i = 0; i < batch.length; i++) {
      const t = batch[i];
      _dummy2.position.set(t.x, GROUND_Y + t.height * 0.45 - 0.05, t.z);
      _dummy2.rotation.set(t.leanZ, t.yaw, t.leanX);
      _dummy2.scale.set(t.radius, t.height * 0.9, t.radius);
      _dummy2.updateMatrix();
      oakTrunkIM.setMatrixAt(i, _dummy2.matrix);
      _color2.setHex(barkPalette[i % barkPalette.length]);
      oakTrunkIM.setColorAt(i, _color2);
      for (let r = 0; r < 3; r++) {
        const rAng = t.yaw + r * Math.PI * 2 / 3 + rng() * 0.5;
        _dummy2.position.set(
          t.x + Math.cos(rAng) * t.radius * 0.85,
          GROUND_Y + 0.34,
          t.z + Math.sin(rAng) * t.radius * 0.85
        );
        _dummy2.rotation.set(Math.sin(rAng) * 0.55, rAng, -Math.cos(rAng) * 0.55);
        _dummy2.scale.set(t.radius * 0.62, 0.95, t.radius * 0.62);
        _dummy2.updateMatrix();
        oakRootIM.setMatrixAt(rIdx, _dummy2.matrix);
        oakRootIM.setColorAt(rIdx, _color2);
        rIdx++;
      }
      for (let b = 0; b < 4; b++) {
        const bAng = t.yaw + b * Math.PI * 2 / 4 + (rng() - 0.5) * 0.45;
        const bFrac = 0.5 + b / 4 * 0.36;
        const bLen = t.height * (0.34 + rng() * 0.14);
        const bY = GROUND_Y + t.height * bFrac;
        const tilt = 0.65 + rng() * 0.35;
        const dirX = Math.cos(bAng);
        const dirZ = Math.sin(bAng);
        _dummy2.position.set(t.x + dirX * (bLen * 0.42), bY + bLen * 0.22, t.z + dirZ * (bLen * 0.42));
        _dummy2.rotation.set(0, -bAng, 0);
        _dummy2.rotateZ(-tilt);
        _dummy2.scale.set(t.radius * 0.42, bLen, t.radius * 0.42);
        _dummy2.updateMatrix();
        oakBranchIM.setMatrixAt(bIdx, _dummy2.matrix);
        oakBranchIM.setColorAt(bIdx, _color2);
        bIdx++;
        for (let tw = 0; tw < 2; tw++) {
          const twAng = bAng + (tw === 0 ? 0.55 : -0.58) + (rng() - 0.5) * 0.25;
          const twLen = bLen * (0.55 + rng() * 0.22);
          const startDist = bLen * (0.58 + tw * 0.2);
          const sx = t.x + dirX * startDist;
          const sz = t.z + dirZ * startDist;
          const sy = bY + bLen * 0.42;
          _dummy2.position.set(
            sx + Math.cos(twAng) * twLen * 0.4,
            sy + twLen * 0.24,
            sz + Math.sin(twAng) * twLen * 0.4
          );
          _dummy2.rotation.set(0, -twAng, 0);
          _dummy2.rotateZ(-(0.48 + rng() * 0.45));
          _dummy2.scale.set(t.radius * 0.2, twLen, t.radius * 0.2);
          _dummy2.updateMatrix();
          oakTwigIM.setMatrixAt(twIdx, _dummy2.matrix);
          oakTwigIM.setColorAt(twIdx, _color2);
          twIdx++;
          const showSpray = !t.bare || tw === 0;
          const sc = showSpray ? t.bare ? 0.42 + rng() * 0.25 : 0.9 + rng() * 0.6 : 1e-3;
          _dummy2.position.set(
            sx + Math.cos(twAng) * twLen * 0.78,
            sy + twLen * 0.42,
            sz + Math.sin(twAng) * twLen * 0.78
          );
          _dummy2.rotation.set((rng() - 0.5) * 0.5, rng() * Math.PI * 2, (rng() - 0.5) * 0.5);
          _dummy2.scale.set(sc * 1.1, sc, sc * 1.1);
          _dummy2.updateMatrix();
          oakSprayIM.setMatrixAt(spIdx, _dummy2.matrix);
          _color2.setHex(leafPalette[(spIdx + i) % leafPalette.length]);
          oakSprayIM.setColorAt(spIdx, _color2);
          _color2.setHex(barkPalette[i % barkPalette.length]);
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
  const buildPineBatch = (batch, targetParent) => {
    const pineCount = batch.length;
    if (pineCount === 0) return;
    const pineTrunkIM = new THREE8.InstancedMesh(trunkGeo, mats.barkMat, pineCount);
    const pineTierIM = new THREE8.InstancedMesh(pineTierGeo, mats.foliageMat, pineCount * 4);
    pineTrunkIM.castShadow = pineTrunkIM.receiveShadow = true;
    pineTierIM.castShadow = pineTierIM.receiveShadow = true;
    let ptIdx = 0;
    for (let i = 0; i < batch.length; i++) {
      const p = batch[i];
      _dummy2.position.set(p.x, GROUND_Y + p.height * 0.45, p.z);
      _dummy2.rotation.set(p.leanZ, p.yaw, p.leanX);
      _dummy2.scale.set(p.radius, p.height * 0.9, p.radius);
      _dummy2.updateMatrix();
      pineTrunkIM.setMatrixAt(i, _dummy2.matrix);
      _color2.setHex(barkPalette[(i + 1) % barkPalette.length]);
      pineTrunkIM.setColorAt(i, _color2);
      for (let tier = 0; tier < 4; tier++) {
        const frac = tier / 3;
        const tierY = GROUND_Y + p.height * (0.34 + frac * 0.52);
        const tierRad = (1.65 - frac * 0.92) * (0.88 + rng() * 0.24);
        const tierH = p.height * (0.3 - frac * 0.08);
        _dummy2.position.set(p.x + p.leanX * tier * 0.2, tierY, p.z + p.leanZ * tier * 0.2);
        _dummy2.rotation.set(p.leanZ * 1.4, p.yaw + tier * 0.7, p.leanX * 1.4);
        _dummy2.scale.set(tierRad, tierH, tierRad);
        _dummy2.updateMatrix();
        pineTierIM.setMatrixAt(ptIdx, _dummy2.matrix);
        _color2.setHex(pinePalette[(ptIdx + i) % pinePalette.length]);
        pineTierIM.setColorAt(ptIdx, _color2);
        ptIdx++;
      }
    }
    pineTrunkIM.computeBoundingSphere();
    pineTierIM.computeBoundingSphere();
    targetParent.add(pineTrunkIM, pineTierIM);
  };
  buildPineBatch(innerPineTrees, group);
  buildPineBatch(outerPineTrees, outerWoodsGroup);
  const poles = [
    {
      name: "Pole_SW_Road",
      x: -4.8,
      z: 11.4,
      rotY: 0.08,
      leanX: 0.035,
      leanZ: -0.02,
      hasTransformer: true,
      hasStreetLamp: true
    },
    {
      name: "Pole_SE_Road",
      x: 4.8,
      z: 11.4,
      rotY: -0.06,
      leanX: -0.03,
      leanZ: 0.02,
      hasStreetLamp: true
    },
    {
      name: "Pole_East_Woods",
      x: 10.2,
      z: 1.8,
      rotY: Math.PI * 0.48,
      leanX: 0.04,
      leanZ: 0.03,
      hasTransformer: true
    },
    {
      name: "Pole_West_Woods",
      x: -10.2,
      z: 1.8,
      rotY: -Math.PI * 0.48,
      leanX: -0.04,
      leanZ: -0.025
    },
    {
      name: "Pole_North_Back",
      x: -8.2,
      z: -9.8,
      rotY: 0.35,
      leanX: 0.05,
      leanZ: 0.03
    }
  ];
  const poleHeight = 7.9;
  const poleShaftGeo = trackGeo(new THREE8.CylinderGeometry(0.11, 0.16, poleHeight, 10));
  const poleMoundGeo = trackGeo(new THREE8.CylinderGeometry(0.24, 0.38, 0.22, 9));
  const crossArmGeo = trackGeo(new THREE8.BoxGeometry(1.92, 0.11, 0.11));
  const braceGeo = trackGeo(new THREE8.BoxGeometry(0.04, 0.72, 0.04));
  const stepPegGeo = trackGeo(new THREE8.CylinderGeometry(0.014, 0.014, 0.22, 6));
  const insulatorBaseGeo = trackGeo(new THREE8.CylinderGeometry(0.038, 0.052, 0.14, 8));
  const insulatorRibGeo = trackGeo(new THREE8.CylinderGeometry(0.062, 0.062, 0.03, 8));
  const xformerDrumGeo = trackGeo(new THREE8.CylinderGeometry(0.24, 0.24, 0.66, 10));
  const streetLampBulbs = [];
  const insulatorWorldAnchors = [];
  for (let pIdx = 0; pIdx < poles.length; pIdx++) {
    const spec = poles[pIdx];
    const poleGroup = new THREE8.Group();
    poleGroup.name = spec.name;
    poleGroup.position.set(spec.x, GROUND_Y, spec.z);
    poleGroup.rotation.set(spec.leanZ, spec.rotY, spec.leanX);
    group.add(poleGroup);
    const mound = setShadow(new THREE8.Mesh(poleMoundGeo, mats.dirtPathMat), false, true);
    mound.position.set(0, 0.11, 0);
    poleGroup.add(mound);
    const shaft = setShadow(new THREE8.Mesh(poleShaftGeo, mats.utilityPoleMat));
    shaft.position.set(0, poleHeight * 0.5, 0);
    poleGroup.add(shaft);
    for (let s = 0; s < 7; s++) {
      const side = s % 2 === 0 ? 1 : -1;
      const peg = new THREE8.Mesh(stepPegGeo, mats.rustedIronMat);
      peg.rotation.z = Math.PI * 0.5;
      peg.position.set(side * 0.17, 2.1 + s * 0.62, 0);
      poleGroup.add(peg);
    }
    const armY = poleHeight - 0.55;
    const arm = setShadow(new THREE8.Mesh(crossArmGeo, mats.utilityPoleMat));
    arm.position.set(0, armY, 0.08);
    poleGroup.add(arm);
    for (const bx of [-0.36, 0.36]) {
      const brace = new THREE8.Mesh(braceGeo, mats.rustedIronMat);
      brace.position.set(bx, armY - 0.25, 0.08);
      brace.rotation.z = bx < 0 ? -0.78 : 0.78;
      poleGroup.add(brace);
    }
    poleGroup.updateMatrixWorld(true);
    const anchors = [];
    for (const ix of [-0.78, 0, 0.78]) {
      const ins = new THREE8.Mesh(insulatorBaseGeo, mats.ceramicInsulatorMat);
      ins.position.set(ix, armY + 0.12, 0.08);
      poleGroup.add(ins);
      const rib = new THREE8.Mesh(insulatorRibGeo, mats.ceramicInsulatorMat);
      rib.position.set(ix, armY + 0.13, 0.08);
      poleGroup.add(rib);
      const worldAnchor = new THREE8.Vector3(ix, armY + 0.19, 0.08).applyMatrix4(poleGroup.matrixWorld);
      anchors.push(worldAnchor);
    }
    insulatorWorldAnchors.push(anchors);
    if (spec.hasTransformer) {
      const drum = setShadow(new THREE8.Mesh(xformerDrumGeo, mats.rustedIronMat));
      drum.position.set(-0.34, armY - 1.15, -0.02);
      poleGroup.add(drum);
      const bracket = new THREE8.Mesh(
        trackGeo(new THREE8.BoxGeometry(0.32, 0.08, 0.14)),
        mats.darkSteelMat
      );
      bracket.position.set(-0.16, armY - 1.15, 0);
      poleGroup.add(bracket);
      for (const bx of [-0.42, -0.26]) {
        const bush = new THREE8.Mesh(
          trackGeo(new THREE8.CylinderGeometry(0.03, 0.035, 0.16, 6)),
          mats.ceramicInsulatorMat
        );
        bush.position.set(bx, armY - 0.76, -0.02);
        poleGroup.add(bush);
      }
    }
    if (spec.hasStreetLamp) {
      const inwardDir = spec.x < 0 ? 1 : -1;
      const lampCurve = new THREE8.CatmullRomCurve3([
        new THREE8.Vector3(0, armY - 1.75, 0),
        new THREE8.Vector3(inwardDir * 0.28, armY - 1.48, -0.45),
        new THREE8.Vector3(inwardDir * 0.52, armY - 1.42, -1.05),
        new THREE8.Vector3(inwardDir * 0.58, armY - 1.56, -1.25)
      ]);
      const armTube = setShadow(
        new THREE8.Mesh(trackGeo(new THREE8.TubeGeometry(lampCurve, 10, 0.032, 6, false)), mats.rustedIronMat)
      );
      poleGroup.add(armTube);
      const hood = setShadow(
        new THREE8.Mesh(trackGeo(new THREE8.ConeGeometry(0.24, 0.14, 10, 1, true)), mats.darkSteelMat)
      );
      hood.position.set(inwardDir * 0.58, armY - 1.6, -1.25);
      poleGroup.add(hood);
      const bulb = new THREE8.Mesh(
        trackGeo(new THREE8.SphereGeometry(0.075, 8, 6)),
        mats.streetLampBulbMat
      );
      bulb.position.set(inwardDir * 0.58, armY - 1.66, -1.25);
      poleGroup.add(bulb);
      streetLampBulbs.push(bulb);
    }
  }
  const addSaggingWire = (a, b, sag, radius = 0.018) => {
    const mid = new THREE8.Vector3().addVectors(a, b).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE8.QuadraticBezierCurve3(a, mid, b);
    const tube = new THREE8.Mesh(
      trackGeo(new THREE8.TubeGeometry(curve, 14, radius, 5, false)),
      mats.cableMat
    );
    group.add(tube);
  };
  const wireSpans = [
    [3, 0, 0.85],
    // West -> SW Road
    [0, 1, 0.92],
    // SW Road -> SE Road
    [1, 2, 0.88],
    // SE Road -> East Woods
    [3, 4, 1.05]
    // West -> North Back
  ];
  for (const [pA, pB, sag] of wireSpans) {
    for (let w = 0; w < 3; w++) {
      addSaggingWire(insulatorWorldAnchors[pA][w], insulatorWorldAnchors[pB][w], sag + w * 0.06);
    }
  }
  const houseWeatherhead = new THREE8.Vector3(6.05, 5.75, 5.55);
  const weatherheadPipe = new THREE8.Mesh(
    trackGeo(new THREE8.CylinderGeometry(0.032, 0.032, 0.48, 6)),
    mats.darkSteelMat
  );
  weatherheadPipe.position.set(6.05, 5.62, 5.55);
  weatherheadPipe.rotation.z = -0.35;
  group.add(weatherheadPipe);
  addSaggingWire(insulatorWorldAnchors[1][0], houseWeatherhead, 0.62, 0.015);
  addSaggingWire(
    insulatorWorldAnchors[1][1],
    houseWeatherhead.clone().add(new THREE8.Vector3(0, -0.06, -0.08)),
    0.68,
    0.014
  );
  const danglePivot = new THREE8.Group();
  danglePivot.position.copy(insulatorWorldAnchors[2][2]);
  group.add(danglePivot);
  const snappedCurve = new THREE8.CatmullRomCurve3([
    new THREE8.Vector3(0, 0, 0),
    new THREE8.Vector3(-0.35, -1.8, 0.45),
    new THREE8.Vector3(-0.55, -4.1, 0.25),
    new THREE8.Vector3(-0.42, -5.85, 0.55)
  ]);
  const snappedCable = new THREE8.Mesh(
    trackGeo(new THREE8.TubeGeometry(snappedCurve, 12, 0.015, 5, false)),
    mats.cableMat
  );
  danglePivot.add(snappedCable);
  const vineStemGeoPaths = [
    [
      new THREE8.Vector3(-2.02, GROUND_Y + 0.05, 7.88),
      new THREE8.Vector3(-1.88, 0.8, 7.76),
      new THREE8.Vector3(-2.03, 1.75, 7.89),
      new THREE8.Vector3(-1.89, 2.7, 7.78)
    ],
    [
      new THREE8.Vector3(2.02, GROUND_Y + 0.05, 7.88),
      new THREE8.Vector3(1.88, 1, 7.75),
      new THREE8.Vector3(2.01, 2.05, 7.9),
      new THREE8.Vector3(1.9, 2.8, 7.78)
    ],
    [
      new THREE8.Vector3(-6.12, GROUND_Y + 0.05, 5.74),
      new THREE8.Vector3(-6.14, 1.4, 5.55),
      new THREE8.Vector3(-6.04, 2.9, 5.74),
      new THREE8.Vector3(-6.14, 4.4, 5.62)
    ],
    [
      new THREE8.Vector3(6.12, GROUND_Y + 0.05, 5.74),
      new THREE8.Vector3(6.02, 1.2, 5.74),
      new THREE8.Vector3(6.14, 2.6, 5.52),
      new THREE8.Vector3(6.06, 4.1, 5.74)
    ]
  ];
  const vineLeafSpots = [];
  for (const pts of vineStemGeoPaths) {
    const vCurve = new THREE8.CatmullRomCurve3(pts);
    const vineMesh = new THREE8.Mesh(
      trackGeo(new THREE8.TubeGeometry(vCurve, 16, 0.022, 5, false)),
      mats.barkMat
    );
    group.add(vineMesh);
    for (let k = 1; k <= 14; k++) {
      vineLeafSpots.push(vCurve.getPoint(k / 15));
    }
  }
  const bushTufts = 76;
  const totalFoliageCount = bushTufts + vineLeafSpots.length;
  const bushIM = new THREE8.InstancedMesh(leafSprayGeo, mats.leafSprayMat, totalFoliageCount);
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
      bx = Math.max(-12, Math.min(7.2, Math.cos(ang) * dist));
      bz = Math.max(-7.2, Math.min(13.6, Math.sin(ang) * dist));
      if (Math.abs(bx) < 2.2 && bz > 5.5) bx += bx < 0 ? -2.4 : 2.4;
    }
    const sc = 0.72 + rng() * 0.95;
    _dummy2.position.set(bx, GROUND_Y + sc * 0.28, bz);
    _dummy2.rotation.set(rng() * 0.35, rng() * Math.PI * 2, rng() * 0.35);
    _dummy2.scale.set(sc * 1.15, sc * 0.85, sc * 1.15);
    _dummy2.updateMatrix();
    bushIM.setMatrixAt(fIdx, _dummy2.matrix);
    _color2.setHex(leafPalette[b % leafPalette.length]);
    bushIM.setColorAt(fIdx, _color2);
    fIdx++;
  }
  for (let v = 0; v < vineLeafSpots.length; v++) {
    const vp = vineLeafSpots[v];
    _dummy2.position.set(
      vp.x + (rng() - 0.5) * 0.14,
      vp.y + (rng() - 0.5) * 0.08,
      vp.z + (rng() - 0.5) * 0.14
    );
    _dummy2.rotation.set(rng() * 1.4, rng() * Math.PI * 2, rng() * 1.4);
    const sc = 0.26 + rng() * 0.16;
    _dummy2.scale.set(sc, sc * 0.8, sc);
    _dummy2.updateMatrix();
    bushIM.setMatrixAt(fIdx, _dummy2.matrix);
    _color2.setHex(leafPalette[(v + 1) % leafPalette.length]);
    bushIM.setColorAt(fIdx, _color2);
    fIdx++;
  }
  bushIM.computeBoundingSphere();
  group.add(bushIM);
  const leafShape = new THREE8.Shape();
  leafShape.moveTo(0, -0.09);
  leafShape.quadraticCurveTo(0.055, -0.02, 0.032, 0.05);
  leafShape.lineTo(0, 0.1);
  leafShape.lineTo(-0.032, 0.05);
  leafShape.quadraticCurveTo(-0.055, -0.02, 0, -0.09);
  const singleLeafGeo = trackGeo(new THREE8.ShapeGeometry(leafShape));
  singleLeafGeo.rotateX(-Math.PI * 0.5);
  const groundLeafCount = 420;
  const fallenLeafIM = new THREE8.InstancedMesh(singleLeafGeo, mats.fallenLeafMat, groundLeafCount);
  fallenLeafIM.receiveShadow = true;
  const deadLeafPalette = [7227174, 5519391, 8015398, 3879712, 8739372, 3089691];
  for (let l = 0; l < groundLeafCount; l++) {
    let lx = 0;
    let lz = 0;
    let ly = GROUND_Y + 0.028 + rng() * 0.015;
    if (l < 42) {
      lx = (rng() - 0.5) * 4;
      lz = 5.75 + rng() * 2.1;
      ly = 0.022 + rng() * 8e-3;
    } else if (l < 150) {
      lx = (rng() - 0.5) * 14;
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
    _dummy2.position.set(lx, ly, lz);
    _dummy2.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
    _dummy2.scale.set(sc, 1, sc);
    _dummy2.updateMatrix();
    fallenLeafIM.setMatrixAt(l, _dummy2.matrix);
    _color2.setHex(deadLeafPalette[l % deadLeafPalette.length]);
    fallenLeafIM.setColorAt(l, _color2);
  }
  fallenLeafIM.computeBoundingSphere();
  group.add(fallenLeafIM);
  const driftingCount = 28;
  const driftingLeaves = [];
  const driftingIM = new THREE8.InstancedMesh(singleLeafGeo, mats.fallenLeafMat, driftingCount);
  driftingIM.frustumCulled = false;
  for (let d = 0; d < driftingCount; d++) {
    const leaf = {
      baseX: (rng() - 0.5) * 18,
      baseY: 0.4 + rng() * 4.8,
      baseZ: 6.2 + rng() * 7.2,
      phase: rng() * Math.PI * 2,
      speed: 0.35 + rng() * 0.45,
      swayRadius: 0.6 + rng() * 1.2,
      rotSpeed: (rng() - 0.5) * 2.6
    };
    if (d % 3 === 0) {
      leaf.baseZ = -7.5 - rng() * 5;
    }
    driftingLeaves.push(leaf);
    _color2.setHex(deadLeafPalette[d % deadLeafPalette.length]);
    driftingIM.setColorAt(d, _color2);
  }
  driftingIM.computeBoundingSphere();
  group.add(driftingIM);
  return {
    group,
    setOuterWoodsVisible: (visible) => {
      outerWoodsGroup.visible = visible;
    },
    update: (elapsed, flicker) => {
      danglePivot.rotation.z = Math.sin(elapsed * 1.35) * 0.08 + Math.cos(elapsed * 2.2) * 0.03;
      danglePivot.rotation.x = Math.cos(elapsed * 1.05) * 0.04;
      if (flicker && streetLampBulbs.length > 0) {
        const wave = Math.sin(elapsed * 29) * 0.45 + Math.cos(elapsed * 43) * 0.4;
        mats.streetLampBulbMat.emissiveIntensity = wave < -0.25 ? 0.25 : 2.8;
      } else {
        mats.streetLampBulbMat.emissiveIntensity = 2.5;
      }
      for (let i = 0; i < driftingLeaves.length; i++) {
        const lf = driftingLeaves[i];
        const cycle = (elapsed * lf.speed + lf.phase) % 6;
        const fallFrac = cycle / 6;
        const y = lf.baseY * (1 - fallFrac) + 0.12;
        const x = lf.baseX + Math.sin(elapsed * 1.2 + lf.phase) * lf.swayRadius;
        const z = lf.baseZ + Math.cos(elapsed * 0.9 + lf.phase) * (lf.swayRadius * 0.7);
        _dummy2.position.set(x, y, z);
        _dummy2.rotation.set(
          Math.sin(elapsed * 2.4 + lf.phase) * 0.8,
          elapsed * lf.rotSpeed,
          Math.cos(elapsed * 2.1 + lf.phase) * 0.7
        );
        _dummy2.scale.set(1.35, 1.35, 1.35);
        _dummy2.updateMatrix();
        driftingIM.setMatrixAt(i, _dummy2.matrix);
      }
      driftingIM.instanceMatrix.needsUpdate = true;
    }
  };
}

// src/house/materials.ts
import * as THREE9 from "three";
function hash2D(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ n >>> 13) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ n >>> 16) >>> 0) / 4294967295;
}
function valueNoise2D(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm2D(x, y, seed, octaves = 4) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise2D(x * freq, y * freq, seed + i * 97);
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return value / norm;
}
function tileableFbmXY(u, v, scale, seed, octaves = 4) {
  const au = u * Math.PI * 2;
  const av = v * Math.PI * 2;
  const x1 = Math.cos(au) * scale * 0.5 + Math.cos(av) * scale * 0.35 + 14;
  const y1 = Math.sin(au) * scale * 0.5 + Math.sin(av) * scale * 0.35 + 14;
  const x2 = Math.cos(au + av) * scale * 0.32 + 28;
  const y2 = Math.sin(au - av) * scale * 0.32 + 28;
  return (fbm2D(x1, y1, seed, octaves) + fbm2D(x2, y2, seed + 131, octaves)) * 0.5;
}
function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
function createHouseMaterials(maxAnisotropy, studyDigit) {
  const textures = [];
  const materials = [];
  const trackTex = (canvas, srgb, rx = 1, ry = 1) => {
    const tex = new THREE9.CanvasTexture(canvas);
    tex.wrapS = THREE9.RepeatWrapping;
    tex.wrapT = THREE9.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = Math.min(8, maxAnisotropy);
    if (srgb) tex.colorSpace = THREE9.SRGBColorSpace;
    tex.needsUpdate = true;
    textures.push(tex);
    return tex;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };
  const wfSize = 512;
  const wfCanvas = document.createElement("canvas");
  const wfRoughCanvas = document.createElement("canvas");
  wfCanvas.width = wfRoughCanvas.width = wfSize;
  wfCanvas.height = wfRoughCanvas.height = wfSize;
  const wfCtx = wfCanvas.getContext("2d");
  const wfrCtx = wfRoughCanvas.getContext("2d");
  const wfImg = wfCtx.createImageData(wfSize, wfSize);
  const wfrImg = wfrCtx.createImageData(wfSize, wfSize);
  const plankRows = 8;
  const plankH = wfSize / plankRows;
  for (let y = 0; y < wfSize; y++) {
    const v = y / wfSize;
    const row = Math.floor(y / plankH);
    const rowEdge = y % plankH < 2 || y % plankH > plankH - 2;
    const rowOffset = row % 2 * 0.5;
    for (let x = 0; x < wfSize; x++) {
      const u = x / wfSize;
      const idx = (y * wfSize + x) * 4;
      const uShifted = (u + rowOffset) % 1;
      const col = Math.floor(uShifted * 2);
      const colEdge = Math.floor(uShifted * 256) % 128 < 2;
      const plankSeed = row * 17 + col * 31;
      const grain = Math.sin(v * 96 + tileableFbmXY(u, v, 5, 29 + plankSeed, 3) * 8) * 0.5 + 0.5;
      const grime = tileableFbmXY(u, v, 3.2, 71, 4);
      const stain = smoothstep(0.62, 0.8, tileableFbmXY(u, v, 2.4, 313, 3));
      const plankTone = 0.82 + hash2D(row, col, 99) * 0.34;
      const seamFactor = rowEdge || colEdge ? 0.32 : 1;
      const lum = (30 + grain * 18 - grime * 11) * plankTone * seamFactor;
      wfImg.data[idx] = Math.max(8, Math.min(95, lum + 15 + stain * 18));
      wfImg.data[idx + 1] = Math.max(6, Math.min(82, (lum + 5) * (1 - stain * 0.45)));
      wfImg.data[idx + 2] = Math.max(5, Math.min(70, (lum - 2) * (1 - stain * 0.52)));
      wfImg.data[idx + 3] = 255;
      const rough = rowEdge || colEdge ? 235 : 175 - grain * 36 - stain * 55 + grime * 35;
      wfrImg.data[idx] = wfrImg.data[idx + 1] = wfrImg.data[idx + 2] = Math.max(40, Math.min(245, rough));
      wfrImg.data[idx + 3] = 255;
    }
  }
  wfCtx.putImageData(wfImg, 0, 0);
  wfrCtx.putImageData(wfrImg, 0, 0);
  const woodFloorAlbedo = trackTex(wfCanvas, true, 5, 4);
  const woodFloorRough = trackTex(wfRoughCanvas, false, 5, 4);
  const ktSize = 256;
  const ktCanvas = document.createElement("canvas");
  ktCanvas.width = ktCanvas.height = ktSize;
  const ktCtx = ktCanvas.getContext("2d");
  const ktImg = ktCtx.createImageData(ktSize, ktSize);
  for (let y = 0; y < ktSize; y++) {
    const v = y / ktSize;
    for (let x = 0; x < ktSize; x++) {
      const u = x / ktSize;
      const idx = (y * ktSize + x) * 4;
      const tx = Math.floor(u * 4);
      const ty = Math.floor(v * 4);
      const grout = x % 64 < 3 || y % 64 < 3;
      const lightTile = (tx + ty) % 2 === 0;
      const dirt = tileableFbmXY(u, v, 4.5, 419, 3);
      const base = grout ? 16 : lightTile ? 68 - dirt * 28 : 26 - dirt * 10;
      ktImg.data[idx] = Math.max(10, base + 4);
      ktImg.data[idx + 1] = Math.max(10, base + 3);
      ktImg.data[idx + 2] = Math.max(9, base - 1);
      ktImg.data[idx + 3] = 255;
    }
  }
  ktCtx.putImageData(ktImg, 0, 0);
  const tileFloorAlbedo = trackTex(ktCanvas, true, 3, 3);
  const wSize = 512;
  const wCanvas = document.createElement("canvas");
  const wbCanvas = document.createElement("canvas");
  wCanvas.width = wbCanvas.width = wSize;
  wCanvas.height = wbCanvas.height = wSize;
  const wCtx = wCanvas.getContext("2d");
  const wbCtx = wbCanvas.getContext("2d");
  const wImg = wCtx.createImageData(wSize, wSize);
  const wbImg = wbCtx.createImageData(wSize, wSize);
  for (let y = 0; y < wSize; y++) {
    const v = y / wSize;
    for (let x = 0; x < wSize; x++) {
      const u = x / wSize;
      const idx = (y * wSize + x) * 4;
      const plaster = tileableFbmXY(u, v, 5.5, 43, 4);
      const damp = tileableFbmXY(u, v, 2.2, 97, 3);
      const stripe = Math.sin(u * Math.PI * 32) * 0.5 + 0.5;
      const bottomDirt = Math.pow(1 - v, 2.2) * 0.6;
      const stain = Math.max(0, damp - 0.44) * 0.85;
      const base = 54 + plaster * 22 + stripe * 7 - stain * 26 - bottomDirt * 24;
      wImg.data[idx] = Math.max(14, Math.min(110, base + 4));
      wImg.data[idx + 1] = Math.max(14, Math.min(106, base));
      wImg.data[idx + 2] = Math.max(12, Math.min(98, base - 5));
      wImg.data[idx + 3] = 255;
      const bump = Math.max(20, Math.min(240, 128 + (plaster - 0.5) * 90));
      wbImg.data[idx] = wbImg.data[idx + 1] = wbImg.data[idx + 2] = bump;
      wbImg.data[idx + 3] = 255;
    }
  }
  wCtx.putImageData(wImg, 0, 0);
  wbCtx.putImageData(wbImg, 0, 0);
  const wallAlbedo = trackTex(wCanvas, true, 3, 1);
  const wallBump = trackTex(wbCanvas, false, 3, 1);
  const owCanvas = document.createElement("canvas");
  owCanvas.width = owCanvas.height = 256;
  const owCtx = owCanvas.getContext("2d");
  const owImg = owCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 256;
    for (let x = 0; x < 256; x++) {
      const u = x / 256;
      const idx = (y * 256 + x) * 4;
      const grain = Math.sin(u * 44 + tileableFbmXY(u, v, 4, 223, 3) * 6.5) * 0.5 + 0.5;
      const dirt = tileableFbmXY(u, v, 3, 317, 3);
      const lum = 28 + grain * 20 - dirt * 10;
      owImg.data[idx] = Math.max(10, lum + 16);
      owImg.data[idx + 1] = Math.max(8, lum + 5);
      owImg.data[idx + 2] = Math.max(6, lum - 3);
      owImg.data[idx + 3] = 255;
    }
  }
  owCtx.putImageData(owImg, 0, 0);
  const oakAlbedo = trackTex(owCanvas, true, 1, 1);
  const fbCanvas = document.createElement("canvas");
  fbCanvas.width = fbCanvas.height = 256;
  const fbCtx = fbCanvas.getContext("2d");
  const fbImg = fbCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 256;
    for (let x = 0; x < 256; x++) {
      const u = x / 256;
      const idx = (y * 256 + x) * 4;
      const grime = tileableFbmXY(u, v, 3.5, 409, 4);
      const blood = smoothstep(0.64, 0.78, tileableFbmXY(u, v, 2.4, 511, 3));
      const base = 76 - grime * 28;
      fbImg.data[idx] = Math.min(130, base + blood * 34);
      fbImg.data[idx + 1] = Math.max(14, base * (1 - blood * 0.54) - 4);
      fbImg.data[idx + 2] = Math.max(14, base * (1 - blood * 0.6) - 8);
      fbImg.data[idx + 3] = 255;
    }
  }
  fbCtx.putImageData(fbImg, 0, 0);
  const fabricAlbedo = trackTex(fbCanvas, true, 1, 1);
  const rugCanvas = document.createElement("canvas");
  rugCanvas.width = rugCanvas.height = 256;
  const rCtx = rugCanvas.getContext("2d");
  rCtx.fillStyle = "#381112";
  rCtx.fillRect(0, 0, 256, 256);
  rCtx.strokeStyle = "#6b4e2b";
  rCtx.lineWidth = 10;
  rCtx.strokeRect(18, 12, 220, 232);
  rCtx.strokeStyle = "#22090a";
  rCtx.lineWidth = 4;
  rCtx.strokeRect(32, 24, 192, 208);
  const rugRng = createSeededRng(102);
  for (let i = 0; i < 45; i++) {
    rCtx.fillStyle = `rgba(10, 8, 7, ${0.18 + rugRng() * 0.25})`;
    rCtx.beginPath();
    rCtx.arc(rugRng() * 256, rugRng() * 256, 6 + rugRng() * 18, 0, Math.PI * 2);
    rCtx.fill();
  }
  const rugAlbedo = trackTex(rugCanvas, true, 1, 4);
  const crtCanvas = document.createElement("canvas");
  crtCanvas.width = crtCanvas.height = 256;
  const cCtx = crtCanvas.getContext("2d");
  const drawCrtScreen = (digit) => {
    cCtx.fillStyle = "#030809";
    cCtx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      cCtx.fillStyle = y % 20 === 0 ? "rgba(220, 38, 38, 0.24)" : "rgba(20, 184, 166, 0.14)";
      cCtx.fillRect(0, y, 256, 2);
    }
    cCtx.fillStyle = "#ef4444";
    cCtx.font = "bold 21px monospace";
    cCtx.fillText("CODE_ESCAPE OS", 20, 56);
    cCtx.fillStyle = "#2dd4bf";
    cCtx.font = "bold 24px monospace";
    cCtx.fillText(`DIGIT[2] = ${digit}`, 20, 114);
    cCtx.fillStyle = "#fca5a5";
    cCtx.font = "bold 16px monospace";
    cCtx.fillText("> EXIT LOCKED", 20, 162);
    cCtx.fillText("> SEARCH WARDROBES", 20, 192);
  };
  drawCrtScreen(studyDigit);
  const crtAlbedo = trackTex(crtCanvas, true, 1, 1);
  const exitCanvas = document.createElement("canvas");
  exitCanvas.width = 256;
  exitCanvas.height = 128;
  const exCtx = exitCanvas.getContext("2d");
  exCtx.fillStyle = "#180405";
  exCtx.fillRect(0, 0, 256, 128);
  exCtx.strokeStyle = "#991b1b";
  exCtx.lineWidth = 8;
  exCtx.strokeRect(8, 8, 240, 112);
  exCtx.fillStyle = "#ff3b30";
  exCtx.font = "bold 68px sans-serif";
  exCtx.textAlign = "center";
  exCtx.textBaseline = "middle";
  exCtx.fillText("EXIT", 128, 66);
  const exitAlbedo = trackTex(exitCanvas, true, 1, 1);
  const noteCanvas = document.createElement("canvas");
  noteCanvas.width = noteCanvas.height = 128;
  const nCtx = noteCanvas.getContext("2d");
  nCtx.fillStyle = "#cfc3a7";
  nCtx.fillRect(0, 0, 128, 128);
  nCtx.fillStyle = "#3b0909";
  nCtx.font = "bold 20px monospace";
  nCtx.fillText("CODE", 34, 48);
  nCtx.fillText("CLUE", 34, 82);
  const noteAlbedo = trackTex(noteCanvas, true, 1, 1);
  const gSize = 256;
  const gCanvas = document.createElement("canvas");
  gCanvas.width = gCanvas.height = gSize;
  const gCtx = gCanvas.getContext("2d");
  const gImg = gCtx.createImageData(gSize, gSize);
  for (let y = 0; y < gSize; y++) {
    const v = y / gSize;
    for (let x = 0; x < gSize; x++) {
      const u = x / gSize;
      const idx = (y * gSize + x) * 4;
      const soil = tileableFbmXY(u, v, 6, 601, 4);
      const moss = smoothstep(0.48, 0.72, tileableFbmXY(u, v, 3.6, 719, 3));
      const grit = hash2D(x, y, 811) * 10;
      const base = 18 + soil * 18 + grit;
      gImg.data[idx] = Math.max(8, Math.min(62, base + 2 - moss * 5));
      gImg.data[idx + 1] = Math.max(10, Math.min(72, base + 4 + moss * 14));
      gImg.data[idx + 2] = Math.max(7, Math.min(54, base - 2 - moss * 4));
      gImg.data[idx + 3] = 255;
    }
  }
  gCtx.putImageData(gImg, 0, 0);
  const groundAlbedo = trackTex(gCanvas, true, 14, 14);
  const bSize = 256;
  const bCanvas = document.createElement("canvas");
  const bbCanvas = document.createElement("canvas");
  bCanvas.width = bbCanvas.width = bSize;
  bCanvas.height = bbCanvas.height = bSize;
  const bCtx = bCanvas.getContext("2d");
  const bbCtx = bbCanvas.getContext("2d");
  const bImg = bCtx.createImageData(bSize, bSize);
  const bbImg = bbCtx.createImageData(bSize, bSize);
  for (let y = 0; y < bSize; y++) {
    const v = y / bSize;
    for (let x = 0; x < bSize; x++) {
      const u = x / bSize;
      const idx = (y * bSize + x) * 4;
      const ridge = Math.sin(u * Math.PI * 26 + tileableFbmXY(u, v, 5, 907, 3) * 7.5) * 0.5 + 0.5;
      const grain = tileableFbmXY(u, v, 7.5, 953, 3);
      const lum = 22 + ridge * 24 + grain * 12;
      bImg.data[idx] = Math.max(10, lum + 8);
      bImg.data[idx + 1] = Math.max(8, lum + 4);
      bImg.data[idx + 2] = Math.max(7, lum);
      bImg.data[idx + 3] = 255;
      const bump = Math.max(20, Math.min(240, 80 + ridge * 135));
      bbImg.data[idx] = bbImg.data[idx + 1] = bbImg.data[idx + 2] = bump;
      bbImg.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  bbCtx.putImageData(bbImg, 0, 0);
  const barkAlbedo = trackTex(bCanvas, true, 2, 3);
  const barkBump = trackTex(bbCanvas, false, 2, 3);
  const fSize = 128;
  const fCanvas = document.createElement("canvas");
  const faCanvas = document.createElement("canvas");
  fCanvas.width = faCanvas.width = fSize;
  fCanvas.height = faCanvas.height = fSize;
  const fCtx = fCanvas.getContext("2d");
  const faCtx = faCanvas.getContext("2d");
  const fImg = fCtx.createImageData(fSize, fSize);
  for (let y = 0; y < fSize; y++) {
    const v = y / fSize;
    for (let x = 0; x < fSize; x++) {
      const u = x / fSize;
      const idx = (y * fSize + x) * 4;
      const n = tileableFbmXY(u, v, 6.5, 1021, 3);
      const vein = Math.abs(Math.sin((u + v) * Math.PI * 10)) * 28;
      const lum = Math.max(125, Math.min(255, 165 + n * 65 + vein));
      fImg.data[idx] = lum;
      fImg.data[idx + 1] = lum;
      fImg.data[idx + 2] = Math.max(105, lum - 15);
      fImg.data[idx + 3] = 255;
    }
  }
  fCtx.putImageData(fImg, 0, 0);
  faCtx.fillStyle = "#000000";
  faCtx.fillRect(0, 0, fSize, fSize);
  const leafMaskRng = createSeededRng(2048);
  const drawPointedLeaf = (cx, cy, ang, len, wid, shade) => {
    faCtx.save();
    faCtx.translate(cx, cy);
    faCtx.rotate(ang);
    faCtx.fillStyle = shade;
    faCtx.beginPath();
    faCtx.moveTo(0, -len * 0.45);
    faCtx.bezierCurveTo(wid * 0.85, -len * 0.15, wid * 0.65, len * 0.3, 0, len * 0.55);
    faCtx.bezierCurveTo(-wid * 0.65, len * 0.3, -wid * 0.85, -len * 0.15, 0, -len * 0.45);
    faCtx.fill();
    faCtx.restore();
  };
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2 + (leafMaskRng() - 0.5) * 0.35;
    const dist = i < 6 ? leafMaskRng() * 14 : 14 + leafMaskRng() * 24;
    const cx = 64 + Math.cos(a) * dist;
    const cy = 64 + Math.sin(a) * dist;
    const len = 24 + leafMaskRng() * 18;
    const wid = 13 + leafMaskRng() * 9;
    drawPointedLeaf(cx, cy, a + (leafMaskRng() - 0.5) * 0.7, len, wid, "#ffffff");
  }
  const foliageAlbedo = trackTex(fCanvas, true, 1, 1);
  const foliageAlpha = trackTex(faCanvas, false, 1, 1);
  return {
    wallMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16777215,
        map: wallAlbedo,
        bumpMap: wallBump,
        bumpScale: 0.024,
        roughness: 0.92,
        metalness: 0.04
      })
    ),
    exteriorWallMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 2236445,
        bumpMap: wallBump,
        bumpScale: 0.03,
        roughness: 0.95,
        metalness: 0.05
      })
    ),
    ceilingMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 1711134,
        map: wallAlbedo,
        roughness: 0.95,
        metalness: 0.04
      })
    ),
    woodFloorMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16777215,
        map: woodFloorAlbedo,
        roughnessMap: woodFloorRough,
        roughness: 0.84,
        metalness: 0.04,
        envMapIntensity: 0.55
      })
    ),
    tileFloorMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16777215,
        map: tileFloorAlbedo,
        roughness: 0.72,
        metalness: 0.06,
        envMapIntensity: 0.5
      })
    ),
    porchConcreteMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 2829616,
        roughness: 0.9,
        metalness: 0.04
      })
    ),
    groundEarthMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16777215,
        map: groundAlbedo,
        roughness: 0.96,
        metalness: 0
      })
    ),
    oakWoodMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16777215,
        map: oakAlbedo,
        roughness: 0.82,
        metalness: 0.04
      })
    ),
    darkCabinetWoodMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 8746343,
        map: oakAlbedo,
        roughness: 0.78,
        metalness: 0.06
      })
    ),
    rustedIronMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 2957597,
        roughness: 0.65,
        metalness: 0.68,
        envMapIntensity: 0.5
      })
    ),
    darkSteelMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 1777187,
        roughness: 0.52,
        metalness: 0.76,
        envMapIntensity: 0.55
      })
    ),
    brassMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 9071931,
        roughness: 0.36,
        metalness: 0.85,
        envMapIntensity: 0.75
      })
    ),
    mattressMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16777215,
        map: fabricAlbedo,
        roughness: 0.94,
        metalness: 0
      })
    ),
    sofaFabricMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 2759706,
        roughness: 0.92,
        metalness: 0
      })
    ),
    rugMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16777215,
        map: rugAlbedo,
        roughness: 0.95,
        metalness: 0
      })
    ),
    blanketMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 2364950,
        roughness: 0.95,
        metalness: 0,
        side: THREE9.DoubleSide
      })
    ),
    crtBeigeMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 4933696,
        roughness: 0.7,
        metalness: 0.08
      })
    ),
    crtScreenMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16777215,
        map: crtAlbedo,
        emissive: new THREE9.Color(16777215),
        emissiveMap: crtAlbedo,
        emissiveIntensity: 0.95,
        roughness: 0.18,
        metalness: 0.1
      })
    ),
    exitSignMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16777215,
        map: exitAlbedo,
        emissive: new THREE9.Color(16722731),
        emissiveMap: exitAlbedo,
        emissiveIntensity: 1.5,
        roughness: 0.25
      })
    ),
    keypadLedLockedMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 10033947,
        emissive: new THREE9.Color(15680580),
        emissiveIntensity: 1.6,
        roughness: 0.25
      })
    ),
    keypadLedUnlockedMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 1467700,
        emissive: new THREE9.Color(2278750),
        emissiveIntensity: 1.8,
        roughness: 0.25
      })
    ),
    bulbMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16773324,
        emissive: new THREE9.Color(16758892),
        emissiveIntensity: 1.5,
        roughness: 0.2
      })
    ),
    windowPaneMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 726304,
        emissive: new THREE9.Color(1782861),
        emissiveIntensity: 0.5,
        roughness: 0.28
      })
    ),
    mirrorMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 8029581,
        roughness: 0.14,
        metalness: 0.9,
        envMapIntensity: 0.95
      })
    ),
    pitchVoidMat: trackMat(
      new THREE9.MeshBasicMaterial({
        color: 131587
      })
    ),
    cableMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 1118998,
        roughness: 0.62,
        metalness: 0.05
      })
    ),
    clueNoteMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16777215,
        map: noteAlbedo,
        emissive: new THREE9.Color(4333574),
        emissiveIntensity: 0.35,
        roughness: 0.85
      })
    ),
    barkMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16777215,
        map: barkAlbedo,
        bumpMap: barkBump,
        bumpScale: 0.035,
        roughness: 0.94,
        metalness: 0.02
      })
    ),
    utilityPoleMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 10259320,
        map: barkAlbedo,
        bumpMap: barkBump,
        bumpScale: 0.02,
        roughness: 0.86,
        metalness: 0.04
      })
    ),
    ceramicInsulatorMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 3097418,
        roughness: 0.24,
        metalness: 0.14,
        envMapIntensity: 0.85
      })
    ),
    foliageMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16777215,
        map: foliageAlbedo,
        roughness: 0.86,
        metalness: 0.02,
        side: THREE9.DoubleSide
      })
    ),
    leafSprayMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16777215,
        map: foliageAlbedo,
        alphaMap: foliageAlpha,
        alphaTest: 0.42,
        roughness: 0.86,
        metalness: 0.02,
        side: THREE9.DoubleSide
      })
    ),
    fallenLeafMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16777215,
        map: foliageAlbedo,
        roughness: 0.84,
        metalness: 0.02,
        side: THREE9.DoubleSide
      })
    ),
    dirtPathMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 3879723,
        map: groundAlbedo,
        roughness: 0.94,
        metalness: 0
      })
    ),
    streetLampBulbMat: trackMat(
      new THREE9.MeshStandardMaterial({
        color: 16770229,
        emissive: new THREE9.Color(16752451),
        emissiveIntensity: 2.3,
        roughness: 0.18
      })
    ),
    updateStudyDigit: (digit) => {
      drawCrtScreen(digit);
      crtAlbedo.needsUpdate = true;
    },
    dispose: () => {
      for (const t of textures) t.dispose();
      for (const m of materials) m.dispose();
    }
  };
}

// src/house/houseBuilder.ts
function buildHorrorHouse(maxAnisotropy, isSoftwareGl, studyDigit) {
  const mats = createHouseMaterials(maxAnisotropy, studyDigit);
  const geometries = [];
  const hinges = [];
  const lampPivots = [];
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const setShadow = (mesh, cast = true, receive = true) => {
    mesh.castShadow = !isSoftwareGl && cast;
    mesh.receiveShadow = !isSoftwareGl && receive;
    return mesh;
  };
  const group = new THREE10.Group();
  group.name = "CodeEscapeHorrorHouse";
  const exportGroup = new THREE10.Group();
  exportGroup.name = "CodeEscape3StoryHouse";
  group.add(exportGroup);
  const floorGroups = [
    new THREE10.Group(),
    new THREE10.Group(),
    new THREE10.Group()
  ];
  floorGroups[0].name = "Floor1_Ground";
  floorGroups[1].name = "Floor2_Middle";
  floorGroups[2].name = "Floor3_Top";
  exportGroup.add(floorGroups[0], floorGroups[1], floorGroups[2]);
  const roofGroup = new THREE10.Group();
  roofGroup.name = "RoofAtticCap";
  exportGroup.add(roofGroup);
  const FH = HOUSE_CONSTANTS.floorHeight;
  const yardGround = setShadow(
    new THREE10.Mesh(trackGeo(new THREE10.PlaneGeometry(66, 66)), mats.groundEarthMat),
    false,
    true
  );
  yardGround.name = "House_YardGround";
  yardGround.rotation.x = -Math.PI * 0.5;
  yardGround.position.set(0, -0.16, 1.5);
  group.add(yardGround);
  const porchSlab = setShadow(
    new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(4.4, 0.14, 2.35)), mats.porchConcreteMat),
    true,
    true
  );
  porchSlab.position.set(0, -0.06, 6.82);
  floorGroups[0].add(porchSlab);
  const step1 = setShadow(
    new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(2.2, 0.1, 0.45)), mats.porchConcreteMat),
    false,
    true
  );
  step1.position.set(0, -0.11, 8.2);
  floorGroups[0].add(step1);
  for (const px of [-1.95, 1.95]) {
    const col = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.16, 2.85, 0.16)), mats.oakWoodMat)
    );
    col.position.set(px, 1.42, 7.82);
    floorGroups[0].add(col);
  }
  const porchAwning = setShadow(
    new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(4.5, 0.14, 2.45)), mats.exteriorWallMat)
  );
  porchAwning.position.set(0, 2.88, 6.82);
  floorGroups[0].add(porchAwning);
  const exterior = buildExteriorEnvironment(mats, trackGeo, setShadow);
  group.add(exterior.group);
  const addFloorSlab = (floor) => {
    const fg = floorGroups[floor];
    const baseY = floor * FH;
    const thickness = 0.12;
    const centerY = baseY - thickness * 0.5;
    const cutout = FLOOR_CUTOUTS[floor];
    const addRectSlab = (minX, maxX, minZ, maxZ) => {
      const w = maxX - minX;
      const d = maxZ - minZ;
      if (w < 0.02 || d < 0.02) return;
      const mesh = setShadow(
        new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(w, thickness, d)), mats.woodFloorMat),
        false,
        true
      );
      mesh.position.set((minX + maxX) * 0.5, centerY, (minZ + maxZ) * 0.5);
      fg.add(mesh);
      if (floor > 0) {
        const ceil = new THREE10.Mesh(
          trackGeo(new THREE10.PlaneGeometry(w, d)),
          mats.ceilingMat
        );
        ceil.rotation.x = Math.PI * 0.5;
        ceil.position.set((minX + maxX) * 0.5, centerY - thickness * 0.5 - 2e-3, (minZ + maxZ) * 0.5);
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
  for (const f of [0, 1, 2]) {
    addFloorSlab(f);
  }
  const kitchenTile = setShadow(
    new THREE10.Mesh(trackGeo(new THREE10.PlaneGeometry(4.5, 5.44)), mats.tileFloorMat),
    false,
    true
  );
  kitchenTile.rotation.x = -Math.PI * 0.5;
  kitchenTile.position.set(-3.68, 0.01, 2.8);
  floorGroups[0].add(kitchenTile);
  const bathTile = setShadow(
    new THREE10.Mesh(trackGeo(new THREE10.PlaneGeometry(4.5, 5.44)), mats.tileFloorMat),
    false,
    true
  );
  bathTile.rotation.x = -Math.PI * 0.5;
  bathTile.position.set(-3.68, FH + 0.01, 2.8);
  floorGroups[1].add(bathTile);
  const rug1F = setShadow(
    new THREE10.Mesh(trackGeo(new THREE10.PlaneGeometry(1.1, 6)), mats.rugMat),
    false,
    true
  );
  rug1F.rotation.x = -Math.PI * 0.5;
  rug1F.position.set(-0.62, 0.015, -1.8);
  floorGroups[0].add(rug1F);
  const rug2F = setShadow(
    new THREE10.Mesh(trackGeo(new THREE10.PlaneGeometry(1.1, 5.8)), mats.rugMat),
    false,
    true
  );
  rug2F.rotation.x = -Math.PI * 0.5;
  rug2F.position.set(0.66, FH + 0.015, -1.9);
  floorGroups[1].add(rug2F);
  const rug3F = setShadow(
    new THREE10.Mesh(trackGeo(new THREE10.PlaneGeometry(1.1, 6.2)), mats.rugMat),
    false,
    true
  );
  rug3F.rotation.x = -Math.PI * 0.5;
  rug3F.position.set(0.66, 2 * FH + 0.015, 0.8);
  floorGroups[2].add(rug3F);
  for (const seg of getHouseWallSegments()) {
    const isOuter = seg.id.startsWith("north") || seg.id.startsWith("south") || seg.id.startsWith("west-f") || seg.id.startsWith("east-f");
    const wallMesh = setShadow(
      new THREE10.Mesh(
        trackGeo(new THREE10.BoxGeometry(seg.w, seg.h, seg.d)),
        isOuter ? mats.wallMat : mats.wallMat
      ),
      true,
      true
    );
    wallMesh.position.set(seg.x, seg.y, seg.z);
    wallMesh.name = seg.id;
    floorGroups[seg.floor].add(wallMesh);
  }
  for (const f of [0, 1, 2]) {
    const fg = floorGroups[f];
    const baseY = f * FH;
    for (const [bx, bz, bw, bd] of [
      [0, -5.69, 12.24, 0.08],
      [0, 5.69, 12.24, 0.08],
      [-6.09, 0, 0.08, 11.46],
      [6.09, 0, 0.08, 11.46]
    ]) {
      const belt = new THREE10.Mesh(
        trackGeo(new THREE10.BoxGeometry(bw, 0.14, bd)),
        mats.darkCabinetWoodMat
      );
      belt.position.set(bx, baseY, bz);
      fg.add(belt);
    }
    for (const cx of [-6.08, 6.08]) {
      for (const cz of [-5.68, 5.68]) {
        const post = new THREE10.Mesh(
          trackGeo(new THREE10.BoxGeometry(0.16, FH, 0.16)),
          mats.darkCabinetWoodMat
        );
        post.position.set(cx, baseY + FH * 0.5, cz);
        fg.add(post);
      }
    }
    const extWinSpecs = [
      [-3.7, 5.69, 0],
      [3.9, 5.69, 0],
      [6.09, -2.5, Math.PI * 0.5],
      [6.09, 2.5, Math.PI * 0.5],
      [-6.09, -2.5, -Math.PI * 0.5],
      [-6.09, 2.5, -Math.PI * 0.5]
    ];
    for (const [wx, wz, wry] of extWinSpecs) {
      const ew = new THREE10.Group();
      ew.position.set(wx, baseY + 1.56, wz);
      ew.rotation.y = wry;
      fg.add(ew);
      ew.add(new THREE10.Mesh(trackGeo(new THREE10.PlaneGeometry(1.26, 1.32)), mats.windowPaneMat));
      const frame = new THREE10.Mesh(
        trackGeo(new THREE10.BoxGeometry(1.4, 1.44, 0.03)),
        mats.darkCabinetWoodMat
      );
      frame.position.set(0, 0, -0.02);
      ew.add(frame);
      for (const [py, rz] of [
        [0.38, -0.06],
        [0.02, 0.05],
        [-0.34, -0.08]
      ]) {
        const plank = new THREE10.Mesh(
          trackGeo(new THREE10.BoxGeometry(1.42, 0.12, 0.035)),
          mats.oakWoodMat
        );
        plank.position.set(0, py, 0.02);
        plank.rotation.z = rz;
        ew.add(plank);
      }
    }
  }
  for (const stair of HOUSE_STAIRS) {
    const fg = floorGroups[stair.toFloor];
    const topY = stair.fromFloor * FH;
    const bottomY = stair.toFloor * FH;
    const stairW = stair.maxX - stair.minX;
    const midX = (stair.minX + stair.maxX) * 0.5;
    const totalRise = topY - bottomY;
    const totalRun = stair.bottomZ - stair.topZ;
    const stepRise = totalRise / stair.steps;
    const stepDepth = Math.abs(totalRun) / stair.steps;
    const zSign = Math.sign(totalRun);
    const stairGroup = new THREE10.Group();
    stairGroup.name = stair.id;
    fg.add(stairGroup);
    for (let i = 0; i < stair.steps; i++) {
      const frac = (i + 0.5) / stair.steps;
      const stepY = topY - stepRise * (i + 0.5);
      const stepZ = stair.topZ + totalRun * frac;
      const tread = setShadow(
        new THREE10.Mesh(
          trackGeo(new THREE10.BoxGeometry(stairW - 0.06, 0.08, stepDepth + 0.04)),
          mats.oakWoodMat
        ),
        true,
        true
      );
      tread.position.set(midX, stepY, stepZ);
      stairGroup.add(tread);
      const riser = setShadow(
        new THREE10.Mesh(
          trackGeo(new THREE10.BoxGeometry(stairW - 0.08, stepRise, 0.04)),
          mats.darkCabinetWoodMat
        ),
        true,
        true
      );
      riser.position.set(midX, stepY - stepRise * 0.4, stepZ - zSign * (stepDepth * 0.45));
      stairGroup.add(riser);
    }
    const spanLen = Math.hypot(totalRise, Math.abs(totalRun));
    const slopeAngle2 = Math.atan2(totalRise, Math.abs(totalRun));
    const centerY = (topY + bottomY) * 0.5;
    const centerZ = (stair.topZ + stair.bottomZ) * 0.5;
    for (const sx of [stair.minX + 0.03, stair.maxX - 0.03]) {
      const stringer = setShadow(
        new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.06, 0.18, spanLen)), mats.darkCabinetWoodMat)
      );
      stringer.position.set(sx, centerY - 0.14, centerZ);
      stringer.rotation.x = zSign > 0 ? slopeAngle2 : -slopeAngle2;
      stairGroup.add(stringer);
      const rail = setShadow(
        new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.05, 0.05, spanLen)), mats.oakWoodMat)
      );
      rail.position.set(sx, centerY + 0.88, centerZ);
      rail.rotation.x = zSign > 0 ? slopeAngle2 : -slopeAngle2;
      stairGroup.add(rail);
    }
    for (const [pz, py] of [
      [stair.topZ, topY],
      [stair.bottomZ, bottomY]
    ]) {
      for (const sx of [stair.minX + 0.03, stair.maxX - 0.03]) {
        const post = setShadow(
          new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.08, 0.96, 0.08)), mats.oakWoodMat)
        );
        post.position.set(sx, py + 0.48, pz);
        stairGroup.add(post);
      }
    }
  }
  const addGuardrail = (fg, baseY, x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const rGroup = new THREE10.Group();
    rGroup.position.set((x1 + x2) * 0.5, baseY, (z1 + z2) * 0.5);
    rGroup.rotation.y = angle;
    fg.add(rGroup);
    const topRail = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.07, 0.06, len)), mats.oakWoodMat)
    );
    topRail.position.set(0, 0.92, 0);
    rGroup.add(topRail);
    const count = Math.max(2, Math.round(len / 0.35));
    for (let i = 0; i <= count; i++) {
      const z = -len * 0.5 + len * i / count;
      const bal = new THREE10.Mesh(
        trackGeo(new THREE10.BoxGeometry(0.04, 0.9, 0.04)),
        mats.darkCabinetWoodMat
      );
      bal.position.set(0, 0.45, z);
      rGroup.add(bal);
    }
  };
  addGuardrail(floorGroups[2], 2 * FH, 0, -5.5, 0, -1.48);
  addGuardrail(floorGroups[1], FH, 0, 1.18, 0, 4.12);
  addGuardrail(floorGroups[1], FH, 0, 4.12, 1.3, 4.12);
  const ceilingTopSlab = new THREE10.Mesh(
    trackGeo(new THREE10.PlaneGeometry(12.16, 11.36)),
    mats.ceilingMat
  );
  ceilingTopSlab.rotation.x = Math.PI * 0.5;
  ceilingTopSlab.position.set(0, 3 * FH, 0);
  roofGroup.add(ceilingTopSlab);
  const slopeWidth = 6.95;
  const slopeAngle = Math.atan2(2.15, 6.2);
  for (const side of [-1, 1]) {
    const roofSlope = setShadow(
      new THREE10.Mesh(
        trackGeo(new THREE10.BoxGeometry(slopeWidth, 0.14, 11.7)),
        mats.exteriorWallMat
      )
    );
    roofSlope.position.set(side * 3.12, 3 * FH + 1.08, 0);
    roofSlope.rotation.z = -side * slopeAngle;
    roofGroup.add(roofSlope);
  }
  const gableShape = new THREE10.Shape();
  gableShape.moveTo(-6.12, 0);
  gableShape.lineTo(6.12, 0);
  gableShape.lineTo(0, 2.2);
  gableShape.closePath();
  const gableGeo = trackGeo(new THREE10.ExtrudeGeometry(gableShape, { depth: 0.16, bevelEnabled: false }));
  for (const gz of [-5.68, 5.52]) {
    const gable = setShadow(new THREE10.Mesh(gableGeo, mats.exteriorWallMat));
    gable.position.set(0, 3 * FH, gz);
    roofGroup.add(gable);
  }
  const addHangingLamp = (floor, x, z, phase) => {
    const ceilY = (floor + 1) * FH - 0.12;
    const pivot = new THREE10.Group();
    pivot.position.set(x, ceilY, z);
    floorGroups[floor].add(pivot);
    const cord = new THREE10.Mesh(
      trackGeo(new THREE10.CylinderGeometry(8e-3, 8e-3, 0.38, 6)),
      mats.cableMat
    );
    cord.position.set(0, -0.19, 0);
    pivot.add(cord);
    const shade = new THREE10.Mesh(
      trackGeo(new THREE10.ConeGeometry(0.13, 0.1, 10, 1, true)),
      mats.rustedIronMat
    );
    shade.position.set(0, -0.4, 0);
    pivot.add(shade);
    const bulbMesh = new THREE10.Mesh(
      trackGeo(new THREE10.SphereGeometry(0.034, 8, 6)),
      mats.bulbMat
    );
    bulbMesh.position.set(0, -0.43, 0);
    pivot.add(bulbMesh);
    lampPivots.push({ pivot, phase, bulbMesh });
  };
  for (const f of [0, 1, 2]) {
    addHangingLamp(f, 0, -2.2, f * 1.1 + 0.2);
    addHangingLamp(f, 0, 2.6, f * 1.3 + 0.9);
    addHangingLamp(f, -3.6, -2.5, f * 0.7 + 1.8);
    addHangingLamp(f, 3.6, -2.5, f * 0.9 + 2.4);
    addHangingLamp(f, -3.6, 2.5, f * 1.2 + 0.5);
    addHangingLamp(f, 3.6, 2.5, f * 1.5 + 1.4);
  }
  let exitKeypadLedMesh = null;
  let exitDoorHinge = null;
  for (const door of HOUSE_DOORS) {
    const baseY = door.floor * FH;
    const dGroup = new THREE10.Group();
    dGroup.name = door.id;
    dGroup.position.set(door.x, baseY, door.z);
    dGroup.rotation.y = door.rotY;
    floorGroups[door.floor].add(dGroup);
    const halfW = door.width * 0.5;
    const jambL = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.08, door.height, 0.2)), mats.oakWoodMat)
    );
    jambL.position.set(-halfW + 0.02, door.height * 0.5, 0);
    dGroup.add(jambL);
    const jambR = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.08, door.height, 0.2)), mats.oakWoodMat)
    );
    jambR.position.set(halfW - 0.02, door.height * 0.5, 0);
    dGroup.add(jambR);
    const lintel = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(door.width + 0.08, 0.08, 0.22)), mats.oakWoodMat)
    );
    lintel.position.set(0, door.height - 0.02, 0);
    dGroup.add(lintel);
    const hinge = new THREE10.Group();
    hinge.position.set(-halfW + 0.06, 0, 0);
    hinge.rotation.y = door.openAngle;
    dGroup.add(hinge);
    const leafW = door.width - 0.12;
    const leafMat = door.isExitDoor ? mats.darkCabinetWoodMat : mats.oakWoodMat;
    const leaf = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(leafW, door.height - 0.06, 0.055)), leafMat)
    );
    leaf.position.set(leafW * 0.5, (door.height - 0.06) * 0.5, 0);
    hinge.add(leaf);
    const knob = new THREE10.Mesh(trackGeo(new THREE10.SphereGeometry(0.03, 8, 8)), mats.brassMat);
    knob.position.set(leafW - 0.1, 1, 0);
    hinge.add(knob);
    if (door.isExitDoor) {
      exitDoorHinge = hinge;
      for (const by of [0.68, 1.48]) {
        const bar = new THREE10.Mesh(
          trackGeo(new THREE10.BoxGeometry(leafW * 0.88, 0.05, 0.08)),
          mats.rustedIronMat
        );
        bar.position.set(leafW * 0.5, by, -0.02);
        hinge.add(bar);
      }
      const exitBox = new THREE10.Mesh(
        trackGeo(new THREE10.BoxGeometry(0.62, 0.26, 0.08)),
        mats.darkSteelMat
      );
      exitBox.position.set(0, door.height + 0.22, -0.1);
      dGroup.add(exitBox);
      const exitFace = new THREE10.Mesh(
        trackGeo(new THREE10.PlaneGeometry(0.56, 0.2)),
        mats.exitSignMat
      );
      exitFace.position.set(0, door.height + 0.22, -0.145);
      exitFace.rotation.y = Math.PI;
      dGroup.add(exitFace);
      const keypadGroup = new THREE10.Group();
      keypadGroup.position.set(0.78, 1.34, -0.12);
      dGroup.add(keypadGroup);
      keypadGroup.add(
        new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.18, 0.28, 0.04)), mats.darkSteelMat)
      );
      exitKeypadLedMesh = new THREE10.Mesh(
        trackGeo(new THREE10.BoxGeometry(0.12, 0.045, 0.015)),
        mats.keypadLedLockedMat
      );
      exitKeypadLedMesh.position.set(0, 0.085, -0.022);
      keypadGroup.add(exitKeypadLedMesh);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const btn = new THREE10.Mesh(
            trackGeo(new THREE10.BoxGeometry(0.032, 0.032, 0.015)),
            mats.brassMat
          );
          btn.position.set((c - 1) * 0.045, 0.015 - r * 0.046, -0.022);
          keypadGroup.add(btn);
        }
      }
    }
  }
  const createWardrobe = (opts) => {
    const baseY = opts.floor * FH;
    const wGroup = new THREE10.Group();
    wGroup.name = opts.name;
    wGroup.position.set(opts.x, baseY, opts.z);
    wGroup.rotation.y = opts.rotY;
    const back = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(opts.w, opts.h, 0.045)), opts.mat)
    );
    back.position.set(0, opts.h * 0.5, -opts.d * 0.5 + 0.0225);
    wGroup.add(back);
    for (const side of [-1, 1]) {
      const sPanel = setShadow(
        new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.055, opts.h, opts.d)), opts.mat)
      );
      sPanel.position.set(side * (opts.w * 0.5 - 0.0275), opts.h * 0.5, 0);
      wGroup.add(sPanel);
    }
    const floorTray = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(opts.w - 0.06, 0.018, opts.d - 0.04)), opts.mat)
    );
    floorTray.position.set(0, 9e-3, 0);
    wGroup.add(floorTray);
    const crown = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(opts.w + 0.06, 0.08, opts.d + 0.04)), opts.mat)
    );
    crown.position.set(0, opts.h - 0.04, 0);
    wGroup.add(crown);
    const shelfY = opts.h - 0.28;
    const shelf = new THREE10.Mesh(
      trackGeo(new THREE10.BoxGeometry(opts.w - 0.12, 0.03, opts.d - 0.12)),
      opts.mat
    );
    shelf.position.set(0, shelfY, -0.02);
    wGroup.add(shelf);
    const rod = new THREE10.Mesh(
      trackGeo(new THREE10.CylinderGeometry(0.012, 0.012, opts.w - 0.14, 8)),
      mats.brassMat
    );
    rod.rotation.z = Math.PI * 0.5;
    rod.position.set(0, shelfY - 0.08, -0.04);
    wGroup.add(rod);
    if (!opts.isSteelLocker) {
      const coat = setShadow(
        new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.14, 0.85, 0.28)), mats.sofaFabricMat)
      );
      coat.position.set(-opts.w * 0.34, shelfY - 0.52, -0.06);
      coat.rotation.z = 0.04;
      wGroup.add(coat);
    }
    if (opts.hasClueNote) {
      const note = new THREE10.Mesh(
        trackGeo(new THREE10.BoxGeometry(0.2, 0.26, 8e-3)),
        mats.clueNoteMat
      );
      note.position.set(0.16, 1.44, -opts.d * 0.5 + 0.055);
      note.rotation.z = -0.08;
      wGroup.add(note);
    }
    const doorW = (opts.w - 0.11) * 0.49;
    const doorH = opts.h - 0.14;
    const crack = Math.abs(opts.restCrack ?? 0.22);
    const doorLPivot = new THREE10.Group();
    doorLPivot.position.set(-opts.w * 0.5 + 0.055, opts.h * 0.5, opts.d * 0.5);
    doorLPivot.rotation.y = -crack;
    wGroup.add(doorLPivot);
    const doorL = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(doorW, doorH, 0.035)), opts.mat)
    );
    doorL.position.set(doorW * 0.5, 0, 0);
    doorLPivot.add(doorL);
    const handleL = new THREE10.Mesh(
      trackGeo(new THREE10.BoxGeometry(0.02, 0.14, 0.03)),
      mats.brassMat
    );
    handleL.position.set(doorW - 0.07, 0.02, 0.026);
    doorLPivot.add(handleL);
    const doorRPivot = new THREE10.Group();
    doorRPivot.position.set(opts.w * 0.5 - 0.055, opts.h * 0.5, opts.d * 0.5);
    doorRPivot.rotation.y = crack;
    wGroup.add(doorRPivot);
    const doorR = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(doorW, doorH, 0.035)), opts.mat)
    );
    doorR.position.set(-doorW * 0.5, 0, 0);
    doorRPivot.add(doorR);
    const handleR = new THREE10.Mesh(
      trackGeo(new THREE10.BoxGeometry(0.02, 0.14, 0.03)),
      mats.brassMat
    );
    handleR.position.set(-doorW + 0.07, 0.02, 0.026);
    doorRPivot.add(handleR);
    if (opts.isSteelLocker) {
      for (let l = 0; l < 4; l++) {
        const ventL = new THREE10.Mesh(
          trackGeo(new THREE10.BoxGeometry(doorW * 0.58, 0.024, 0.044)),
          mats.pitchVoidMat
        );
        ventL.position.set(doorW * 0.5, doorH * 0.34 - l * 0.055, 4e-3);
        doorLPivot.add(ventL);
        const ventR = new THREE10.Mesh(
          trackGeo(new THREE10.BoxGeometry(doorW * 0.58, 0.024, 0.044)),
          mats.pitchVoidMat
        );
        ventR.position.set(-doorW * 0.5, doorH * 0.34 - l * 0.055, 4e-3);
        doorRPivot.add(ventR);
      }
    }
    hinges.push(
      {
        id: opts.id,
        pivot: doorLPivot,
        axis: "y",
        closedValue: -crack,
        peekValue: -0.09,
        openValue: -1.62,
        current: -crack,
        type: "rotate"
      },
      {
        id: opts.id,
        pivot: doorRPivot,
        axis: "y",
        closedValue: crack,
        peekValue: 0.09,
        openValue: 1.62,
        current: crack,
        type: "rotate"
      }
    );
    floorGroups[opts.floor].add(wGroup);
    return wGroup;
  };
  const createIronBed = (floor, x, z, name) => {
    const baseY = floor * FH;
    const bed = new THREE10.Group();
    bed.name = name;
    bed.position.set(x, baseY, z);
    floorGroups[floor].add(bed);
    const bW = 1.18;
    const bL = 2.02;
    for (const bx of [-bW * 0.5, bW * 0.5]) {
      for (const bz of [-bL * 0.5, bL * 0.5]) {
        const ph = bz < 0 ? 1.05 : 0.72;
        const post = setShadow(
          new THREE10.Mesh(trackGeo(new THREE10.CylinderGeometry(0.024, 0.024, ph, 8)), mats.rustedIronMat)
        );
        post.position.set(bx, ph * 0.5, bz);
        bed.add(post);
      }
    }
    const headRail = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(bW, 0.04, 0.04)), mats.rustedIronMat)
    );
    headRail.position.set(0, 1, -bL * 0.5);
    bed.add(headRail);
    for (let b = -3; b <= 3; b++) {
      const bar = new THREE10.Mesh(
        trackGeo(new THREE10.CylinderGeometry(0.011, 0.011, 0.55, 6)),
        mats.rustedIronMat
      );
      bar.position.set(b * 0.15, 0.72, -bL * 0.5);
      bar.rotation.z = b === 1 ? 0.08 : 0;
      bed.add(bar);
    }
    const bedBase = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(bW, 0.06, bL)), mats.rustedIronMat)
    );
    bedBase.position.set(0, 0.44, 0);
    bed.add(bedBase);
    const mattress = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(bW - 0.06, 0.17, bL - 0.06)), mats.mattressMat)
    );
    mattress.position.set(0, 0.55, 0);
    bed.add(mattress);
    const pillow = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.54, 0.09, 0.34)), mats.mattressMat)
    );
    pillow.position.set(-0.08, 0.67, -0.7);
    pillow.rotation.set(0.14, 0.2, -0.05);
    bed.add(pillow);
    const blanket = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(bW - 0.02, 0.05, 1.12)), mats.blanketMat)
    );
    blanket.position.set(0.07, 0.64, 0.24);
    blanket.rotation.set(0, -0.08, -0.12);
    bed.add(blanket);
  };
  const createBoardedWindow = (floor, x, yLocal, z, rotY) => {
    const win = new THREE10.Group();
    win.position.set(x, floor * FH + yLocal, z);
    win.rotation.y = rotY;
    floorGroups[floor].add(win);
    win.add(
      new THREE10.Mesh(trackGeo(new THREE10.PlaneGeometry(1.32, 1.38)), mats.windowPaneMat)
    );
    const trim = new THREE10.Mesh(
      trackGeo(new THREE10.BoxGeometry(1.42, 0.08, 0.06)),
      mats.oakWoodMat
    );
    trim.position.set(0, -0.71, 0.02);
    win.add(trim);
    for (const p of [
      { py: 0.42, rz: -0.06 },
      { py: 0.04, rz: 0.04 },
      { py: -0.34, rz: -0.08 }
    ]) {
      const plank = setShadow(
        new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(1.48, 0.14, 0.04)), mats.oakWoodMat)
      );
      plank.position.set(0, p.py, 0.035);
      plank.rotation.z = p.rz;
      win.add(plank);
    }
  };
  const createSimpleTable = (floor, x, z, w, d, h, mat) => {
    const tGroup = new THREE10.Group();
    tGroup.position.set(x, floor * FH, z);
    floorGroups[floor].add(tGroup);
    const top = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(w, 0.05, d)), mat)
    );
    top.position.set(0, h, 0);
    tGroup.add(top);
    for (const lx of [-w * 0.44, w * 0.44]) {
      for (const lz of [-d * 0.42, d * 0.42]) {
        const leg = setShadow(
          new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.05, h - 0.02, 0.05)), mat)
        );
        leg.position.set(lx, (h - 0.02) * 0.5, lz);
        tGroup.add(leg);
      }
    }
    return tGroup;
  };
  const createBookcase = (floor, x, z, rotY) => {
    const bc = new THREE10.Group();
    bc.position.set(x, floor * FH, z);
    bc.rotation.y = rotY;
    floorGroups[floor].add(bc);
    const bcBack = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(1.2, 2.05, 0.04)), mats.darkCabinetWoodMat)
    );
    bcBack.position.set(0, 1.025, -0.2);
    bc.add(bcBack);
    for (const sx of [-0.58, 0.58]) {
      const side = setShadow(
        new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.04, 2.05, 0.44)), mats.darkCabinetWoodMat)
      );
      side.position.set(sx, 1.025, 0);
      bc.add(side);
    }
    for (let s = 0; s < 5; s++) {
      const shelf = new THREE10.Mesh(
        trackGeo(new THREE10.BoxGeometry(1.16, 0.035, 0.42)),
        mats.darkCabinetWoodMat
      );
      shelf.position.set(0, 0.08 + s * 0.48, 0);
      bc.add(shelf);
      if (s > 0 && s < 4) {
        for (let bk = 0; bk < 5; bk++) {
          const book = new THREE10.Mesh(
            trackGeo(new THREE10.BoxGeometry(0.05, 0.24 + bk % 2 * 0.04, 0.26)),
            bk % 2 === 0 ? mats.blanketMat : mats.rustedIronMat
          );
          book.position.set(-0.42 + bk * 0.16, 0.22 + s * 0.48, 0.04);
          book.rotation.z = bk === 4 ? -0.35 : 0;
          bc.add(book);
        }
      }
    }
  };
  createBoardedWindow(2, -5.91, 1.56, -3.55, Math.PI * 0.5);
  createBoardedWindow(2, 5.91, 1.56, -2.5, -Math.PI * 0.5);
  createBoardedWindow(2, -5.91, 1.56, 1.85, Math.PI * 0.5);
  createBoardedWindow(2, 5.91, 1.56, 2, -Math.PI * 0.5);
  createIronBed(2, -4.85, -3.7, "Bed_3F");
  createWardrobe({
    id: "3f-wardrobe-bed",
    floor: 2,
    name: "Wardrobe_3F_Bed",
    x: -5.48,
    z: -1.6,
    rotY: Math.PI * 0.5,
    w: 1.36,
    h: 2.15,
    d: 0.84,
    mat: mats.oakWoodMat,
    restCrack: 0.26
  });
  const crib = new THREE10.Group();
  crib.name = "NurseryCrib_3F";
  crib.position.set(-4.5, 2 * FH, 1.5);
  floorGroups[2].add(crib);
  const cribBase = setShadow(
    new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(1.25, 0.14, 0.92)), mats.oakWoodMat)
  );
  cribBase.position.set(0, 0.34, 0);
  crib.add(cribBase);
  crib.add(
    setShadow(new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(1.18, 0.14, 0.84)), mats.mattressMat))
  ).position.set(0, 0.46, 0);
  for (const cx of [-0.58, 0.58]) {
    for (const cz of [-0.42, 0.42]) {
      const p = new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.06, 0.95, 0.06)), mats.oakWoodMat);
      p.position.set(cx, 0.475, cz);
      crib.add(p);
    }
  }
  for (let i = -4; i <= 4; i++) {
    for (const cz of [-0.42, 0.42]) {
      const slat = new THREE10.Mesh(
        trackGeo(new THREE10.CylinderGeometry(0.012, 0.012, 0.55, 6)),
        mats.oakWoodMat
      );
      slat.position.set(i * 0.12, 0.66, cz);
      crib.add(slat);
    }
  }
  createWardrobe({
    id: "3f-wardrobe-nursery",
    floor: 2,
    name: "Wardrobe_3F_Nursery",
    x: -5.48,
    z: 3.6,
    rotY: Math.PI * 0.5,
    w: 1.36,
    h: 2.15,
    d: 0.84,
    mat: mats.oakWoodMat,
    hasClueNote: true,
    restCrack: 0.24
  });
  const studyDesk = createSimpleTable(2, 4.6, -4.1, 1.4, 0.82, 0.76, mats.oakWoodMat);
  const crtBody = setShadow(
    new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.46, 0.38, 0.34)), mats.crtBeigeMat)
  );
  crtBody.position.set(-0.18, 0.98, -0.06);
  studyDesk.add(crtBody);
  const crtScreen = new THREE10.Mesh(
    trackGeo(new THREE10.PlaneGeometry(0.38, 0.3)),
    mats.crtScreenMat
  );
  crtScreen.position.set(-0.18, 0.98, 0.115);
  studyDesk.add(crtScreen);
  const kb = new THREE10.Mesh(
    trackGeo(new THREE10.BoxGeometry(0.42, 0.024, 0.15)),
    mats.darkSteelMat
  );
  kb.position.set(-0.15, 0.8, 0.22);
  studyDesk.add(kb);
  createBookcase(2, 2.45, -5.1, 0);
  createWardrobe({
    id: "3f-locker-storage",
    floor: 2,
    name: "Locker_3F_Storage",
    x: 5.48,
    z: 3.9,
    rotY: -Math.PI * 0.5,
    w: 1.36,
    h: 2.12,
    d: 0.84,
    mat: mats.rustedIronMat,
    isSteelLocker: true,
    restCrack: 0.22
  });
  for (const [cx, cy, cz, sz] of [
    [4.1, 0.35, 2.38, 0.68],
    [3.85, 0.94, 2.34, 0.5],
    [4.55, 0.28, 2.58, 0.54]
  ]) {
    const crate = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(sz, sz, sz)), mats.oakWoodMat)
    );
    crate.position.set(cx, 2 * FH + cy, cz);
    crate.rotation.y = cx * 0.4;
    floorGroups[2].add(crate);
  }
  createBoardedWindow(1, -5.91, 1.56, -2.5, Math.PI * 0.5);
  createBoardedWindow(1, 5.91, 1.56, -3.9, -Math.PI * 0.5);
  createBoardedWindow(1, -5.91, 1.56, 2.5, Math.PI * 0.5);
  createBoardedWindow(1, 5.91, 1.56, 2.5, -Math.PI * 0.5);
  createIronBed(1, -4.85, -3.4, "Bed_2F");
  const vanity = createSimpleTable(1, -5.4, -1.05, 0.62, 1, 0.78, mats.darkCabinetWoodMat);
  const vMir = new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.04, 0.8, 0.68)), mats.mirrorMat);
  vMir.position.set(-0.22, 1.24, 0);
  vanity.add(vMir);
  const libTable = createSimpleTable(1, 3.25, -2.75, 1.1, 1.2, 0.76, mats.darkCabinetWoodMat);
  const openBook = new THREE10.Mesh(
    trackGeo(new THREE10.BoxGeometry(0.38, 0.03, 0.28)),
    mats.clueNoteMat
  );
  openBook.position.set(0, 0.79, 0.1);
  openBook.rotation.y = 0.24;
  libTable.add(openBook);
  createWardrobe({
    id: "2f-wardrobe-library",
    floor: 1,
    name: "Armoire_2F_Library",
    x: 5.48,
    z: -2.1,
    rotY: -Math.PI * 0.5,
    w: 1.36,
    h: 2.15,
    d: 0.84,
    mat: mats.darkCabinetWoodMat,
    hasClueNote: true,
    restCrack: 0.24
  });
  createBookcase(1, 3.6, -5.18, 0);
  const tub = setShadow(
    new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.86, 0.58, 1.88)), mats.mattressMat)
  );
  tub.position.set(-5.25, FH + 0.29, 2.8);
  floorGroups[1].add(tub);
  const tubHollow = new THREE10.Mesh(
    trackGeo(new THREE10.PlaneGeometry(0.64, 1.64)),
    mats.darkSteelMat
  );
  tubHollow.rotation.x = -Math.PI * 0.5;
  tubHollow.position.set(-5.25, FH + 0.59, 2.8);
  floorGroups[1].add(tubHollow);
  createWardrobe({
    id: "2f-locker-bath",
    floor: 1,
    name: "LinenCabinet_2F_Bath",
    x: -2.5,
    z: 5.1,
    rotY: Math.PI,
    w: 1.36,
    h: 2.12,
    d: 0.84,
    mat: mats.oakWoodMat,
    restCrack: 0.22
  });
  createSimpleTable(1, 4.1, 1.75, 1.3, 0.95, 0.76, mats.darkCabinetWoodMat);
  const fileCab = new THREE10.Group();
  fileCab.name = "FilingCabinet_2F";
  fileCab.position.set(5.45, FH, 2.2);
  fileCab.rotation.y = -Math.PI * 0.5;
  floorGroups[1].add(fileCab);
  fileCab.add(
    setShadow(new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.56, 1.48, 0.62)), mats.darkSteelMat))
  ).position.set(0, 0.74, 0);
  for (let d = 0; d < 4; d++) {
    const drawer = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.48, 0.29, 0.52)), mats.rustedIronMat)
    );
    drawer.position.set(0, 0.22 + d * 0.34, 0.08);
    fileCab.add(drawer);
    if (d === 2) {
      hinges.push({
        id: "2f-cabinet-archive",
        pivot: drawer,
        axis: "z",
        closedValue: 0.1,
        peekValue: 0.1,
        openValue: 0.42,
        current: 0.1,
        type: "slideZ"
      });
    }
  }
  createBoardedWindow(0, -5.91, 1.56, -3.9, Math.PI * 0.5);
  createBoardedWindow(0, 5.91, 1.56, -2.5, -Math.PI * 0.5);
  createBoardedWindow(0, -4.3, 1.56, 5.51, Math.PI);
  createBoardedWindow(0, 4.3, 1.56, 5.51, Math.PI);
  createIronBed(0, -4.8, -3.9, "Cot_1F");
  createWardrobe({
    id: "1f-locker-utility",
    floor: 0,
    name: "Locker_1F_Quarters",
    x: -5.48,
    z: -2,
    rotY: Math.PI * 0.5,
    w: 1.36,
    h: 2.12,
    d: 0.84,
    mat: mats.rustedIronMat,
    isSteelLocker: true,
    restCrack: 0.22
  });
  createSimpleTable(0, 4.05, -2.8, 1.4, 1.05, 0.78, mats.oakWoodMat);
  const fuseBox = setShadow(
    new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.42, 0.64, 0.14)), mats.darkSteelMat)
  );
  fuseBox.position.set(5.86, 1.45, -2.8);
  floorGroups[0].add(fuseBox);
  const counter = new THREE10.Group();
  counter.name = "KitchenCounter_1F";
  counter.position.set(-5.4, 0, 2.55);
  floorGroups[0].add(counter);
  counter.add(
    setShadow(new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.75, 0.88, 2.6)), mats.darkCabinetWoodMat))
  ).position.set(0, 0.44, 0);
  counter.add(
    setShadow(new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.8, 0.05, 2.66)), mats.porchConcreteMat))
  ).position.set(0.02, 0.9, 0);
  counter.add(
    new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.44, 0.06, 0.54)), mats.darkSteelMat)
  ).position.set(0.04, 0.91, -0.35);
  createSimpleTable(0, -3.55, 2.45, 1.18, 0.92, 0.76, mats.oakWoodMat);
  createWardrobe({
    id: "1f-wardrobe-pantry",
    floor: 0,
    name: "PantryWardrobe_1F",
    x: -2.5,
    z: 5.1,
    rotY: Math.PI,
    w: 1.36,
    h: 2.12,
    d: 0.84,
    mat: mats.oakWoodMat,
    hasClueNote: true,
    restCrack: 0.24
  });
  const sofa = new THREE10.Group();
  sofa.name = "ParlorSofa_1F";
  sofa.position.set(5.05, 0, 2.45);
  sofa.rotation.y = -Math.PI * 0.5;
  floorGroups[0].add(sofa);
  sofa.add(
    setShadow(new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(2, 0.34, 0.88)), mats.sofaFabricMat))
  ).position.set(0, 0.24, 0);
  sofa.add(
    setShadow(new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(2, 0.56, 0.22)), mats.sofaFabricMat))
  ).position.set(0, 0.66, -0.33);
  for (let c = -1; c <= 1; c++) {
    const cushion = setShadow(
      new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.53, 0.14, 0.66)), mats.mattressMat)
    );
    cushion.position.set(c * 0.56, 0.46, 0.08);
    sofa.add(cushion);
  }
  createSimpleTable(0, 3.7, 2.45, 0.68, 1, 0.44, mats.oakWoodMat);
  createWardrobe({
    id: "1f-wardrobe-parlor",
    floor: 0,
    name: "ParlorArmoire_1F",
    x: 2.5,
    z: 5.1,
    rotY: Math.PI,
    w: 1.36,
    h: 2.15,
    d: 0.84,
    mat: mats.darkCabinetWoodMat,
    restCrack: 0.24
  });
  const clockGroup = new THREE10.Group();
  clockGroup.name = "GrandfatherClock_1F";
  clockGroup.position.set(5.45, 0, 4.72);
  clockGroup.rotation.y = -Math.PI * 0.72;
  floorGroups[0].add(clockGroup);
  clockGroup.add(
    setShadow(new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.56, 0.5, 0.4)), mats.darkCabinetWoodMat))
  ).position.set(0, 0.25, 0);
  clockGroup.add(
    setShadow(new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.44, 1.18, 0.32)), mats.darkCabinetWoodMat))
  ).position.set(0, 1.09, 0);
  clockGroup.add(
    setShadow(new THREE10.Mesh(trackGeo(new THREE10.BoxGeometry(0.54, 0.52, 0.38)), mats.darkCabinetWoodMat))
  ).position.set(0, 1.94, 0);
  clockGroup.add(
    new THREE10.Mesh(trackGeo(new THREE10.CircleGeometry(0.16, 18)), mats.clueNoteMat)
  ).position.set(0, 1.94, 0.195);
  const skipHouseDynamic = /* @__PURE__ */ new Set([
    ...hinges.map((h) => h.pivot),
    ...lampPivots.map((l) => l.pivot)
  ]);
  if (exitDoorHinge) skipHouseDynamic.add(exitDoorHinge);
  if (exitKeypadLedMesh) skipHouseDynamic.add(exitKeypadLedMesh);
  for (let fi = 0; fi < floorGroups.length; fi++) {
    mergeStaticMeshesByMaterial(floorGroups[fi], skipHouseDynamic, trackGeo, {
      includeTransparentDepthWriteFalse: true
    });
  }
  mergeStaticMeshesByMaterial(roofGroup, skipHouseDynamic, trackGeo, {
    includeTransparentDepthWriteFalse: true
  });
  let triangleCount = 0;
  exportGroup.traverse((obj) => {
    if (obj.isMesh) {
      const geo = obj.geometry;
      if (geo.index) triangleCount += Math.floor(geo.index.count / 3);
      else if (geo.attributes.position) triangleCount += Math.floor(geo.attributes.position.count / 3);
    }
  });
  let currentExitAngle = 0;
  return {
    group,
    exportGroup,
    triangleCount,
    setFloorView: (filter, cutaway) => {
      if (!cutaway) {
        floorGroups[0].visible = true;
        floorGroups[1].visible = true;
        floorGroups[2].visible = true;
        roofGroup.visible = true;
        return;
      }
      roofGroup.visible = false;
      if (filter === "all") {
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
    setStudyDigit: (digit) => {
      mats.updateStudyDigit(digit);
    },
    setStandaloneGroundVisible: (visible) => {
      yardGround.visible = visible;
      exterior.setOuterWoodsVisible(visible);
    },
    update: (elapsed, delta, flicker, state, isNight = true) => {
      for (const l of lampPivots) {
        l.pivot.rotation.z = Math.sin(elapsed * 1.15 + l.phase) * 0.05;
        l.pivot.rotation.x = Math.cos(elapsed * 0.85 + l.phase) * 0.025;
      }
      const bulbSample = evaluateFlickerChannel(elapsed, 0, flicker, isNight);
      mats.bulbMat.emissiveIntensity = !isNight ? 0.75 : bulbSample.isOn ? 1.65 * bulbSample.factor : 0.03;
      mats.crtScreenMat.emissiveIntensity = 0.82 + Math.sin(elapsed * 16) * 0.14 + Math.cos(elapsed * 5.2) * 0.1;
      exterior.update(elapsed, flicker);
      for (const h of hinges) {
        const isHiding = state.hidingId === h.id;
        const isWalkedIn = state.walkedInId === h.id;
        const isNearby = h.id !== "2f-cabinet-archive" && state.nearbyId === h.id;
        const isOpen = state.openedIds.has(h.id) || isWalkedIn || isNearby;
        const goal = isHiding ? h.peekValue : isOpen ? h.openValue : h.closedValue;
        h.current = THREE10.MathUtils.damp(h.current, goal, 7.5, delta);
        if (h.type === "rotate") {
          h.pivot.rotation[h.axis] = h.current;
        } else {
          h.pivot.position.z = h.current;
        }
      }
      if (exitDoorHinge) {
        const exitGoal = state.exitUnlocked ? -1.48 : 0;
        currentExitAngle = THREE10.MathUtils.damp(currentExitAngle, exitGoal, 5.5, delta);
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
    }
  };
}

// src/house/houseLighting.ts
import * as THREE11 from "three";
var PRESET_CONFIG = {
  daylight: {
    bgHex: 4164324,
    fogDensity: 85e-5,
    campusFogDensity: 85e-5,
    envIntensity: 0.38,
    keyColor: 16774622,
    keyIntensity: 2.35,
    hemiSky: 10277119,
    hemiGround: 4940598,
    hemiIntensity: 1.05,
    roomBulbColor: 16317180,
    roomBulbIntensity: 1.4,
    exitColor: 2278750,
    exitIntensity: 0.4
  },
  morgue: {
    bgHex: 131846,
    fogDensity: 0.048,
    campusFogDensity: 0.025,
    envIntensity: 0.02,
    keyColor: 6058900,
    keyIntensity: 0.2,
    hemiSky: 857378,
    hemiGround: 131587,
    hemiIntensity: 0.075,
    roomBulbColor: 14281945,
    roomBulbIntensity: 0.55,
    exitColor: 15680580,
    exitIntensity: 2.2
  },
  ritual: {
    bgHex: 262402,
    fogDensity: 0.052,
    campusFogDensity: 0.027,
    envIntensity: 0.018,
    keyColor: 9055268,
    keyIntensity: 0.22,
    hemiSky: 2230794,
    hemiGround: 196865,
    hemiIntensity: 0.065,
    roomBulbColor: 16281969,
    roomBulbIntensity: 0.65,
    exitColor: 16722731,
    exitIntensity: 2.6
  },
  flashlight: {
    bgHex: 65795,
    fogDensity: 0.058,
    campusFogDensity: 0.032,
    envIntensity: 0.01,
    keyColor: 3688026,
    keyIntensity: 0.1,
    hemiSky: 527378,
    hemiGround: 65794,
    hemiIntensity: 0.035,
    roomBulbColor: 16762764,
    roomBulbIntensity: 0.3,
    exitColor: 14427686,
    exitIntensity: 1.8
  }
};
function createHouseLighting(isSoftwareGl) {
  const group = new THREE11.Group();
  group.name = "HouseLightingRig";
  let currentMode = "campus";
  let currentPreset = "morgue";
  let activeScene = null;
  let lastCameraY = 12;
  const keyLight = new THREE11.DirectionalLight(10467540, 1.15);
  keyLight.position.set(9.5, 16.5, 10.5);
  keyLight.target.position.set(0, 3.5, 0);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 36;
  const d = 10.5;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -5e-4;
  keyLight.shadow.normalBias = 0.025;
  group.add(keyLight);
  group.add(keyLight.target);
  const hemiLight = new THREE11.HemisphereLight(3558755, 723465, 0.52);
  group.add(hemiLight);
  const houseLightsGroup = new THREE11.Group();
  houseLightsGroup.name = "HouseSpecificLights";
  group.add(houseLightsGroup);
  const floor3Light = new THREE11.PointLight(16770229, 2.2, 13.5, 1.5);
  floor3Light.position.set(-1.4, 8.2, -1.6);
  houseLightsGroup.add(floor3Light);
  const study3CrtLight = new THREE11.PointLight(3003583, 1.9, 8.5, 1.6);
  study3CrtLight.position.set(4.1, 7.55, -3.5);
  houseLightsGroup.add(study3CrtLight);
  const floor2Light = new THREE11.PointLight(16770229, 2.2, 14, 1.5);
  floor2Light.position.set(0, 5.2, -0.5);
  houseLightsGroup.add(floor2Light);
  const floor1Light = new THREE11.PointLight(16770229, 2.1, 13.5, 1.5);
  floor1Light.position.set(0, 2.35, -0.4);
  houseLightsGroup.add(floor1Light);
  const exit1Light = new THREE11.PointLight(14427686, 3.8, 7.5, 1.7);
  exit1Light.position.set(0, 2.3, 4.8);
  houseLightsGroup.add(exit1Light);
  const yardPoleLight = new THREE11.PointLight(16752451, 4.6, 16.5, 1.45);
  yardPoleLight.position.set(-4.4, 5.6, 10.6);
  houseLightsGroup.add(yardPoleLight);
  const yardPoleRightLight = new THREE11.PointLight(16752451, 3.2, 15, 1.45);
  yardPoleRightLight.position.set(4.4, 5.6, 10.6);
  houseLightsGroup.add(yardPoleRightLight);
  const campusLightsGroup = new THREE11.Group();
  campusLightsGroup.name = "CampusSpookyLights";
  group.add(campusLightsGroup);
  const CAMPUS_LAMP_NODES = [
    { x: 0, y: 5.8, z: 179, color: 16743196, baseIntensity: 2.2, distance: 18, decay: 1.55, phase: "a" },
    { x: -3.2, y: 6, z: 144, color: 16749622, baseIntensity: 1.8, distance: 16, decay: 1.6, phase: "b" },
    { x: 3.2, y: 6, z: 108, color: 16749622, baseIntensity: 1.8, distance: 16, decay: 1.6, phase: "a" },
    { x: -3.2, y: 6, z: 66, color: 16749622, baseIntensity: 1.7, distance: 16, decay: 1.6, phase: "b" },
    { x: 0, y: 5.6, z: 34, color: 15672099, baseIntensity: 2.4, distance: 22, decay: 1.55, phase: "red" },
    { x: 57, y: 4.8, z: -18, color: 14427686, baseIntensity: 1.6, distance: 16, decay: 1.6, phase: "a" },
    { x: 36, y: 4.2, z: 117, color: 10105874, baseIntensity: 1.4, distance: 14, decay: 1.65, phase: "b" },
    // 3F House porch, yard & interior CRT glow (world coordinates matching HOUSE_LOT [42, 0.16, 108], rotY=PI)
    { x: 46.4, y: 5.76, z: 97.4, color: 16752451, baseIntensity: 2.4, distance: 16, decay: 1.5, phase: "b" },
    { x: 37.6, y: 5.76, z: 97.4, color: 16752451, baseIntensity: 1.8, distance: 15, decay: 1.5, phase: "a" },
    { x: 42, y: 2.46, z: 103.2, color: 14427686, baseIntensity: 2.2, distance: 9, decay: 1.65, phase: "b" },
    { x: 37.9, y: 7.71, z: 111.5, color: 3003583, baseIntensity: 1.8, distance: 10, decay: 1.6, phase: "a" }
  ];
  const CAMPUS_LAMP_POOL_SIZE = 4;
  const campusLampPool = Array.from({ length: CAMPUS_LAMP_POOL_SIZE }, () => {
    const pt = new THREE11.PointLight(16749622, 0, 18, 1.55);
    campusLightsGroup.add(pt);
    return pt;
  });
  const bestLampIndices = [-1, -1, -1, -1];
  const bestLampDistSq = [Infinity, Infinity, Infinity, Infinity];
  let lastFocusX = 0;
  let lastFocusZ = 180;
  const flashlight = new THREE11.SpotLight(16774100, 0, 48, Math.PI / 3.8, 0.52, 0.9);
  flashlight.position.set(0, 7.6, 0);
  flashlight.target.position.set(0, 7.5, 1);
  group.add(flashlight);
  group.add(flashlight.target);
  const flashlightFill = new THREE11.PointLight(16772816, 0, 10.5, 1.45);
  flashlightFill.position.set(0, 7.6, 0);
  group.add(flashlightFill);
  const computeCampusDensity = (baseDensity, cameraY) => {
    if (currentPreset === "daylight" || cameraY <= 22) return baseDensity;
    const scale = Math.max(0.11, 18 / Math.max(18, cameraY));
    return Math.max(22e-4, baseDensity * scale);
  };
  const syncFogAndLights = () => {
    const cfg = PRESET_CONFIG[currentPreset];
    if (activeScene) {
      activeScene.background = new THREE11.Color(cfg.bgHex);
      activeScene.environmentIntensity = cfg.envIntensity;
      const density = currentMode === "campus" ? computeCampusDensity(cfg.campusFogDensity, lastCameraY) : cfg.fogDensity;
      activeScene.fog = new THREE11.FogExp2(cfg.bgHex, density);
    }
    keyLight.color.setHex(cfg.keyColor);
    keyLight.intensity = currentMode === "campus" && currentPreset !== "daylight" ? cfg.keyIntensity * 0.96 : cfg.keyIntensity;
    hemiLight.color.setHex(cfg.hemiSky);
    hemiLight.groundColor.setHex(cfg.hemiGround);
    hemiLight.intensity = currentMode === "campus" && currentPreset !== "daylight" ? cfg.hemiIntensity * 0.88 : cfg.hemiIntensity;
    floor3Light.color.setHex(cfg.roomBulbColor);
    floor2Light.color.setHex(cfg.roomBulbColor);
    floor1Light.color.setHex(cfg.roomBulbColor);
    floor3Light.intensity = cfg.roomBulbIntensity;
    floor2Light.intensity = cfg.roomBulbIntensity;
    floor1Light.intensity = cfg.roomBulbIntensity * 0.95;
    exit1Light.color.setHex(cfg.exitColor);
    exit1Light.intensity = cfg.exitIntensity;
    campusLightsGroup.visible = currentMode === "campus" && currentPreset !== "daylight";
  };
  const updateAltitudeFog = (cameraY) => {
    lastCameraY = cameraY;
    if (activeScene && currentMode === "campus" && currentPreset !== "daylight" && activeScene.fog instanceof THREE11.FogExp2) {
      activeScene.fog.density = computeCampusDensity(
        PRESET_CONFIG[currentPreset].campusFogDensity,
        cameraY
      );
    }
  };
  const applyPreset = (preset, scene) => {
    currentPreset = preset;
    activeScene = scene;
    syncFogAndLights();
  };
  const updateCampusLampPool = (focusX, focusZ, campusNight, enabled, preset, blackoutA, blackoutB) => {
    if (currentMode !== "campus" || !campusNight) {
      for (let p = 0; p < CAMPUS_LAMP_POOL_SIZE; p++) {
        campusLampPool[p].intensity = 0;
      }
      return;
    }
    bestLampIndices[0] = bestLampIndices[1] = bestLampIndices[2] = bestLampIndices[3] = -1;
    bestLampDistSq[0] = bestLampDistSq[1] = bestLampDistSq[2] = bestLampDistSq[3] = Infinity;
    for (let i = 0; i < CAMPUS_LAMP_NODES.length; i++) {
      const n = CAMPUS_LAMP_NODES[i];
      const dx = n.x - focusX;
      const dz = n.z - focusZ;
      const d2 = dx * dx + dz * dz;
      if (d2 >= bestLampDistSq[CAMPUS_LAMP_POOL_SIZE - 1]) continue;
      let slot = CAMPUS_LAMP_POOL_SIZE - 1;
      while (slot > 0 && d2 < bestLampDistSq[slot - 1]) {
        bestLampDistSq[slot] = bestLampDistSq[slot - 1];
        bestLampIndices[slot] = bestLampIndices[slot - 1];
        slot--;
      }
      bestLampDistSq[slot] = d2;
      bestLampIndices[slot] = i;
    }
    for (let p = 0; p < CAMPUS_LAMP_POOL_SIZE; p++) {
      const pt = campusLampPool[p];
      const idx = bestLampIndices[p];
      if (idx < 0 || bestLampDistSq[p] > 95 * 95) {
        pt.intensity = 0;
        continue;
      }
      const n = CAMPUS_LAMP_NODES[idx];
      pt.position.set(n.x, n.y, n.z);
      pt.color.setHex(n.color);
      pt.distance = n.distance;
      pt.decay = n.decay;
      if (!enabled) {
        pt.intensity = n.baseIntensity;
      } else if (n.phase === "red") {
        pt.intensity = preset === "ritual" ? 3.2 * blackoutB : n.baseIntensity * (0.45 + blackoutB * 0.55);
      } else if (n.phase === "a") {
        pt.intensity = n.baseIntensity * (0.28 + blackoutA * 0.74);
      } else {
        pt.intensity = n.baseIntensity * (0.24 + blackoutB * 0.78);
      }
    }
  };
  const updateFlicker = (elapsed, enabled, preset, focusX, focusZ) => {
    if (focusX !== void 0) lastFocusX = focusX;
    if (focusZ !== void 0) lastFocusZ = focusZ;
    const cfg = PRESET_CONFIG[preset];
    const baseLeftYard = preset === "daylight" ? 0 : preset === "flashlight" ? 2.8 : 4.6;
    const baseRightYard = preset === "daylight" ? 0 : preset === "flashlight" ? 2 : 3.2;
    const campusNight = preset !== "daylight";
    if (!enabled) {
      if (activeScene && activeScene.background instanceof THREE11.Color) {
        activeScene.background.setHex(cfg.bgHex);
      }
      keyLight.intensity = currentMode === "campus" && campusNight ? cfg.keyIntensity * 0.96 : cfg.keyIntensity;
      floor3Light.intensity = cfg.roomBulbIntensity;
      floor2Light.intensity = cfg.roomBulbIntensity;
      floor1Light.intensity = cfg.roomBulbIntensity * 0.95;
      exit1Light.intensity = cfg.exitIntensity;
      yardPoleLight.intensity = baseLeftYard;
      yardPoleRightLight.intensity = baseRightYard;
      updateCampusLampPool(lastFocusX, lastFocusZ, campusNight, false, preset, 1, 1);
      return;
    }
    const waveA = Math.sin(elapsed * 23) * 0.35 + Math.sin(elapsed * 47) * 0.25 + Math.cos(elapsed * 7.3) * 0.4;
    const waveB = Math.sin(elapsed * 19 + 1.4) * 0.45 + Math.cos(elapsed * 37) * 0.35;
    const blackoutA = waveA < -0.52 ? 0.08 : 0.65 + Math.max(0, waveA) * 0.32;
    const blackoutB = waveB < -0.42 ? 0.1 : 0.68 + Math.max(0, waveB) * 0.28;
    const fl3 = evaluateFlickerChannel(elapsed, 0, true, campusNight);
    const fl2 = evaluateFlickerChannel(elapsed, 1, true, campusNight);
    const fl1 = evaluateFlickerChannel(elapsed, 2, true, campusNight);
    floor3Light.intensity = cfg.roomBulbIntensity * (fl3.isOn ? fl3.factor : 0.02);
    floor2Light.intensity = cfg.roomBulbIntensity * (fl2.isOn ? fl2.factor : 0.02);
    floor1Light.intensity = cfg.roomBulbIntensity * 0.9 * (fl1.isOn ? fl1.factor : 0.02);
    exit1Light.intensity = cfg.exitIntensity * (0.6 + blackoutB * 0.4);
    yardPoleLight.intensity = baseLeftYard * 0.45 * (0.3 + blackoutB * 0.7);
    yardPoleRightLight.intensity = baseRightYard * 0.45 * (0.32 + blackoutA * 0.68);
    if (campusNight) {
      updateCampusLampPool(lastFocusX, lastFocusZ, campusNight, true, preset, blackoutA, blackoutB);
      if (currentMode === "campus") {
        const cycle = elapsed % 12.6;
        const lightning = cycle > 11.4 && cycle < 11.53 || cycle > 11.67 && cycle < 11.79;
        keyLight.intensity = cfg.keyIntensity * (lightning ? 2.4 : 0.96);
        if (activeScene && activeScene.background instanceof THREE11.Color) {
          activeScene.background.setHex(lightning ? 857378 : cfg.bgHex);
        }
      }
    }
  };
  const configureForMode = (mode) => {
    currentMode = mode;
    if (mode === "campus") {
      houseLightsGroup.visible = false;
      houseLightsGroup.position.set(42, 0.16, 108);
      houseLightsGroup.rotation.y = Math.PI;
      keyLight.position.set(86, 138, 112);
      keyLight.target.position.set(0, 2, 22);
      keyLight.shadow.camera.left = -165;
      keyLight.shadow.camera.right = 165;
      keyLight.shadow.camera.top = 185;
      keyLight.shadow.camera.bottom = -185;
      keyLight.shadow.camera.far = 360;
      keyLight.shadow.camera.updateProjectionMatrix();
    } else {
      houseLightsGroup.visible = mode === "house";
      houseLightsGroup.position.set(0, 0, 0);
      houseLightsGroup.rotation.y = 0;
      const frustum = mode === "plaza" ? 24 : mode === "coe" || mode === "osas" ? 18 : 10.5;
      keyLight.position.set(
        mode === "house" ? 9.5 : 16,
        mode === "house" ? 16.5 : 26,
        mode === "house" ? 10.5 : 18
      );
      keyLight.target.position.set(0, mode === "house" ? 3.5 : 2, 0);
      keyLight.shadow.camera.left = -frustum;
      keyLight.shadow.camera.right = frustum;
      keyLight.shadow.camera.top = frustum;
      keyLight.shadow.camera.bottom = -frustum;
      keyLight.shadow.camera.far = mode === "house" ? 36 : 64;
      keyLight.shadow.camera.updateProjectionMatrix();
    }
    syncFogAndLights();
  };
  return {
    group,
    keyLight,
    hemiLight,
    flashlight,
    flashlightFill,
    applyPreset,
    configureForMode,
    updateAltitudeFog,
    updateFlicker
  };
}

// src/osas/osasBuilder.ts
import * as THREE13 from "three";

// src/osas/osasMaterials.ts
import * as THREE12 from "three";
function createOsasMaterials(maxAnisotropy) {
  const textures = [];
  const materials = [];
  const trackTex = (canvas, srgb, rx = 1, ry = 1) => {
    const tex = new THREE12.CanvasTexture(canvas);
    tex.wrapS = THREE12.RepeatWrapping;
    tex.wrapT = THREE12.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = Math.min(8, maxAnisotropy);
    if (srgb) tex.colorSpace = THREE12.SRGBColorSpace;
    tex.needsUpdate = true;
    textures.push(tex);
    return tex;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };
  const stW = 512;
  const stH = 256;
  const stCanvas = document.createElement("canvas");
  const stbCanvas = document.createElement("canvas");
  stCanvas.width = stbCanvas.width = stW;
  stCanvas.height = stbCanvas.height = stH;
  const stCtx = stCanvas.getContext("2d");
  const stbCtx = stbCanvas.getContext("2d");
  stCtx.fillStyle = "#382a22";
  stCtx.fillRect(0, 0, stW, stH);
  stbCtx.fillStyle = "#202020";
  stbCtx.fillRect(0, 0, stW, stH);
  const stoneRng = createSeededRng(7711);
  const stonePalette = [
    "#b68449",
    "#9a5738",
    "#d2b27c",
    "#74523a",
    "#c79252",
    "#5c4a3d",
    "#a76d44",
    "#dfcaa0"
  ];
  const rows = 10;
  const rowH = stH / rows;
  for (let r = 0; r < rows; r++) {
    let x = r % 2 * -18;
    while (x < stW) {
      const w = 32 + Math.floor(stoneRng() * 54);
      const h = rowH - 3;
      const y = r * rowH + 1.5;
      const tone = stonePalette[Math.floor(stoneRng() * stonePalette.length)];
      stCtx.fillStyle = tone;
      stCtx.fillRect(x + 1, y, w - 2, h);
      stCtx.fillStyle = "rgba(255,245,220,0.14)";
      stCtx.fillRect(x + 1, y, w - 2, 4);
      stCtx.fillStyle = "rgba(20,12,8,0.22)";
      stCtx.fillRect(x + 1, y + h - 4, w - 2, 4);
      const bumpLum = 135 + Math.floor(stoneRng() * 105);
      stbCtx.fillStyle = `rgb(${bumpLum},${bumpLum},${bumpLum})`;
      stbCtx.fillRect(x + 1.5, y + 0.5, w - 3, h - 1);
      x += w;
    }
  }
  const stoneAlbedo = trackTex(stCanvas, true, 2.2, 1.35);
  const stoneBump = trackTex(stbCanvas, false, 2.2, 1.35);
  const sgCanvas = document.createElement("canvas");
  sgCanvas.width = 1024;
  sgCanvas.height = 192;
  const sgCtx = sgCanvas.getContext("2d");
  sgCtx.fillStyle = "#ece3b8";
  sgCtx.fillRect(0, 0, 1024, 192);
  sgCtx.strokeStyle = "#3b1e23";
  sgCtx.lineWidth = 6;
  sgCtx.strokeRect(4, 4, 1016, 184);
  sgCtx.font = "bold 74px Arial, Helvetica, sans-serif";
  sgCtx.textAlign = "center";
  sgCtx.textBaseline = "middle";
  sgCtx.fillStyle = "rgba(0, 0, 0, 0.28)";
  sgCtx.fillText("STUDENT SERVICES", 515, 102);
  sgCtx.fillStyle = "#1f4f23";
  sgCtx.fillText("STUDENT SERVICES", 512, 98);
  const signAlbedo = trackTex(sgCanvas, true, 1, 1);
  const createBannerTex = (header, seed) => {
    const bc = document.createElement("canvas");
    bc.width = 512;
    bc.height = 128;
    const bCtx = bc.getContext("2d");
    const grad = bCtx.createLinearGradient(0, 0, 512, 128);
    grad.addColorStop(0, "#0f2d6b");
    grad.addColorStop(0.55, "#194fa8");
    grad.addColorStop(1, "#0c2454");
    bCtx.fillStyle = grad;
    bCtx.fillRect(0, 0, 512, 128);
    bCtx.fillStyle = "rgba(255,255,255,0.12)";
    bCtx.fillRect(0, 0, 512, 24);
    bCtx.fillStyle = "#e8f1ff";
    bCtx.font = "bold 13px sans-serif";
    bCtx.fillText(header, 16, 16);
    const rng = createSeededRng(seed);
    for (let i = 0; i < 8; i++) {
      const px = 42 + i * 54 + (rng() - 0.5) * 6;
      const ph = 48 + rng() * 18;
      bCtx.fillStyle = i % 3 === 0 ? "#dbeafe" : i % 2 === 0 ? "#1e3a8a" : "#f3e8ff";
      bCtx.beginPath();
      bCtx.arc(px, 118 - ph, 10, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.fillRect(px - 11, 128 - ph, 22, ph);
    }
    return trackTex(bc, true, 1, 1);
  };
  const bannerLeftAlbedo = createBannerTex("DEBESMSCAT  \u2022  OSAS  2021 - 2022", 91);
  const bannerRightAlbedo = createBannerTex("GLOW WITH PASSION  \u2022  IGNITE TOMORROW", 92);
  const grCanvas = document.createElement("canvas");
  grCanvas.width = grCanvas.height = 256;
  const grCtx = grCanvas.getContext("2d");
  const grImg = grCtx.createImageData(256, 256);
  const grRng = createSeededRng(404);
  for (let i = 0; i < 256 * 256; i++) {
    const n = grRng();
    const idx = i * 4;
    grImg.data[idx] = Math.floor(34 + n * 18);
    grImg.data[idx + 1] = Math.floor(46 + n * 22);
    grImg.data[idx + 2] = Math.floor(20 + n * 12);
    grImg.data[idx + 3] = 255;
  }
  grCtx.putImageData(grImg, 0, 0);
  const grassAlbedo = trackTex(grCanvas, true, 18, 18);
  const flCanvas = document.createElement("canvas");
  flCanvas.width = flCanvas.height = 256;
  const flCtx = flCanvas.getContext("2d");
  flCtx.fillStyle = "#18241f";
  flCtx.fillRect(0, 0, 256, 256);
  const flRng = createSeededRng(505);
  for (let i = 0; i < 42; i++) {
    const cx = 18 + flRng() * 220;
    const cy = 18 + flRng() * 220;
    const rad = 7 + flRng() * 9;
    flCtx.fillStyle = i % 2 === 0 ? "rgba(139, 92, 246, 0.72)" : "rgba(167, 139, 250, 0.6)";
    flCtx.beginPath();
    flCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    flCtx.fill();
    flCtx.fillStyle = "rgba(255, 255, 255, 0.55)";
    flCtx.beginPath();
    flCtx.arc(cx, cy, rad * 0.35, 0, Math.PI * 2);
    flCtx.fill();
  }
  const floralGlassAlbedo = trackTex(flCanvas, true, 1, 1);
  const acCanvas = document.createElement("canvas");
  acCanvas.width = acCanvas.height = 128;
  const acCtx = acCanvas.getContext("2d");
  acCtx.fillStyle = "#e7eaee";
  acCtx.fillRect(0, 0, 128, 128);
  acCtx.fillStyle = "#252930";
  acCtx.beginPath();
  acCtx.arc(48, 64, 38, 0, Math.PI * 2);
  acCtx.fill();
  acCtx.strokeStyle = "#9ca3af";
  acCtx.lineWidth = 2;
  for (let r = 10; r <= 36; r += 8) {
    acCtx.beginPath();
    acCtx.arc(48, 64, r, 0, Math.PI * 2);
    acCtx.stroke();
  }
  acCtx.fillStyle = "#334155";
  acCtx.fillRect(96, 22, 20, 10);
  const acFanAlbedo = trackTex(acCanvas, true, 1, 1);
  const lfCanvas = document.createElement("canvas");
  const lfaCanvas = document.createElement("canvas");
  lfCanvas.width = lfaCanvas.width = 128;
  lfCanvas.height = lfaCanvas.height = 128;
  const lfCtx = lfCanvas.getContext("2d");
  const lfaCtx = lfaCanvas.getContext("2d");
  lfCtx.fillStyle = "#6db33f";
  lfCtx.fillRect(0, 0, 128, 128);
  lfaCtx.fillStyle = "#000000";
  lfaCtx.fillRect(0, 0, 128, 128);
  const lfRng = createSeededRng(882);
  for (let i = 0; i < 16; i++) {
    const ang = i / 16 * Math.PI * 2 + (lfRng() - 0.5) * 0.25;
    const len = 34 + lfRng() * 20;
    const wid = 9 + lfRng() * 5;
    for (const ctx of [lfCtx, lfaCtx]) {
      ctx.save();
      ctx.translate(64, 64);
      ctx.rotate(ang);
      ctx.fillStyle = ctx === lfaCtx ? "#ffffff" : i % 2 === 0 ? "#84cc16" : "#4d9c2b";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(wid, -len * 0.45, 0, -len);
      ctx.quadraticCurveTo(-wid, -len * 0.45, 0, 0);
      ctx.fill();
      ctx.restore();
    }
  }
  const tropicalLeafAlbedo = trackTex(lfCanvas, true, 1, 1);
  const tropicalLeafAlpha = trackTex(lfaCanvas, false, 1, 1);
  const tlCanvas = document.createElement("canvas");
  tlCanvas.width = tlCanvas.height = 256;
  const tlCtx = tlCanvas.getContext("2d");
  tlCtx.fillStyle = "#dedad0";
  tlCtx.fillRect(0, 0, 256, 256);
  tlCtx.strokeStyle = "#9e9a90";
  tlCtx.lineWidth = 3;
  for (let g = 0; g <= 256; g += 64) {
    tlCtx.beginPath();
    tlCtx.moveTo(g, 0);
    tlCtx.lineTo(g, 256);
    tlCtx.stroke();
    tlCtx.beginPath();
    tlCtx.moveTo(0, g);
    tlCtx.lineTo(256, g);
    tlCtx.stroke();
  }
  const interiorTileAlbedo = trackTex(tlCanvas, true, 7, 3);
  return {
    yellowWallMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 10259252,
        roughness: 0.9,
        metalness: 0.01
      })
    ),
    creamStuccoMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 10261884,
        roughness: 0.92,
        metalness: 0.01
      })
    ),
    maroonTrimMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 2757656,
        roughness: 0.78,
        metalness: 0.04
      })
    ),
    stoneMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 11972770,
        map: stoneAlbedo,
        bumpMap: stoneBump,
        bumpScale: 0.04,
        roughness: 0.94,
        metalness: 0.02
      })
    ),
    signboardMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 12762280,
        map: signAlbedo,
        roughness: 0.68,
        metalness: 0.03
      })
    ),
    bannerLeftMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 10265776,
        map: bannerLeftAlbedo,
        roughness: 0.62,
        metalness: 0.03
      })
    ),
    bannerRightMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 10265776,
        map: bannerRightAlbedo,
        roughness: 0.62,
        metalness: 0.03
      })
    ),
    canopySlabMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 2895925,
        roughness: 0.9,
        metalness: 0.04
      })
    ),
    porchTileMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 8093572,
        roughness: 0.82,
        metalness: 0.03
      })
    ),
    interiorTileMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 10262670,
        map: interiorTileAlbedo,
        roughness: 0.62,
        metalness: 0.03,
        envMapIntensity: 0.45
      })
    ),
    paverMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 8159098,
        roughness: 0.92,
        metalness: 0.01
      })
    ),
    grassMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 16777215,
        map: grassAlbedo,
        roughness: 0.96,
        metalness: 0
      })
    ),
    darkFrameMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 1446931,
        roughness: 0.56,
        metalness: 0.54
      })
    ),
    glassMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 726033,
        roughness: 0.24,
        metalness: 0.14,
        transparent: true,
        opacity: 0.56,
        side: THREE12.DoubleSide,
        envMapIntensity: 0.6
      })
    ),
    floralGlassMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 11186346,
        map: floralGlassAlbedo,
        roughness: 0.28,
        metalness: 0.12,
        transparent: true,
        opacity: 0.78,
        side: THREE12.DoubleSide
      })
    ),
    urnPorcelainMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 10133662,
        roughness: 0.64,
        metalness: 0.03
      })
    ),
    terracottaMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 6434588,
        roughness: 0.9,
        metalness: 0.02
      })
    ),
    soilMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 1905677,
        roughness: 0.98,
        metalness: 0
      })
    ),
    tropicalLeafMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 7699282,
        map: tropicalLeafAlbedo,
        alphaMap: tropicalLeafAlpha,
        alphaTest: 0.42,
        roughness: 0.85,
        metalness: 0.01,
        side: THREE12.DoubleSide
      })
    ),
    acBodyMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 10264740,
        roughness: 0.62,
        metalness: 0.14
      })
    ),
    acFanMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 10791084,
        map: acFanAlbedo,
        roughness: 0.64,
        metalness: 0.18
      })
    ),
    woodDeskMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 5387294,
        roughness: 0.74,
        metalness: 0.03
      })
    ),
    fluorescentMat: trackMat(
      new THREE12.MeshStandardMaterial({
        color: 13688022,
        emissive: new THREE12.Color(10340277),
        emissiveIntensity: 1.05,
        roughness: 0.28
      })
    ),
    dispose: () => {
      for (const t of textures) t.dispose();
      for (const m of materials) m.dispose();
    }
  };
}

// src/osas/osasBuilder.ts
var _dummy3 = new THREE13.Object3D();
var _color3 = new THREE13.Color();
function createCrossedFrondGeometry() {
  const planes = [];
  const angles = [0, Math.PI / 3, 2 * Math.PI / 3];
  for (let i = 0; i < angles.length; i++) {
    const g = new THREE13.PlaneGeometry(0.85, 0.72, 2, 2);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const px = pos.getX(v);
      const py = pos.getY(v);
      pos.setY(v, py - Math.abs(px) * 0.16);
      pos.setZ(v, Math.sin(px * 3 + i) * 0.07);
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
    totalIdx += p.index.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint16Array(totalIdx);
  let vOffset = 0;
  let iOffset = 0;
  for (const p of planes) {
    const count = p.attributes.position.count;
    positions.set(p.attributes.position.array, vOffset * 3);
    normals.set(p.attributes.normal.array, vOffset * 3);
    uvs.set(p.attributes.uv.array, vOffset * 2);
    const idxArr = p.index.array;
    for (let k = 0; k < idxArr.length; k++) {
      indices[iOffset + k] = idxArr[k] + vOffset;
    }
    vOffset += count;
    iOffset += idxArr.length;
    p.dispose();
  }
  const merged = new THREE13.BufferGeometry();
  merged.setAttribute("position", new THREE13.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE13.BufferAttribute(normals, 3));
  merged.setAttribute("uv", new THREE13.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE13.BufferAttribute(indices, 1));
  return merged;
}
function buildOsasBuilding(maxAnisotropy, isSoftwareGl) {
  const mats = createOsasMaterials(maxAnisotropy);
  const geometries = [];
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const setShadow = (mesh, cast = true, receive = true) => {
    mesh.castShadow = !isSoftwareGl && cast;
    mesh.receiveShadow = !isSoftwareGl && receive;
    return mesh;
  };
  const group = new THREE13.Group();
  group.name = "DEBESMSCAT_OSAS_Scene";
  const exportGroup = new THREE13.Group();
  exportGroup.name = "DEBESMSCAT_OSAS_Building";
  group.add(exportGroup);
  const roofCapGroup = new THREE13.Group();
  roofCapGroup.name = "OSAS_RoofCap";
  exportGroup.add(roofCapGroup);
  const lawn = setShadow(
    new THREE13.Mesh(trackGeo(new THREE13.PlaneGeometry(60, 60)), mats.grassMat),
    false,
    true
  );
  lawn.name = "OSAS_Lawn";
  lawn.rotation.x = -Math.PI * 0.5;
  lawn.position.set(0, 0, 2);
  group.add(lawn);
  const paverGeo = trackGeo(new THREE13.BoxGeometry(0.68, 0.04, 0.56));
  for (const pathX of [-2.52, 2.52]) {
    for (let s = 0; s < 6; s++) {
      const paver = setShadow(new THREE13.Mesh(paverGeo, mats.paverMat), false, true);
      paver.position.set(pathX, 0.02, 2.95 + s * 1.05);
      exportGroup.add(paver);
    }
  }
  const porchSlab = setShadow(
    new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(9.9, 0.14, 1.75)), mats.porchTileMat),
    false,
    true
  );
  porchSlab.position.set(0, 0.07, 1.77);
  exportGroup.add(porchSlab);
  const interiorFloor = setShadow(
    new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(21.6, 0.14, 5.25)), mats.interiorTileMat),
    false,
    true
  );
  interiorFloor.position.set(0, 0.07, -1.7);
  exportGroup.add(interiorFloor);
  const backWall = setShadow(
    new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(21.7, 3.45, 0.2)), mats.yellowWallMat)
  );
  backWall.position.set(0, 1.725, -4.3);
  exportGroup.add(backWall);
  for (const sx of [-10.8, 10.8]) {
    const sideWall = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(0.2, 3.45, 5.25)), mats.yellowWallMat)
    );
    sideWall.position.set(sx, 1.725, -1.7);
    exportGroup.add(sideWall);
  }
  for (const sx of [-4.9, 4.9]) {
    const upperSide = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(0.18, 4.5, 3.3)), mats.creamStuccoMat)
    );
    upperSide.position.set(sx, 2.25, 0.65);
    exportGroup.add(upperSide);
  }
  for (const px of [-7.85, -4.9, 4.9, 7.85]) {
    const partN = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(0.16, 3.3, 2.35)), mats.creamStuccoMat)
    );
    partN.position.set(px, 1.79, -3.08);
    exportGroup.add(partN);
    const partS = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(0.16, 3.3, 1.42)), mats.creamStuccoMat)
    );
    partS.position.set(px, 1.79, 0.21);
    exportGroup.add(partS);
    const lintel = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(0.16, 1.05, 1.42)), mats.creamStuccoMat)
    );
    lintel.position.set(px, 2.92, -1.2);
    exportGroup.add(lintel);
  }
  for (const cx of [-4.22, 4.22]) {
    const bay = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(1.42, 1.98, 0.24)), mats.creamStuccoMat)
    );
    bay.position.set(cx, 3.57, 2.22);
    exportGroup.add(bay);
  }
  const upperStoneBacking = setShadow(
    new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(7.08, 1.96, 0.2)), mats.creamStuccoMat)
  );
  upperStoneBacking.position.set(0, 3.56, 2.2);
  exportGroup.add(upperStoneBacking);
  const stonePanel = setShadow(
    new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(7.04, 1.92, 0.08)), mats.stoneMat)
  );
  stonePanel.position.set(0, 3.56, 2.3);
  exportGroup.add(stonePanel);
  const signboard = setShadow(
    new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(5.96, 0.78, 0.08)), mats.signboardMat)
  );
  signboard.position.set(0, 3.58, 2.36);
  exportGroup.add(signboard);
  const topCoping = setShadow(
    new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(10.05, 0.14, 0.34)), mats.maroonTrimMat)
  );
  topCoping.position.set(0, 4.58, 2.22);
  exportGroup.add(topCoping);
  for (const tx of [-4.9, -3.52, 3.52, 4.9]) {
    const vTrim = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(0.11, 2.02, 0.3)), mats.maroonTrimMat)
    );
    vTrim.position.set(tx, 3.57, 2.23);
    exportGroup.add(vTrim);
  }
  const canopy = setShadow(
    new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(9.96, 0.14, 1.86)), mats.canopySlabMat)
  );
  canopy.position.set(0, 2.54, 1.82);
  exportGroup.add(canopy);
  const canopyFrontTrim = setShadow(
    new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(10, 0.07, 0.06)), mats.maroonTrimMat)
  );
  canopyFrontTrim.position.set(0, 2.58, 2.75);
  exportGroup.add(canopyFrontTrim);
  for (const px of [-4.65, -1.35, 1.35, 4.65]) {
    const col = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(0.14, 2.42, 0.14)), mats.maroonTrimMat)
    );
    col.position.set(px, 1.35, 2.45);
    exportGroup.add(col);
  }
  for (const [wx, ww] of [
    [-4.18, 1.55],
    [-1.35, 0.6],
    [0, 0.54],
    [1.35, 0.6],
    [4.18, 1.55]
  ]) {
    const wallSeg = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(ww, 2.42, 0.16)), mats.yellowWallMat)
    );
    wallSeg.position.set(wx, 1.35, 0.9);
    exportGroup.add(wallSeg);
  }
  const frontHeader = setShadow(
    new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(9.8, 0.34, 0.18)), mats.yellowWallMat)
  );
  frontHeader.position.set(0, 2.41, 0.9);
  exportGroup.add(frontHeader);
  for (const [cx, cw] of [
    [-0.66, 0.8],
    [0.66, 0.8]
  ]) {
    const sill = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(cw + 0.06, 0.62, 0.16)), mats.yellowWallMat)
    );
    sill.position.set(cx, 0.45, 0.9);
    exportGroup.add(sill);
    const frame = new THREE13.Mesh(
      trackGeo(new THREE13.BoxGeometry(cw, 1.5, 0.08)),
      mats.darkFrameMat
    );
    frame.position.set(cx, 1.5, 0.9);
    exportGroup.add(frame);
    const glass = new THREE13.Mesh(
      trackGeo(new THREE13.PlaneGeometry(cw - 0.1, 1.38)),
      mats.glassMat
    );
    glass.position.set(cx, 1.5, 0.91);
    exportGroup.add(glass);
  }
  const addDoubleGlassDoor = (centerX, useFloralDecal) => {
    const dW = 1.72;
    const dH = 2.12;
    const topBar = new THREE13.Mesh(
      trackGeo(new THREE13.BoxGeometry(dW + 0.08, 0.07, 0.12)),
      mats.darkFrameMat
    );
    topBar.position.set(centerX, 0.14 + dH, 0.9);
    exportGroup.add(topBar);
    for (const side of [-1, 1]) {
      const jamb = new THREE13.Mesh(
        trackGeo(new THREE13.BoxGeometry(0.06, dH, 0.12)),
        mats.darkFrameMat
      );
      jamb.position.set(centerX + side * (dW * 0.5), 0.14 + dH * 0.5, 0.9);
      exportGroup.add(jamb);
      const leafPivot = new THREE13.Group();
      leafPivot.position.set(centerX + side * (dW * 0.5 - 0.04), 0.14, 0.9);
      leafPivot.rotation.y = side * 1.18;
      exportGroup.add(leafPivot);
      const leafW = dW * 0.48;
      const pane = new THREE13.Mesh(
        trackGeo(new THREE13.PlaneGeometry(leafW - 0.08, dH - 0.12)),
        useFloralDecal ? mats.floralGlassMat : mats.glassMat
      );
      pane.position.set(-side * (leafW * 0.5), dH * 0.5, 0);
      leafPivot.add(pane);
      const topRail = new THREE13.Mesh(
        trackGeo(new THREE13.BoxGeometry(leafW, 0.06, 0.04)),
        mats.darkFrameMat
      );
      topRail.position.set(-side * (leafW * 0.5), dH - 0.05, 0);
      leafPivot.add(topRail);
      const botRail = new THREE13.Mesh(
        trackGeo(new THREE13.BoxGeometry(leafW, 0.08, 0.04)),
        mats.darkFrameMat
      );
      botRail.position.set(-side * (leafW * 0.5), 0.04, 0);
      leafPivot.add(botRail);
      const outerStile = new THREE13.Mesh(
        trackGeo(new THREE13.BoxGeometry(0.05, dH, 0.04)),
        mats.darkFrameMat
      );
      outerStile.position.set(-side * 0.025, dH * 0.5, 0);
      leafPivot.add(outerStile);
      const innerStile = new THREE13.Mesh(
        trackGeo(new THREE13.BoxGeometry(0.05, dH, 0.04)),
        mats.darkFrameMat
      );
      innerStile.position.set(-side * (leafW - 0.025), dH * 0.5, 0);
      leafPivot.add(innerStile);
      const handle = new THREE13.Mesh(
        trackGeo(new THREE13.CylinderGeometry(0.012, 0.012, 0.36, 8)),
        mats.acBodyMat
      );
      handle.position.set(-side * (leafW - 0.11), 1.02, 0.045);
      leafPivot.add(handle);
    }
  };
  addDoubleGlassDoor(-2.52, true);
  addDoubleGlassDoor(2.52, false);
  const archShape = new THREE13.Shape();
  const segs = 24;
  const rxOuter = 4.15;
  const ryOuter = 2.95;
  const rxInner = 3.75;
  const ryInner = 2.58;
  for (let i = 0; i <= segs; i++) {
    const a = i / segs * (Math.PI * 0.5);
    const x = Math.cos(a) * rxOuter;
    const y = Math.sin(a) * ryOuter;
    if (i === 0) archShape.moveTo(x, y);
    else archShape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = i / segs * (Math.PI * 0.5);
    archShape.lineTo(Math.cos(a) * rxInner, Math.sin(a) * ryInner);
  }
  archShape.closePath();
  const archGeo = trackGeo(
    new THREE13.ExtrudeGeometry(archShape, {
      depth: 0.38,
      bevelEnabled: false,
      curveSegments: 24
    })
  );
  for (const side of [-1, 1]) {
    const archMesh = setShadow(new THREE13.Mesh(archGeo, mats.maroonTrimMat));
    archMesh.position.set(side * 4.95, 0, 2.25);
    if (side === -1) {
      archMesh.scale.x = -1;
    }
    exportGroup.add(archMesh);
    const pier = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(0.74, 3.05, 0.42)), mats.creamStuccoMat)
    );
    pier.position.set(side * 5.32, 1.525, 2.44);
    exportGroup.add(pier);
    const pierCap = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(0.86, 0.24, 0.48)), mats.maroonTrimMat)
    );
    pierCap.position.set(side * 5.32, 2.98, 2.44);
    exportGroup.add(pierCap);
    const pierInnerPost = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(0.14, 3.05, 0.46)), mats.maroonTrimMat)
    );
    pierInnerPost.position.set(side * 4.96, 1.525, 2.44);
    exportGroup.add(pierInnerPost);
    const footing = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(0.6, 0.14, 0.52)), mats.porchTileMat)
    );
    footing.position.set(side * 8.9, 0.07, 2.44);
    exportGroup.add(footing);
  }
  for (const side of [-1, 1]) {
    const wingCenterX = side * 7.85;
    const lowerWall = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(5.9, 0.85, 0.2)), mats.yellowWallMat)
    );
    lowerWall.position.set(wingCenterX, 0.425, 0.9);
    exportGroup.add(lowerWall);
    const upperWall = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(5.9, 0.92, 0.2)), mats.yellowWallMat)
    );
    upperWall.position.set(wingCenterX, 2.98, 0.9);
    exportGroup.add(upperWall);
    for (const wx of [side * 5.45, side * 10.35]) {
      const sidePier = setShadow(
        new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(1.1, 1.72, 0.2)), mats.yellowWallMat)
      );
      sidePier.position.set(wx, 1.7, 0.9);
      exportGroup.add(sidePier);
    }
    const winW = 3.85;
    const winH = 1.66;
    const winGlass = new THREE13.Mesh(
      trackGeo(new THREE13.PlaneGeometry(winW, winH)),
      mats.glassMat
    );
    winGlass.position.set(wingCenterX, 1.7, 0.92);
    exportGroup.add(winGlass);
    for (const fy of [-winH * 0.5, 0.05, winH * 0.5]) {
      const bar = new THREE13.Mesh(
        trackGeo(new THREE13.BoxGeometry(winW + 0.06, 0.06, 0.08)),
        mats.darkFrameMat
      );
      bar.position.set(wingCenterX, 1.7 + fy, 0.93);
      exportGroup.add(bar);
    }
    for (let m = 0; m <= 5; m++) {
      const mx = wingCenterX - winW * 0.5 + winW * m / 5;
      const mullion = new THREE13.Mesh(
        trackGeo(new THREE13.BoxGeometry(0.05, winH, 0.08)),
        mats.darkFrameMat
      );
      mullion.position.set(mx, 1.7, 0.93);
      exportGroup.add(mullion);
    }
    const rail = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.CylinderGeometry(0.032, 0.032, 3.6, 8)), mats.maroonTrimMat)
    );
    rail.rotation.z = Math.PI * 0.5;
    rail.position.set(side * 7.2, 0.85, 1.85);
    exportGroup.add(rail);
    for (const rpx of [side * 5.65, side * 7.2, side * 8.75]) {
      const rPost = new THREE13.Mesh(
        trackGeo(new THREE13.CylinderGeometry(0.032, 0.032, 0.88, 8)),
        mats.maroonTrimMat
      );
      rPost.position.set(rpx, 0.44, 1.85);
      exportGroup.add(rPost);
    }
    const bannerFrame = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(5.76, 1.06, 0.08)), mats.maroonTrimMat)
    );
    bannerFrame.position.set(wingCenterX, 3.38, 0.96);
    exportGroup.add(bannerFrame);
    const bannerFace = new THREE13.Mesh(
      trackGeo(new THREE13.PlaneGeometry(5.64, 0.96)),
      side < 0 ? mats.bannerLeftMat : mats.bannerRightMat
    );
    bannerFace.position.set(wingCenterX, 3.38, 1.01);
    exportGroup.add(bannerFace);
  }
  const addAcUnit = (x, y, z, rotY = 0) => {
    const ac = new THREE13.Group();
    ac.position.set(x, y, z);
    ac.rotation.y = rotY;
    exportGroup.add(ac);
    const box = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(0.76, 0.52, 0.28)), mats.acBodyMat)
    );
    ac.add(box);
    const grille = new THREE13.Mesh(
      trackGeo(new THREE13.PlaneGeometry(0.72, 0.48)),
      mats.acFanMat
    );
    grille.position.set(0, 0, 0.142);
    ac.add(grille);
    const bracket = new THREE13.Mesh(
      trackGeo(new THREE13.BoxGeometry(0.64, 0.04, 0.34)),
      mats.darkFrameMat
    );
    bracket.position.set(0, -0.28, -0.02);
    ac.add(bracket);
  };
  addAcUnit(-3.12, 2.88, 2.46, 0);
  addAcUnit(5.74, 1.02, 1.14, 0);
  addAcUnit(5.74, 1.62, 1.14, 0);
  addAcUnit(-5.68, 1.02, 1.14, 0);
  const urnPts = [
    new THREE13.Vector2(0, 0),
    new THREE13.Vector2(0.18, 0),
    new THREE13.Vector2(0.18, 0.06),
    new THREE13.Vector2(0.12, 0.12),
    new THREE13.Vector2(0.065, 0.28),
    new THREE13.Vector2(0.085, 0.44),
    new THREE13.Vector2(0.24, 0.62),
    new THREE13.Vector2(0.26, 0.72),
    new THREE13.Vector2(0.21, 0.72),
    new THREE13.Vector2(0.19, 0.6),
    new THREE13.Vector2(0, 0.56)
  ];
  const urnGeo = trackGeo(new THREE13.LatheGeometry(urnPts, 16));
  const potGeo = trackGeo(new THREE13.CylinderGeometry(0.18, 0.13, 0.3, 12));
  const frondGeo = trackGeo(createCrossedFrondGeometry());
  const leafSpots = [];
  const addUrnPlant = (x, baseY, z, scale = 1) => {
    const urn = setShadow(new THREE13.Mesh(urnGeo, mats.urnPorcelainMat));
    urn.position.set(x, baseY, z);
    urn.scale.setScalar(scale);
    exportGroup.add(urn);
    const pot = setShadow(new THREE13.Mesh(potGeo, mats.terracottaMat));
    pot.position.set(x, baseY + 0.72 * scale, z);
    pot.scale.setScalar(scale * 0.9);
    exportGroup.add(pot);
    leafSpots.push({ x, y: baseY + 1.02 * scale, z, scale: 0.92 * scale, tint: 10741301 });
    leafSpots.push({ x, y: baseY + 1.15 * scale, z, scale: 0.76 * scale, tint: 6660877 });
  };
  addUrnPlant(-1.4, 0.14, 2.2, 0.95);
  addUrnPlant(1.4, 0.14, 2.2, 0.95);
  for (const [px, ps] of [
    [-0.55, 0.75],
    [0, 1.1]
  ]) {
    const pMesh = setShadow(new THREE13.Mesh(potGeo, mats.terracottaMat));
    pMesh.position.set(px, 0.28, 1.92);
    pMesh.scale.setScalar(0.82);
    exportGroup.add(pMesh);
    leafSpots.push({ x: px, y: 0.62, z: 1.92, scale: ps, tint: 5078031 });
  }
  addUrnPlant(-4.85, 0, 2.85, 1);
  addUrnPlant(4.85, 0, 2.85, 1);
  addUrnPlant(-8.2, 0, 2.75, 0.95);
  addUrnPlant(8.2, 0, 2.75, 0.95);
  const plantRng = createSeededRng(3088);
  const foliageTints = [3884064, 2502935, 3489307, 4540709, 4927253, 1778706];
  for (const side of [-1, 1]) {
    for (let p = 0; p < 22; p++) {
      const px = side * (5.1 + plantRng() * 4.5);
      const pz = 1.2 + plantRng() * 1.95;
      const potSc = 0.7 + plantRng() * 0.5;
      const pot = setShadow(new THREE13.Mesh(potGeo, mats.terracottaMat));
      pot.position.set(px, 0.14 * potSc, pz);
      pot.scale.setScalar(potSc);
      exportGroup.add(pot);
      const shrubH = 0.65 + plantRng() * 0.65;
      leafSpots.push({
        x: px,
        y: 0.25 + shrubH * 0.5,
        z: pz,
        scale: shrubH,
        tint: foliageTints[p % foliageTints.length]
      });
      if (p % 2 === 0) {
        leafSpots.push({
          x: px + (plantRng() - 0.5) * 0.22,
          y: 0.45 + shrubH * 0.65,
          z: pz + (plantRng() - 0.5) * 0.22,
          scale: shrubH * 0.85,
          tint: foliageTints[(p + 2) % foliageTints.length]
        });
      }
    }
  }
  const foliageIM = new THREE13.InstancedMesh(frondGeo, mats.tropicalLeafMat, leafSpots.length);
  foliageIM.castShadow = !isSoftwareGl;
  foliageIM.receiveShadow = !isSoftwareGl;
  for (let i = 0; i < leafSpots.length; i++) {
    const lf = leafSpots[i];
    _dummy3.position.set(lf.x, lf.y, lf.z);
    _dummy3.rotation.set(
      (plantRng() - 0.5) * 0.3,
      plantRng() * Math.PI * 2,
      (plantRng() - 0.5) * 0.3
    );
    _dummy3.scale.set(lf.scale * 1.1, lf.scale, lf.scale * 1.1);
    _dummy3.updateMatrix();
    foliageIM.setMatrixAt(i, _dummy3.matrix);
    _color3.setHex(lf.tint);
    foliageIM.setColorAt(i, _color3);
  }
  foliageIM.computeBoundingSphere();
  exportGroup.add(foliageIM);
  const counterBase = setShadow(
    new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(4.8, 0.98, 0.65)), mats.woodDeskMat)
  );
  counterBase.position.set(0, 0.14 + 0.49, -1.8);
  exportGroup.add(counterBase);
  const counterTop = setShadow(
    new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(4.94, 0.06, 0.78)), mats.creamStuccoMat)
  );
  counterTop.position.set(0, 0.14 + 1, -1.8);
  exportGroup.add(counterTop);
  for (const mx of [-1.5, 0, 1.5]) {
    const monitor = new THREE13.Mesh(
      trackGeo(new THREE13.BoxGeometry(0.46, 0.32, 0.04)),
      mats.darkFrameMat
    );
    monitor.position.set(mx, 0.14 + 1.24, -1.84);
    exportGroup.add(monitor);
    const stand = new THREE13.Mesh(
      trackGeo(new THREE13.BoxGeometry(0.08, 0.14, 0.08)),
      mats.darkFrameMat
    );
    stand.position.set(mx, 0.14 + 1.08, -1.84);
    exportGroup.add(stand);
  }
  for (const bx of [-4.32, 4.32]) {
    const bench = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(0.5, 0.44, 1.35)), mats.woodDeskMat)
    );
    bench.position.set(bx, 0.14 + 0.22, -2.8);
    exportGroup.add(bench);
  }
  for (const dx of [-9.3, -6.4, 6.4, 9.3]) {
    const desk = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(1.4, 0.76, 0.8)), mats.woodDeskMat)
    );
    desk.position.set(dx, 0.14 + 0.38, -2.9);
    exportGroup.add(desk);
    const monitor = new THREE13.Mesh(
      trackGeo(new THREE13.BoxGeometry(0.42, 0.28, 0.04)),
      mats.darkFrameMat
    );
    monitor.position.set(dx, 0.14 + 0.94, -2.92);
    exportGroup.add(monitor);
  }
  for (const side of [-1, 1]) {
    const fileCab = setShadow(
      new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(0.55, 1.45, 0.55)), mats.porchTileMat)
    );
    fileCab.position.set(side * 10.2, 0.14 + 0.725, -3.85);
    exportGroup.add(fileCab);
  }
  const wingRoof = setShadow(
    new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(21.8, 0.16, 5.4)), mats.canopySlabMat)
  );
  wingRoof.position.set(0, 3.45, -1.7);
  roofCapGroup.add(wingRoof);
  const centerRoof = setShadow(
    new THREE13.Mesh(trackGeo(new THREE13.BoxGeometry(9.9, 0.18, 6.65)), mats.canopySlabMat)
  );
  centerRoof.position.set(0, 4.5, -1);
  roofCapGroup.add(centerRoof);
  for (const [lx, lz] of [
    [-2, -0.5],
    [2, -0.5],
    [0, -2.9],
    [-9.3, -1.7],
    [-6.4, -1.7],
    [6.4, -1.7],
    [9.3, -1.7]
  ]) {
    const bar = new THREE13.Mesh(
      trackGeo(new THREE13.BoxGeometry(1.1, 0.06, 0.16)),
      mats.fluorescentMat
    );
    bar.position.set(lx, 3.3, lz);
    roofCapGroup.add(bar);
  }
  const indoorLights = [];
  for (const [lx, lz] of [
    [-7.8, -1.7],
    [0, -1.4],
    [7.8, -1.7]
  ]) {
    const pt = new THREE13.PointLight(12314313, 0.9, 10.5, 1.85);
    pt.position.set(lx, 3.05, lz);
    group.add(pt);
    indoorLights.push(pt);
  }
  const osasVineGeo = trackGeo(new THREE13.BoxGeometry(0.065, 1.4, 0.065));
  for (const [vx, vz] of [
    [-5.32, 2.66],
    [5.32, 2.66],
    [-10.6, 1],
    [10.6, 1]
  ]) {
    for (let s = 0; s < 2; s++) {
      const v = new THREE13.Mesh(osasVineGeo, mats.soilMat);
      v.position.set(vx + (s ? 0.12 : -0.12), 0.75 + s * 1.15, vz);
      v.rotation.z = s ? -0.15 : 0.15;
      exportGroup.add(v);
    }
  }
  const osasPlankGeo = trackGeo(new THREE13.BoxGeometry(2.8, 0.13, 0.045));
  for (const [bx, by, rot] of [
    [-7.85, 1.55, 0.16],
    [-7.85, 1.88, -0.14],
    [7.85, 1.55, -0.15],
    [7.85, 1.88, 0.17]
  ]) {
    const p = setShadow(new THREE13.Mesh(osasPlankGeo, mats.woodDeskMat), true, false);
    p.position.set(bx, by, 0.96);
    p.rotation.z = rot;
    exportGroup.add(p);
  }
  const skipOsas = /* @__PURE__ */ new Set([roofCapGroup, lawn]);
  mergeStaticMeshesByMaterial(roofCapGroup, skipOsas, trackGeo, {
    includeTransparentDepthWriteFalse: true
  });
  mergeStaticMeshesByMaterial(exportGroup, skipOsas, trackGeo, {
    includeTransparentDepthWriteFalse: true
  });
  let triangleCount = 0;
  exportGroup.traverse((obj) => {
    if (obj.isMesh) {
      const geo = obj.geometry;
      if (geo.index) triangleCount += Math.floor(geo.index.count / 3);
      else if (geo.attributes.position) triangleCount += Math.floor(geo.attributes.position.count / 3);
    }
  });
  return {
    group,
    exportGroup,
    triangleCount,
    setCutaway: (cutaway) => {
      roofCapGroup.visible = !cutaway;
    },
    setStandaloneGroundVisible: (visible) => {
      lawn.visible = visible;
    },
    setIndoorLightsVisible: (visible) => {
      for (let i = 0; i < indoorLights.length; i++) {
        indoorLights[i].visible = visible;
      }
    },
    update: (elapsed, flicker, isNight = true, isActiveNear = true) => {
      for (let i = 0; i < indoorLights.length; i++) {
        const s = evaluateFlickerChannel(elapsed, i + 1, flicker, isNight);
        indoorLights[i].intensity = !isActiveNear ? 0 : !isNight ? 0.85 : s.isOn ? 1 * s.factor : 0;
      }
      const barSample = evaluateFlickerChannel(elapsed, 2, flicker, isNight);
      mats.fluorescentMat.emissiveIntensity = !isNight ? 0.6 : barSample.isOn ? 1.5 * barSample.factor : 0.03;
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      mats.dispose();
    }
  };
}

// src/plaza/plazaBuilder.ts
import * as THREE15 from "three";

// src/plaza/plazaMaterials.ts
import * as THREE14 from "three";
function makeCanvas3(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  return [canvas, ctx];
}
function createFacadeTex(baseHex, lightHex, darkHex, aniso, rx = 3, ry = 2) {
  const [canvas, ctx] = makeCanvas3(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  let s = 9183;
  const rnd = () => {
    s = s * 1664525 + 1013904223 >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 3800; i++) {
    ctx.fillStyle = rnd() > 0.5 ? lightHex : darkHex;
    ctx.globalAlpha = 0.06 + rnd() * 0.08;
    ctx.fillRect(rnd() * 512, rnd() * 512, 3 + rnd() * 7, 2 + rnd() * 5);
  }
  for (let i = 0; i < 24; i++) {
    const x = rnd() * 512;
    const len = 130 + rnd() * 260;
    const grad = ctx.createLinearGradient(x, 0, x, len);
    grad.addColorStop(0, "rgba(18, 22, 14, 0.34)");
    grad.addColorStop(1, "rgba(18, 22, 14, 0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 5 + rnd() * 14, len);
  }
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = darkHex;
  ctx.lineWidth = 2;
  for (let y = 128; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE14.CanvasTexture(canvas);
  tex.wrapS = THREE14.RepeatWrapping;
  tex.wrapT = THREE14.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE14.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createPlazaPaverTex(aniso) {
  const [canvas, ctx] = makeCanvas3(512, 512);
  ctx.fillStyle = "#4f2c22";
  ctx.fillRect(0, 0, 512, 512);
  const tones = ["#613629", "#572f23", "#6b3e2f", "#4b271d", "#6f4232"];
  let s = 2719;
  const rnd = () => {
    s = s * 1664525 + 1013904223 >>> 0;
    return s / 4294967296;
  };
  const cols = 8;
  const rows = 16;
  const cw = 512 / cols;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
      ctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }
  const tex = new THREE14.CanvasTexture(canvas);
  tex.wrapS = THREE14.RepeatWrapping;
  tex.wrapT = THREE14.RepeatWrapping;
  tex.repeat.set(2, 6);
  tex.colorSpace = THREE14.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createQuadPaverTex(aniso) {
  const [canvas, ctx] = makeCanvas3(512, 512);
  ctx.fillStyle = "#5e5b52";
  ctx.fillRect(0, 0, 512, 512);
  let s = 3341;
  const rnd = () => {
    s = s * 1664525 + 1013904223 >>> 0;
    return s / 4294967296;
  };
  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const shade = 92 + Math.floor((rnd() - 0.5) * 24);
      ctx.fillStyle = `rgb(${shade + 4}, ${shade + 2}, ${shade - 4})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }
  const tex = new THREE14.CanvasTexture(canvas);
  tex.wrapS = THREE14.RepeatWrapping;
  tex.wrapT = THREE14.RepeatWrapping;
  tex.repeat.set(6, 3);
  tex.colorSpace = THREE14.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createTerracottaRoofTex(aniso) {
  const [canvas, ctx] = makeCanvas3(512, 512);
  ctx.fillStyle = "#6c3228";
  ctx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 16) {
    ctx.fillStyle = x % 32 === 0 ? "rgba(190, 140, 120, 0.1)" : "rgba(30, 10, 8, 0.28)";
    ctx.fillRect(x, 0, 7, 512);
  }
  ctx.strokeStyle = "rgba(28, 12, 8, 0.3)";
  ctx.lineWidth = 2;
  for (let y = 64; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  const tex = new THREE14.CanvasTexture(canvas);
  tex.wrapS = THREE14.RepeatWrapping;
  tex.wrapT = THREE14.RepeatWrapping;
  tex.repeat.set(14, 3);
  tex.colorSpace = THREE14.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createFlagTex(kind, aniso) {
  const [canvas, ctx] = makeCanvas3(256, 160);
  if (kind === 0) {
    ctx.fillStyle = "#0038a8";
    ctx.fillRect(0, 0, 256, 80);
    ctx.fillStyle = "#ce1126";
    ctx.fillRect(0, 80, 256, 80);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(108, 80);
    ctx.lineTo(0, 160);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fcd116";
    ctx.beginPath();
    ctx.arc(38, 80, 14, 0, Math.PI * 2);
    ctx.fill();
    for (const [sx, sy] of [
      [14, 24],
      [14, 136],
      [84, 80]
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 1) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = "#14532d";
    ctx.fillRect(0, 0, 256, 26);
    ctx.fillRect(0, 134, 256, 26);
    ctx.fillStyle = "#15803d";
    ctx.beginPath();
    ctx.arc(128, 80, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(128, 80, 16, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const palettes = [
      ["#dc2626", "#ffffff", "#1d4ed8"],
      ["#facc15", "#dc2626", "#16a34a"],
      ["#1d4ed8", "#ffffff", "#dc2626"],
      ["#ffffff", "#b91c1c", "#ffffff"],
      ["#0284c7", "#facc15", "#0284c7"]
    ];
    const [c1, c2, c3] = palettes[(kind - 2) % palettes.length];
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, 256, 54);
    ctx.fillStyle = c2;
    ctx.fillRect(0, 54, 256, 52);
    ctx.fillStyle = c3;
    ctx.fillRect(0, 106, 256, 54);
  }
  const tex = new THREE14.CanvasTexture(canvas);
  tex.colorSpace = THREE14.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createGrassTex2(aniso) {
  const [canvas, ctx] = makeCanvas3(512, 512);
  ctx.fillStyle = "#252f19";
  ctx.fillRect(0, 0, 512, 512);
  let s = 6611;
  const rnd = () => {
    s = s * 1664525 + 1013904223 >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 7e3; i++) {
    const pick = rnd();
    ctx.fillStyle = pick > 0.6 ? "#2e381e" : pick > 0.3 ? "#1c2413" : "#3a351e";
    ctx.globalAlpha = 0.28 + rnd() * 0.3;
    ctx.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 3, 4 + rnd() * 8);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE14.CanvasTexture(canvas);
  tex.wrapS = THREE14.RepeatWrapping;
  tex.wrapT = THREE14.RepeatWrapping;
  tex.repeat.set(12, 10);
  tex.colorSpace = THREE14.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createFloorTileTex(aniso) {
  const [canvas, ctx] = makeCanvas3(512, 512);
  ctx.fillStyle = "#9b9588";
  ctx.fillRect(0, 0, 512, 512);
  const step = 128;
  ctx.strokeStyle = "#6c665b";
  ctx.lineWidth = 3;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      ctx.fillStyle = (x / step + y / step) % 2 === 0 ? "#a19b8e" : "#8f897d";
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeRect(x, y, step, step);
    }
  }
  const tex = new THREE14.CanvasTexture(canvas);
  tex.wrapS = THREE14.RepeatWrapping;
  tex.wrapT = THREE14.RepeatWrapping;
  tex.repeat.set(10, 4);
  tex.colorSpace = THREE14.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createGeometricSealTex(aniso) {
  const [canvas, ctx] = makeCanvas3(512, 512);
  ctx.clearRect(0, 0, 512, 512);
  ctx.fillStyle = "#f6f5f0";
  ctx.beginPath();
  ctx.arc(256, 256, 232, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#14532d";
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.arc(256, 256, 212, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#d97706";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(256, 256, 178, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#15803d";
  ctx.beginPath();
  ctx.arc(256, 280, 92, Math.PI * 0.12, Math.PI * 0.88);
  ctx.lineTo(256, 240);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#b45309";
  ctx.fillRect(246, 200, 20, 128);
  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.moveTo(256, 118);
  ctx.quadraticCurveTo(298, 168, 256, 208);
  ctx.quadraticCurveTo(214, 168, 256, 118);
  ctx.fill();
  ctx.fillStyle = "#166534";
  for (const dir of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      ctx.save();
      ctx.translate(256 + dir * (48 + k * 18), 270 - k * 24);
      ctx.rotate(dir * (0.55 - k * 0.08));
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  const tex = new THREE14.CanvasTexture(canvas);
  tex.colorSpace = THREE14.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createDebesmscatSignTex(aniso) {
  const [canvas, ctx] = makeCanvas3(512, 128);
  ctx.clearRect(0, 0, 512, 128);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '800 66px "Inter", "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = "rgba(20, 83, 45, 0.22)";
  ctx.fillText("DEBESMSCAT", 258, 67);
  ctx.fillStyle = "#1b221c";
  ctx.fillText("DEBESMSCAT", 256, 64);
  const tex = new THREE14.CanvasTexture(canvas);
  tex.colorSpace = THREE14.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createLandbankSignTex(aniso) {
  const [canvas, ctx] = makeCanvas3(512, 160);
  const grad = ctx.createLinearGradient(0, 0, 512, 160);
  grad.addColorStop(0, "#007a33");
  grad.addColorStop(1, "#005623");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = "#facc15";
  ctx.fillRect(0, 134, 512, 26);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(28, 30, 14, 72);
  ctx.fillStyle = "#facc15";
  ctx.fillRect(46, 52, 10, 50);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 66px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText("LANDBANK", 74, 62);
  ctx.fillStyle = "#fef08a";
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  ctx.fillText("24-HOUR ATM", 76, 108);
  const tex = new THREE14.CanvasTexture(canvas);
  tex.colorSpace = THREE14.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createAtmScreenTex(aniso) {
  const [canvas, ctx] = makeCanvas3(256, 256);
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, "#044e2b");
  bg.addColorStop(1, "#0c2340");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = "#007a33";
  ctx.fillRect(0, 0, 256, 48);
  ctx.fillStyle = "#facc15";
  ctx.fillRect(0, 48, 256, 5);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 24px system-ui, sans-serif";
  ctx.fillText("LANDBANK", 24, 32);
  ctx.fillStyle = "#15803d";
  for (const [bx, by] of [
    [16, 76],
    [136, 76],
    [16, 136],
    [136, 136],
    [16, 196],
    [136, 196]
  ]) {
    ctx.fillRect(bx, by, 104, 38);
  }
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.fillText("WITHDRAW", 28, 99);
  ctx.fillText("BALANCE", 152, 99);
  ctx.fillText("TRANSFER", 28, 159);
  ctx.fillText("DEPOSIT", 156, 159);
  ctx.fillText("BILLS PAY", 28, 219);
  ctx.fillText("RECEIPT", 156, 219);
  const tex = new THREE14.CanvasTexture(canvas);
  tex.colorSpace = THREE14.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}
function createPlazaMaterials(maxAnisotropy, isSoftwareGl) {
  const textures = [];
  const materials = [];
  const trackTex = (t) => {
    textures.push(t);
    return t;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };
  const creamTex = trackTex(createFacadeTex("#9e9785", "#b0a996", "#6d6656", maxAnisotropy, 4, 2));
  const tanTex = trackTex(createFacadeTex("#7c6750", "#917a61", "#544332", maxAnisotropy, 1, 3));
  const paverTex = trackTex(createPlazaPaverTex(maxAnisotropy));
  const quadPaverTex = trackTex(createQuadPaverTex(maxAnisotropy));
  const terracottaRoofTex = trackTex(createTerracottaRoofTex(maxAnisotropy));
  const grassTex = trackTex(createGrassTex2(maxAnisotropy));
  const tileTex = trackTex(createFloorTileTex(maxAnisotropy));
  const sealTex = trackTex(createGeometricSealTex(maxAnisotropy));
  const debesmscatSignTex = trackTex(createDebesmscatSignTex(maxAnisotropy));
  const landbankSignTex = trackTex(createLandbankSignTex(maxAnisotropy));
  const atmScreenTex = trackTex(createAtmScreenTex(maxAnisotropy));
  let isDisposed = false;
  const creamFacadeMat = trackMat(
    new THREE14.MeshStandardMaterial({
      map: creamTex,
      roughness: 0.94,
      metalness: 0.01
    })
  );
  const tanPierMat = trackMat(
    new THREE14.MeshStandardMaterial({
      map: tanTex,
      roughness: 0.92,
      metalness: 0.02
    })
  );
  const limeAccentMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 3892765,
      roughness: 0.78,
      metalness: 0.04
    })
  );
  const darkMetalMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 1711135,
      roughness: 0.56,
      metalness: 0.5
    })
  );
  const monumentBronzeMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 2696996,
      roughness: 0.42,
      metalness: 0.76
    })
  );
  const plinthConcreteMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 8881017,
      roughness: 0.92,
      metalness: 0.02
    })
  );
  const plazaPaverMat = trackMat(
    new THREE14.MeshStandardMaterial({
      map: paverTex,
      roughness: 0.94,
      metalness: 0.01
    })
  );
  const quadPaverMat = trackMat(
    new THREE14.MeshStandardMaterial({
      map: quadPaverTex,
      roughness: 0.95,
      metalness: 0.01
    })
  );
  const terracottaRoofMat = trackMat(
    new THREE14.MeshStandardMaterial({
      map: terracottaRoofTex,
      roughness: 0.82,
      metalness: 0.12
    })
  );
  const flagPoleMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 9344670,
      roughness: 0.46,
      metalness: 0.7
    })
  );
  const flagGoldMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 10184200,
      roughness: 0.42,
      metalness: 0.76
    })
  );
  const flagMats = [];
  for (let fk = 0; fk < 7; fk++) {
    const fTex = trackTex(createFlagTex(fk, maxAnisotropy));
    flagMats.push(
      trackMat(
        new THREE14.MeshStandardMaterial({
          map: fTex,
          color: 12368560,
          roughness: 0.85,
          metalness: 0.01,
          side: THREE14.DoubleSide
        })
      )
    );
  }
  const grassMat = trackMat(
    new THREE14.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.96,
      metalness: 0
    })
  );
  const floorTileMat = trackMat(
    new THREE14.MeshStandardMaterial({
      map: tileTex,
      roughness: 0.62,
      metalness: 0.04
    })
  );
  const interiorWallMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 10393477,
      roughness: 0.92,
      metalness: 0.01
    })
  );
  const glassMat = trackMat(
    new THREE14.MeshPhysicalMaterial({
      color: 791319,
      roughness: 0.22,
      metalness: 0.14,
      transparent: true,
      opacity: isSoftwareGl ? 0.46 : 0.56,
      side: THREE14.DoubleSide,
      depthWrite: false
    })
  );
  const emblemMedallionMat = trackMat(
    new THREE14.MeshStandardMaterial({
      map: sealTex,
      color: 13289148,
      roughness: 0.54,
      metalness: 0.05
    })
  );
  const textureLoader = new THREE14.TextureLoader();
  textureLoader.load(
    "/assets/aistudio/FB_IMG_1797241203922_86e52538.jpg",
    (loadedTex) => {
      if (isDisposed) {
        loadedTex.dispose();
        return;
      }
      loadedTex.colorSpace = THREE14.SRGBColorSpace;
      loadedTex.anisotropy = maxAnisotropy;
      loadedTex.repeat.set(0.985, 0.985);
      loadedTex.offset.set(75e-4, 75e-4);
      loadedTex.needsUpdate = true;
      textures.push(loadedTex);
      emblemMedallionMat.map = loadedTex;
      emblemMedallionMat.needsUpdate = true;
    }
  );
  const debesmscatSignMat = trackMat(
    new THREE14.MeshStandardMaterial({
      map: debesmscatSignTex,
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.45,
      metalness: 0.08
    })
  );
  const deskWoodMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 9067830,
      roughness: 0.58,
      metalness: 0.06
    })
  );
  const stairTreadMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 12761514,
      roughness: 0.72,
      metalness: 0.05
    })
  );
  const leatherChairMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 2498588,
      roughness: 0.44,
      metalness: 0.08
    })
  );
  const staffFabricMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 2837048,
      roughness: 0.86,
      metalness: 0.02
    })
  );
  const monitorScreenMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 1450542,
      emissive: 1124150,
      emissiveIntensity: 0.45,
      roughness: 0.14,
      metalness: 0.25
    })
  );
  const execRugMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 2179120,
      roughness: 0.94,
      metalness: 0
    })
  );
  const landbankGreenMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 31283,
      roughness: 0.46,
      metalness: 0.08
    })
  );
  const landbankGoldMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 16436245,
      roughness: 0.32,
      metalness: 0.35
    })
  );
  const atmBodyMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 15132907,
      roughness: 0.38,
      metalness: 0.18
    })
  );
  const landbankSignMat = trackMat(
    new THREE14.MeshStandardMaterial({
      map: landbankSignTex,
      emissiveMap: landbankSignTex,
      emissive: 16777215,
      emissiveIntensity: 0.32,
      roughness: 0.36,
      metalness: 0.05
    })
  );
  const atmScreenMat = trackMat(
    new THREE14.MeshStandardMaterial({
      map: atmScreenTex,
      emissiveMap: atmScreenTex,
      emissive: 16777215,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.1
    })
  );
  const shrubMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 2502937,
      roughness: 0.98,
      metalness: 0,
      envMapIntensity: 0.1,
      flatShading: true
    })
  );
  const treeCanopyMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 1975829,
      roughness: 0.98,
      metalness: 0,
      envMapIntensity: 0.08,
      flatShading: true
    })
  );
  const treeTrunkMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 2826265,
      roughness: 0.96,
      metalness: 0
    })
  );
  const lightBarMat = trackMat(
    new THREE14.MeshStandardMaterial({
      color: 13686994,
      emissive: 12046770,
      emissiveIntensity: 0.72,
      roughness: 0.35
    })
  );
  return {
    creamFacadeMat,
    tanPierMat,
    limeAccentMat,
    darkMetalMat,
    monumentBronzeMat,
    plinthConcreteMat,
    plazaPaverMat,
    quadPaverMat,
    terracottaRoofMat,
    flagPoleMat,
    flagGoldMat,
    flagMats,
    grassMat,
    floorTileMat,
    interiorWallMat,
    glassMat,
    emblemMedallionMat,
    debesmscatSignMat,
    deskWoodMat,
    stairTreadMat,
    leatherChairMat,
    staffFabricMat,
    monitorScreenMat,
    execRugMat,
    landbankGreenMat,
    landbankGoldMat,
    atmBodyMat,
    landbankSignMat,
    atmScreenMat,
    shrubMat,
    treeCanopyMat,
    treeTrunkMat,
    lightBarMat,
    dispose: () => {
      isDisposed = true;
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    }
  };
}

// src/plaza/plazaBuilder.ts
function countTriangles3(root) {
  let tris = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE15.Mesh && obj.geometry) {
      const geo = obj.geometry;
      const baseTris = geo.index ? geo.index.count / 3 : (geo.attributes.position?.count ?? 0) / 3;
      const instances = obj instanceof THREE15.InstancedMesh ? obj.count : 1;
      tris += Math.round(baseTris * instances);
    }
  });
  return tris;
}
function buildPlazaBuilding(maxAnisotropy, isSoftwareGl) {
  const mats = createPlazaMaterials(maxAnisotropy, isSoftwareGl);
  const geometries = [];
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const setShadow = (obj, cast = true, receive = true) => {
    obj.traverse((child) => {
      if (child instanceof THREE15.Mesh) {
        child.castShadow = !isSoftwareGl && cast;
        child.receiveShadow = !isSoftwareGl && receive;
      }
    });
    return obj;
  };
  const group = new THREE15.Group();
  group.name = "DEBESMSCAT_2Story_CampusPlaza";
  const exportGroup = new THREE15.Group();
  exportGroup.name = "DEBESMSCAT_Plaza2F_Model";
  group.add(exportGroup);
  const groundPlazaGroup = new THREE15.Group();
  groundPlazaGroup.name = "Plaza_Groundscape";
  exportGroup.add(groundPlazaGroup);
  const floor1Group = new THREE15.Group();
  floor1Group.name = "Plaza_Floor1";
  exportGroup.add(floor1Group);
  const floor2Group = new THREE15.Group();
  floor2Group.name = "Plaza_Floor2";
  exportGroup.add(floor2Group);
  const roofGroup = new THREE15.Group();
  roofGroup.name = "Plaza_RoofCap";
  exportGroup.add(roofGroup);
  const lawn = new THREE15.Mesh(trackGeo(new THREE15.PlaneGeometry(72, 68)), mats.grassMat);
  lawn.name = "Plaza_Lawn";
  lawn.rotation.x = -Math.PI * 0.5;
  lawn.position.set(0, 0, 2);
  lawn.receiveShadow = true;
  groundPlazaGroup.add(lawn);
  const mainWalk = new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(4.4, 0.05, 19.2)), mats.plazaPaverMat);
  mainWalk.position.set(0, 0.025, 12.4);
  mainWalk.receiveShadow = true;
  groundPlazaGroup.add(mainWalk);
  const crossWalk = new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(36.2, 0.05, 2)), mats.plazaPaverMat);
  crossWalk.position.set(0, 0.025, 3.8);
  crossWalk.receiveShadow = true;
  groundPlazaGroup.add(crossWalk);
  for (const wx of [-8.8, 8.8]) {
    const ewWalk = new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(13.2, 0.048, 1.4)), mats.plazaPaverMat);
    ewWalk.position.set(wx, 0.024, 11);
    ewWalk.receiveShadow = true;
    groundPlazaGroup.add(ewWalk);
    const southQuadWalk = new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(13.2, 0.048, 0.85)), mats.plazaPaverMat);
    southQuadWalk.position.set(wx, 0.024, 17.525);
    southQuadWalk.receiveShadow = true;
    groundPlazaGroup.add(southQuadWalk);
  }
  for (const fx of [-15.65, 15.65]) {
    const flankWalk = new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.9, 0.048, 13.15)), mats.plazaPaverMat);
    flankWalk.position.set(fx, 0.024, 11.375);
    flankWalk.receiveShadow = true;
    groundPlazaGroup.add(flankWalk);
  }
  const quadPadGeo = trackGeo(new THREE15.BoxGeometry(13, 0.042, 5.5));
  for (const [qx, qz] of [
    [-8.7, 7.55],
    [8.7, 7.55],
    [-8.7, 14.45],
    [8.7, 14.45]
  ]) {
    const pad = new THREE15.Mesh(quadPadGeo, mats.quadPaverMat);
    pad.position.set(qx, 0.021, qz);
    pad.receiveShadow = true;
    groundPlazaGroup.add(pad);
  }
  const memorialApron = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.CylinderGeometry(1.58, 1.64, 0.06, 28)), mats.plinthConcreteMat),
    false,
    true
  );
  memorialApron.position.set(8.4, 0.03, 18);
  groundPlazaGroup.add(memorialApron);
  const stageWallSegGeo = trackGeo(new THREE15.BoxGeometry(0.46, 0.48, 0.2));
  const stageCapSegGeo = trackGeo(new THREE15.BoxGeometry(0.48, 0.08, 0.24));
  const arcSegs = 11;
  for (let s = 0; s < arcSegs; s++) {
    const ang = -0.18 + s / (arcSegs - 1) * (Math.PI + 0.36);
    const wx = 8.4 + Math.cos(ang) * 1.46;
    const wz = 18 + Math.sin(ang) * 1.46;
    const wallSeg = setShadow(new THREE15.Mesh(stageWallSegGeo, mats.creamFacadeMat));
    wallSeg.position.set(wx, 0.26, wz);
    wallSeg.rotation.y = Math.PI * 0.5 - ang;
    groundPlazaGroup.add(wallSeg);
    const capSeg = setShadow(new THREE15.Mesh(stageCapSegGeo, mats.tanPierMat));
    capSeg.position.set(wx, 0.53, wz);
    capSeg.rotation.y = Math.PI * 0.5 - ang;
    groundPlazaGroup.add(capSeg);
  }
  const obeliskBase = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(1.12, 0.22, 1.12)), mats.plinthConcreteMat)
  );
  obeliskBase.position.set(8.4, 0.17, 17.55);
  groundPlazaGroup.add(obeliskBase);
  const obeliskShaft = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.CylinderGeometry(0.3, 0.46, 1.05, 4)), mats.tanPierMat)
  );
  obeliskShaft.position.set(8.4, 0.8, 17.55);
  obeliskShaft.rotation.y = Math.PI * 0.25;
  groundPlazaGroup.add(obeliskShaft);
  const obeliskCrest = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.CylinderGeometry(0.14, 0.24, 0.38, 8)), mats.monumentBronzeMat)
  );
  obeliskCrest.position.set(8.4, 1.48, 17.55);
  groundPlazaGroup.add(obeliskCrest);
  const obeliskPlaque = new THREE15.Mesh(
    trackGeo(new THREE15.BoxGeometry(0.42, 0.28, 0.04)),
    mats.flagGoldMat
  );
  obeliskPlaque.position.set(8.4, 0.84, 17.84);
  groundPlazaGroup.add(obeliskPlaque);
  const flagPivots = [];
  const polePedGeo = trackGeo(new THREE15.BoxGeometry(0.42, 0.34, 0.42));
  const poleCollarGeo = trackGeo(new THREE15.BoxGeometry(0.3, 0.14, 0.3));
  const finialGeo = trackGeo(new THREE15.SphereGeometry(0.085, 10, 8));
  PLAZA_FLAGPOLES.forEach((fp, idx) => {
    const ped = setShadow(new THREE15.Mesh(polePedGeo, mats.plinthConcreteMat));
    ped.position.set(fp.x, 0.17, fp.z);
    groundPlazaGroup.add(ped);
    const collar = setShadow(new THREE15.Mesh(poleCollarGeo, mats.tanPierMat));
    collar.position.set(fp.x, 0.41, fp.z);
    groundPlazaGroup.add(collar);
    const mast = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.CylinderGeometry(0.032, 0.052, fp.height, 10)), mats.flagPoleMat)
    );
    mast.position.set(fp.x, 0.45 + fp.height * 0.5, fp.z);
    groundPlazaGroup.add(mast);
    const finial = new THREE15.Mesh(finialGeo, mats.flagGoldMat);
    finial.position.set(fp.x, 0.45 + fp.height + 0.06, fp.z);
    groundPlazaGroup.add(finial);
    const isHonor = fp.flagKind <= 1;
    const flagW = isHonor ? 1.38 : 1.1;
    const flagH = isHonor ? 0.84 : 0.68;
    const flagPivot = new THREE15.Group();
    flagPivot.position.set(fp.x, 0.45 + fp.height - flagH * 0.5 - 0.14, fp.z);
    flagPivot.rotation.y = idx % 2 === 0 ? 0.24 : 0.18;
    const banner = setShadow(
      new THREE15.Mesh(
        trackGeo(new THREE15.PlaneGeometry(flagW, flagH)),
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
  const plinthOuter = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.CylinderGeometry(3.35, 3.48, 0.22, 32)), mats.plinthConcreteMat),
    false,
    true
  );
  plinthOuter.position.set(0, 0.11, 8.6);
  groundPlazaGroup.add(plinthOuter);
  const plinthInner = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.CylinderGeometry(2.15, 2.25, 0.24, 32)), mats.plinthConcreteMat),
    true,
    true
  );
  plinthInner.position.set(0, 0.34, 8.6);
  groundPlazaGroup.add(plinthInner);
  const plinthPedestal = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.CylinderGeometry(0.68, 0.85, 0.45, 24)), mats.plinthConcreteMat)
  );
  plinthPedestal.position.set(0, 0.68, 8.6);
  groundPlazaGroup.add(plinthPedestal);
  const sculptureGroup = new THREE15.Group();
  sculptureGroup.position.set(0, 0.88, 8.6);
  groundPlazaGroup.add(sculptureGroup);
  for (let r = 0; r < 5; r++) {
    const baseAng = r / 5 * Math.PI * 2;
    const pts = [];
    for (let s = 0; s <= 16; s++) {
      const t = s / 16;
      const twist = baseAng + t * 2.1;
      const rad = t < 0.22 ? 0.48 - t * 1.1 : t < 0.72 ? 0.24 + Math.sin((t - 0.22) * Math.PI * 2) * 0.34 : 0.36 + (t - 0.72) * 1.45;
      const y = t * 5.05 + r % 2 * 0.25 * t;
      pts.push(new THREE15.Vector3(Math.cos(twist) * rad, y, Math.sin(twist) * rad));
    }
    const curve = new THREE15.CatmullRomCurve3(pts);
    const tubeGeo = trackGeo(new THREE15.TubeGeometry(curve, 24, 0.068, 8, false));
    const ribbon = setShadow(new THREE15.Mesh(tubeGeo, mats.monumentBronzeMat));
    sculptureGroup.add(ribbon);
  }
  const spire = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.ConeGeometry(0.16, 1.35, 10)), mats.monumentBronzeMat)
  );
  spire.position.set(0, 4.75, 0);
  sculptureGroup.add(spire);
  const slab1 = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(35.8, PLAZA_CONSTANTS.slab1Y, 10.75)), mats.plinthConcreteMat),
    false,
    true
  );
  slab1.position.set(0, PLAZA_CONSTANTS.slab1Y * 0.5, -2.52);
  floor1Group.add(slab1);
  const tile1 = new THREE15.Mesh(
    trackGeo(new THREE15.BoxGeometry(35.3, 0.03, 10.2)),
    mats.floorTileMat
  );
  tile1.position.set(0, PLAZA_CONSTANTS.slab1Y + 0.015, -2.55);
  tile1.receiveShadow = true;
  floor1Group.add(tile1);
  const addWindowWallSegment = (parent, minX, maxX, baseY, z, hasWindows = true, height = 3.43) => {
    const width = maxX - minX;
    const cx = (minX + maxX) * 0.5;
    if (!hasWindows || width < 1.6) {
      const solid = setShadow(
        new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(width, height, 0.24)), mats.creamFacadeMat)
      );
      solid.position.set(cx, baseY + height * 0.5, z);
      parent.add(solid);
      return;
    }
    const lowH = 0.72;
    const topH = 0.78;
    const low = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(width, lowH, 0.24)), mats.creamFacadeMat)
    );
    low.position.set(cx, baseY + lowH * 0.5, z);
    parent.add(low);
    const top = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(width, topH, 0.24)), mats.creamFacadeMat)
    );
    top.position.set(cx, baseY + height - topH * 0.5, z);
    parent.add(top);
    const winW = width;
    const winH = height - lowH - topH;
    const winCenterY = baseY + lowH + winH * 0.5;
    const glass = new THREE15.Mesh(trackGeo(new THREE15.PlaneGeometry(winW, winH)), mats.glassMat);
    glass.position.set(cx, winCenterY, z);
    parent.add(glass);
    for (const fy of [-winH * 0.5 + 0.03, 0.04, winH * 0.5 - 0.03]) {
      const bar = new THREE15.Mesh(
        trackGeo(new THREE15.BoxGeometry(winW, 0.06, 0.26)),
        mats.darkMetalMat
      );
      bar.position.set(cx, winCenterY + fy, z);
      parent.add(bar);
    }
    const cols = Math.max(2, Math.round(winW / 1.35));
    const usableW = winW - 0.06;
    for (let c = 0; c <= cols; c++) {
      const mx = cx - usableW * 0.5 + usableW * c / cols;
      const mull = new THREE15.Mesh(
        trackGeo(new THREE15.BoxGeometry(0.06, winH, 0.26)),
        mats.darkMetalMat
      );
      mull.position.set(mx, winCenterY, z);
      parent.add(mull);
    }
  };
  const addRearWindowWall = (parent, baseY, height) => {
    const piers = [
      [-17.8, -17.35],
      [-10.85, -9.8],
      [-3.25, -2.2],
      [3.2, 4.2],
      [10.4, 11.4],
      [17.35, 17.8]
    ];
    for (const [px0, px1] of piers) {
      addWindowWallSegment(parent, px0, px1, baseY, -7.8, false, height);
    }
    const bays = [
      [-17.35, -10.85],
      [-9.8, -3.25],
      [-2.2, 3.2],
      [4.2, 10.4],
      [11.4, 17.35]
    ];
    for (const [bx0, bx1] of bays) {
      addWindowWallSegment(parent, bx0, bx1, baseY, -7.8, true, height);
    }
  };
  addRearWindowWall(floor1Group, PLAZA_CONSTANTS.slab1Y, 3.43);
  for (const sx of [-17.8, 17.8]) {
    const side1 = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.24, 3.43, 10.5)), mats.creamFacadeMat)
    );
    side1.position.set(sx, PLAZA_CONSTANTS.slab1Y + 1.715, -2.55);
    floor1Group.add(side1);
  }
  addWindowWallSegment(floor1Group, -17.7, -12.2, PLAZA_CONSTANTS.slab1Y, 0.25, true);
  addWindowWallSegment(floor1Group, -10.2, -0.6, PLAZA_CONSTANTS.slab1Y, 0.25, true);
  addWindowWallSegment(floor1Group, 1.6, 12.8, PLAZA_CONSTANTS.slab1Y, 0.25, true);
  addWindowWallSegment(floor1Group, 15, 17.7, PLAZA_CONSTANTS.slab1Y, 0.25, true);
  for (const [dx, dw] of [
    [-11.2, 2.05],
    [0.5, 2.25],
    [13.9, 2.25]
  ]) {
    const hdr = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(dw, 0.72, 0.22)), mats.creamFacadeMat)
    );
    hdr.position.set(dx, PLAZA_CONSTANTS.slab1Y + 3.07, 0.25);
    floor1Group.add(hdr);
    const frame = new THREE15.Mesh(
      trackGeo(new THREE15.BoxGeometry(dw, 0.07, 0.1)),
      mats.darkMetalMat
    );
    frame.position.set(dx, PLAZA_CONSTANTS.slab1Y + 2.7, 0.25);
    floor1Group.add(frame);
  }
  for (const px of [-9.6, -5.6, -1.6, 2.4, 6.4, 10.4]) {
    const pier = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.66, 3.45, 0.64)), mats.tanPierMat)
    );
    pier.position.set(px, PLAZA_CONSTANTS.slab1Y + 1.725, 2.65);
    floor1Group.add(pier);
  }
  const greenL = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.42, 3.6, 0.78)), mats.limeAccentMat)
  );
  greenL.position.set(-12.4, PLAZA_CONSTANTS.slab1Y + 1.8, 2.45);
  floor1Group.add(greenL);
  const greenR = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.42, 3.6, 0.78)), mats.limeAccentMat)
  );
  greenR.position.set(-10.1, PLAZA_CONSTANTS.slab1Y + 1.8, 2.45);
  floor1Group.add(greenR);
  const greenHeader = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(2.74, 0.45, 0.8)), mats.limeAccentMat)
  );
  greenHeader.position.set(-11.25, PLAZA_CONSTANTS.slab1Y + 3.4, 2.45);
  floor1Group.add(greenHeader);
  const eastCanopyDeck = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(5.2, 0.1, 3.1)), mats.darkMetalMat)
  );
  eastCanopyDeck.position.set(14.1, PLAZA_CONSTANTS.slab1Y + 2.95, 2);
  eastCanopyDeck.rotation.x = -0.04;
  floor1Group.add(eastCanopyDeck);
  for (const sx of [11.75, 16.45]) {
    const post = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.CylinderGeometry(0.055, 0.055, 2.86, 10)), mats.darkMetalMat)
    );
    post.position.set(sx, PLAZA_CONSTANTS.slab1Y + 1.43, 3.35);
    floor1Group.add(post);
  }
  const execSeatGeo = trackGeo(new THREE15.BoxGeometry(0.58, 0.1, 0.54));
  const execBackGeo = trackGeo(new THREE15.BoxGeometry(0.56, 0.72, 0.1));
  const execHeadGeo = trackGeo(new THREE15.BoxGeometry(0.42, 0.18, 0.11));
  const chairStemGeo = trackGeo(new THREE15.CylinderGeometry(0.035, 0.045, 0.36, 10));
  const chairBaseSpokeGeo = trackGeo(new THREE15.BoxGeometry(0.62, 0.04, 0.055));
  const armRestGeo = trackGeo(new THREE15.BoxGeometry(0.06, 0.24, 0.36));
  const staffSeatGeo = trackGeo(new THREE15.BoxGeometry(0.48, 0.085, 0.46));
  const staffBackGeo = trackGeo(new THREE15.BoxGeometry(0.46, 0.5, 0.07));
  const visLegGeo = trackGeo(new THREE15.CylinderGeometry(0.02, 0.02, 0.44, 8));
  const monStandGeo = trackGeo(new THREE15.BoxGeometry(0.24, 0.03, 0.18));
  const monNeckGeo = trackGeo(new THREE15.BoxGeometry(0.06, 0.22, 0.05));
  const monFrameGeo = trackGeo(new THREE15.BoxGeometry(0.68, 0.4, 0.035));
  const monScreenGeo = trackGeo(new THREE15.PlaneGeometry(0.63, 0.35));
  const keyboardGeo = trackGeo(new THREE15.BoxGeometry(0.42, 0.02, 0.15));
  const addExecutiveChair = (parent, x, y, z, rotY) => {
    const g = new THREE15.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    for (let s = 0; s < 3; s++) {
      const spoke = setShadow(new THREE15.Mesh(chairBaseSpokeGeo, mats.darkMetalMat));
      spoke.position.y = 0.035;
      spoke.rotation.y = s * Math.PI / 3;
      g.add(spoke);
    }
    const stem = setShadow(new THREE15.Mesh(chairStemGeo, mats.darkMetalMat));
    stem.position.y = 0.24;
    g.add(stem);
    const seat = setShadow(new THREE15.Mesh(execSeatGeo, mats.leatherChairMat));
    seat.position.y = 0.45;
    g.add(seat);
    const back = setShadow(new THREE15.Mesh(execBackGeo, mats.leatherChairMat));
    back.position.set(0, 0.82, -0.23);
    back.rotation.x = -0.1;
    g.add(back);
    const headrest = setShadow(new THREE15.Mesh(execHeadGeo, mats.leatherChairMat));
    headrest.position.set(0, 1.18, -0.26);
    g.add(headrest);
    for (const ax of [-0.28, 0.28]) {
      const arm = setShadow(new THREE15.Mesh(armRestGeo, mats.darkMetalMat));
      arm.position.set(ax, 0.58, -0.02);
      g.add(arm);
    }
    parent.add(g);
  };
  const addStaffChair = (parent, x, y, z, rotY) => {
    const g = new THREE15.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    for (let s = 0; s < 3; s++) {
      const spoke = setShadow(new THREE15.Mesh(chairBaseSpokeGeo, mats.darkMetalMat));
      spoke.position.y = 0.03;
      spoke.scale.set(0.86, 1, 0.86);
      spoke.rotation.y = s * Math.PI / 3;
      g.add(spoke);
    }
    const stem = setShadow(new THREE15.Mesh(chairStemGeo, mats.darkMetalMat));
    stem.position.y = 0.22;
    g.add(stem);
    const seat = setShadow(new THREE15.Mesh(staffSeatGeo, mats.staffFabricMat));
    seat.position.y = 0.44;
    g.add(seat);
    const back = setShadow(new THREE15.Mesh(staffBackGeo, mats.staffFabricMat));
    back.position.set(0, 0.73, -0.2);
    back.rotation.x = -0.08;
    g.add(back);
    for (const ax of [-0.24, 0.24]) {
      const arm = setShadow(new THREE15.Mesh(armRestGeo, mats.darkMetalMat));
      arm.scale.set(0.8, 0.85, 0.8);
      arm.position.set(ax, 0.55, -0.02);
      g.add(arm);
    }
    parent.add(g);
  };
  const addVisitorChair = (parent, x, y, z, rotY) => {
    const g = new THREE15.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    for (const [lx, lz] of [
      [-0.2, -0.19],
      [0.2, -0.19],
      [-0.2, 0.19],
      [0.2, 0.19]
    ]) {
      const leg = setShadow(new THREE15.Mesh(visLegGeo, mats.darkMetalMat));
      leg.position.set(lx, 0.22, lz);
      g.add(leg);
    }
    const seat = setShadow(new THREE15.Mesh(staffSeatGeo, mats.staffFabricMat));
    seat.position.y = 0.45;
    g.add(seat);
    const back = setShadow(new THREE15.Mesh(staffBackGeo, mats.staffFabricMat));
    back.scale.set(0.95, 0.82, 0.9);
    back.position.set(0, 0.69, -0.2);
    g.add(back);
    parent.add(g);
  };
  const addWorkstationDesk = (parent, x, y, z, rotY, width, depth, withDualMonitor = false) => {
    const g = new THREE15.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const topH = 0.055;
    const deskH = 0.76;
    const top = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(width, topH, depth)), mats.deskWoodMat)
    );
    top.position.y = deskH - topH * 0.5;
    g.add(top);
    const modesty = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(width - 0.16, 0.44, 0.04)), mats.deskWoodMat)
    );
    modesty.position.set(0, deskH - 0.27, depth * 0.35);
    g.add(modesty);
    for (const lx of [-width * 0.5 + 0.06, width * 0.5 - 0.06]) {
      const legPanel = setShadow(
        new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.055, deskH - topH, depth - 0.08)), mats.darkMetalMat)
      );
      legPanel.position.set(lx, (deskH - topH) * 0.5, 0);
      g.add(legPanel);
    }
    const monitorOffsets = withDualMonitor ? [-0.42, 0.42] : [0];
    for (const mx of monitorOffsets) {
      const base = setShadow(new THREE15.Mesh(monStandGeo, mats.darkMetalMat));
      base.position.set(mx, deskH + 0.015, 0.12);
      g.add(base);
      const neck = setShadow(new THREE15.Mesh(monNeckGeo, mats.darkMetalMat));
      neck.position.set(mx, deskH + 0.13, 0.14);
      g.add(neck);
      const frame = setShadow(new THREE15.Mesh(monFrameGeo, mats.darkMetalMat));
      frame.position.set(mx, deskH + 0.29, 0.11);
      g.add(frame);
      const scr = new THREE15.Mesh(monScreenGeo, mats.monitorScreenMat);
      scr.position.set(mx, deskH + 0.29, 0.09);
      scr.rotation.y = Math.PI;
      g.add(scr);
    }
    const kb = new THREE15.Mesh(keyboardGeo, mats.darkMetalMat);
    kb.position.set(0, deskH + 0.01, -0.14);
    g.add(kb);
    parent.add(g);
  };
  const y1Floor = PLAZA_CONSTANTS.slab1Y + 0.03;
  const desk1C = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(3.8, 0.94, 0.75)), mats.deskWoodMat)
  );
  desk1C.position.set(0.5, y1Floor + 0.47, -4.2);
  floor1Group.add(desk1C);
  addStaffChair(floor1Group, -0.45, y1Floor, -5.05, 0);
  addStaffChair(floor1Group, 1.45, y1Floor, -5.05, 0);
  addVisitorChair(floor1Group, -0.35, y1Floor, -3.25, Math.PI);
  addVisitorChair(floor1Group, 1.35, y1Floor, -3.25, Math.PI);
  addWorkstationDesk(floor1Group, -14.7, y1Floor, -5.75, 0, 2.2, 0.8);
  addStaffChair(floor1Group, -14.7, y1Floor, -6.55, 0);
  addWorkstationDesk(floor1Group, -14.7, y1Floor, -2.95, 0, 2.2, 0.8);
  addStaffChair(floor1Group, -14.7, y1Floor, -3.75, 0);
  addWorkstationDesk(floor1Group, 6, y1Floor, -5.55, 0, 2, 0.8);
  addStaffChair(floor1Group, 6, y1Floor, -6.38, 0);
  addWorkstationDesk(floor1Group, 9.2, y1Floor, -5.55, 0, 2, 0.8);
  addStaffChair(floor1Group, 9.2, y1Floor, -6.38, 0);
  const desk1E = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(3.4, 0.9, 0.78)), mats.deskWoodMat)
  );
  desk1E.position.set(13.7, y1Floor + 0.45, -4.35);
  floor1Group.add(desk1E);
  addStaffChair(floor1Group, 12.85, y1Floor, -5.2, 0);
  addStaffChair(floor1Group, 14.55, y1Floor, -5.2, 0);
  addVisitorChair(floor1Group, 12.85, y1Floor, -3.35, Math.PI);
  addVisitorChair(floor1Group, 14.55, y1Floor, -3.35, Math.PI);
  const stepCount = 14;
  const rise = (PLAZA_CONSTANTS.floor2Y - PLAZA_CONSTANTS.slab1Y) / stepCount;
  const run = (PLAZA_CONSTANTS.stairMaxX - PLAZA_CONSTANTS.stairMinX) / stepCount;
  for (let s = 0; s < stepCount; s++) {
    const tread = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(run + 0.06, rise * (s + 1), 1.95)), mats.stairTreadMat)
    );
    const sx = PLAZA_CONSTANTS.stairMaxX - run * (s + 0.5);
    tread.position.set(sx, PLAZA_CONSTANTS.slab1Y + rise * (s + 1) * 0.5, -4.8);
    floor1Group.add(tread);
  }
  for (const sz of [-5.85, -3.75]) {
    const railWall = new THREE15.Mesh(
      trackGeo(new THREE15.BoxGeometry(4.5, 1.05, 0.08)),
      mats.darkMetalMat
    );
    railWall.position.set(-5.4, PLAZA_CONSTANTS.slab1Y + 0.52, sz);
    floor1Group.add(railWall);
  }
  const atmGroup = new THREE15.Group();
  atmGroup.name = "LANDBANK_ATM_Kiosk";
  atmGroup.position.set(-13.85, y1Floor, 0.82);
  const atmPlinth = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.96, 0.14, 0.78)), mats.darkMetalMat)
  );
  atmPlinth.position.set(0, 0.07, 0);
  atmGroup.add(atmPlinth);
  const atmLowerBody = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.9, 0.88, 0.72)), mats.atmBodyMat)
  );
  atmLowerBody.position.set(0, 0.58, -0.02);
  atmGroup.add(atmLowerBody);
  const atmUpperBody = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.9, 0.74, 0.66)), mats.atmBodyMat)
  );
  atmUpperBody.position.set(0, 1.39, -0.05);
  atmGroup.add(atmUpperBody);
  const atmConsolePanel = new THREE15.Mesh(
    trackGeo(new THREE15.BoxGeometry(0.78, 0.62, 0.05)),
    mats.darkMetalMat
  );
  atmConsolePanel.position.set(0, 1.38, 0.29);
  atmGroup.add(atmConsolePanel);
  for (const sx of [-0.47, 0.47]) {
    const cheek = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.08, 1.98, 0.8)), mats.landbankGreenMat)
    );
    cheek.position.set(sx, 1.13, 0.01);
    atmGroup.add(cheek);
  }
  const atmCanopy = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(1.04, 0.42, 0.86)), mats.landbankGreenMat)
  );
  atmCanopy.position.set(0, 1.97, 0.03);
  atmGroup.add(atmCanopy);
  const atmGoldTrim = new THREE15.Mesh(
    trackGeo(new THREE15.BoxGeometry(1.05, 0.045, 0.87)),
    mats.landbankGoldMat
  );
  atmGoldTrim.position.set(0, 1.75, 0.03);
  atmGroup.add(atmGoldTrim);
  const landbankSignMesh = new THREE15.Mesh(
    trackGeo(new THREE15.PlaneGeometry(0.92, 0.29)),
    mats.landbankSignMat
  );
  landbankSignMesh.position.set(0, 1.98, 0.465);
  atmGroup.add(landbankSignMesh);
  const atmScreenMesh = new THREE15.Mesh(
    trackGeo(new THREE15.PlaneGeometry(0.4, 0.34)),
    mats.atmScreenMat
  );
  atmScreenMesh.position.set(-0.08, 1.46, 0.32);
  atmGroup.add(atmScreenMesh);
  for (const kx of [-0.32, 0.16]) {
    for (let kr = 0; kr < 3; kr++) {
      const sideKey = new THREE15.Mesh(
        trackGeo(new THREE15.BoxGeometry(0.035, 0.03, 0.025)),
        mats.atmBodyMat
      );
      sideKey.position.set(kx, 1.54 - kr * 0.08, 0.32);
      atmGroup.add(sideKey);
    }
  }
  const cardSlotBezel = new THREE15.Mesh(
    trackGeo(new THREE15.BoxGeometry(0.11, 0.08, 0.05)),
    mats.landbankGreenMat
  );
  cardSlotBezel.position.set(0.28, 1.42, 0.32);
  atmGroup.add(cardSlotBezel);
  const receiptSlot = new THREE15.Mesh(
    trackGeo(new THREE15.BoxGeometry(0.1, 0.03, 0.04)),
    mats.atmBodyMat
  );
  receiptSlot.position.set(0.28, 1.56, 0.32);
  atmGroup.add(receiptSlot);
  const keypadShelf = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.44, 0.055, 0.2)), mats.atmBodyMat)
  );
  keypadShelf.position.set(0, 1.14, 0.36);
  keypadShelf.rotation.x = 0.22;
  atmGroup.add(keypadShelf);
  const cashDispenser = new THREE15.Mesh(
    trackGeo(new THREE15.BoxGeometry(0.36, 0.09, 0.045)),
    mats.darkMetalMat
  );
  cashDispenser.position.set(0, 0.94, 0.35);
  atmGroup.add(cashDispenser);
  const atmLightStrip = new THREE15.Mesh(
    trackGeo(new THREE15.BoxGeometry(0.72, 0.025, 0.1)),
    mats.lightBarMat
  );
  atmLightStrip.position.set(0, 1.74, 0.26);
  atmGroup.add(atmLightStrip);
  floor1Group.add(atmGroup);
  const shrubGeo = trackGeo(new THREE15.IcosahedronGeometry(0.48, 2));
  const shrubCoords = [
    [-16.9, 2.85, 0.95],
    [-15.7, 2.85, 1],
    [-8.4, 2.85, 1.05],
    [-6.9, 2.85, 1.2],
    [-4.3, 2.85, 0.95],
    [-2.8, 2.85, 1.1],
    [3.6, 2.85, 1.15],
    [5.1, 2.85, 0.98],
    [7.7, 2.85, 1.2],
    [9.2, 2.85, 1],
    [11.2, 2.85, 0.9],
    [16.9, 2.85, 1.08]
  ];
  const shrubInst = new THREE15.InstancedMesh(shrubGeo, mats.shrubMat, shrubCoords.length);
  shrubInst.castShadow = !isSoftwareGl;
  const dummy = new THREE15.Object3D();
  const cCol = new THREE15.Color();
  const greens = [2371608, 2963484, 1910292, 3880477];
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
  const treeCoords = [
    [-23.5, -4.8, 1.35],
    [-21.8, 3.2, 1.18],
    [-20.5, -20.5, 1.4],
    [-11.2, -21.5, 1.38],
    [0.5, -22.2, 1.42],
    [11.4, -21.5, 1.38],
    [20.5, -20.2, 1.4],
    [23.2, -2.5, 1.3],
    [22.4, 4.5, 1.15]
  ];
  const trunkGeo = trackGeo(new THREE15.CylinderGeometry(0.22, 0.34, 4.5, 7));
  const trunkInst = new THREE15.InstancedMesh(trunkGeo, mats.treeTrunkMat, treeCoords.length);
  const canopyGeo = trackGeo(new THREE15.IcosahedronGeometry(2.5, 2));
  const canopyInst = new THREE15.InstancedMesh(canopyGeo, mats.treeCanopyMat, treeCoords.length * 2);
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
  const standaloneTreesGroup = new THREE15.Group();
  standaloneTreesGroup.name = "Plaza_Perimeter_Trees";
  standaloneTreesGroup.add(trunkInst);
  standaloneTreesGroup.add(canopyInst);
  groundPlazaGroup.add(standaloneTreesGroup);
  const addFloor2Slab = (minX, maxX, minZ, maxZ) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const slab = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(w, 0.24, d)), mats.plinthConcreteMat)
    );
    slab.position.set((minX + maxX) * 0.5, PLAZA_CONSTANTS.floor2Y - 0.12, (minZ + maxZ) * 0.5);
    floor2Group.add(slab);
    const tile = new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(w - 0.05, 0.025, d - 0.05)), mats.floorTileMat);
    tile.position.set((minX + maxX) * 0.5, PLAZA_CONSTANTS.floor2Y + 0.012, (minZ + maxZ) * 0.5);
    tile.receiveShadow = true;
    floor2Group.add(tile);
  };
  addFloor2Slab(-17.8, -7.6, -7.8, 2.8);
  addFloor2Slab(-3.2, 17.8, -7.8, 2.8);
  addFloor2Slab(-7.6, -3.2, -7.8, -5.8);
  addFloor2Slab(-7.6, -3.2, -3.8, 2.8);
  addRearWindowWall(floor2Group, PLAZA_CONSTANTS.floor2Y, 3.4);
  for (const sx of [-17.8, 17.8]) {
    const side2 = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.24, 3.4, 10.5)), mats.creamFacadeMat)
    );
    side2.position.set(sx, PLAZA_CONSTANTS.floor2Y + 1.7, -2.55);
    floor2Group.add(side2);
  }
  addWindowWallSegment(floor2Group, -17.7, -8.4, PLAZA_CONSTANTS.floor2Y, 0.25, true);
  addWindowWallSegment(floor2Group, -6.6, -0.6, PLAZA_CONSTANTS.floor2Y, 0.25, true);
  addWindowWallSegment(floor2Group, 1.6, 7.2, PLAZA_CONSTANTS.floor2Y, 0.25, true);
  addWindowWallSegment(floor2Group, 9, 17.7, PLAZA_CONSTANTS.floor2Y, 0.25, true);
  for (const [dx, dw] of [
    [-7.5, 1.85],
    [0.5, 2.25],
    [8.1, 1.85]
  ]) {
    const hdr = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(dw, 0.7, 0.22)), mats.creamFacadeMat)
    );
    hdr.position.set(dx, PLAZA_CONSTANTS.floor2Y + 3.05, 0.25);
    floor2Group.add(hdr);
  }
  for (const px of [-9.6, -5.6, -1.6, 2.4, 6.4, 10.4]) {
    const pier2 = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.66, 3.4, 0.64)), mats.tanPierMat)
    );
    pier2.position.set(px, PLAZA_CONSTANTS.floor2Y + 1.7, 2.65);
    floor2Group.add(pier2);
  }
  for (const ry of [0.3, 0.58, 0.86, 1.08]) {
    const rail = setShadow(
      new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(20.1, ry > 1 ? 0.065 : 0.035, 0.055)), mats.darkMetalMat)
    );
    rail.position.set(0.4, PLAZA_CONSTANTS.floor2Y + ry, 2.68);
    floor2Group.add(rail);
  }
  for (let bx = -9.2; bx <= 10.2; bx += 1) {
    const bal = new THREE15.Mesh(
      trackGeo(new THREE15.BoxGeometry(0.04, 1.08, 0.04)),
      mats.darkMetalMat
    );
    bal.position.set(bx, PLAZA_CONSTANTS.floor2Y + 0.54, 2.68);
    floor2Group.add(bal);
  }
  const chamferShape = new THREE15.Shape();
  chamferShape.moveTo(0, 0);
  chamferShape.lineTo(5.2, 0);
  chamferShape.lineTo(5.2, 6.95);
  chamferShape.lineTo(0.85, 6.95);
  chamferShape.lineTo(0, 4.35);
  chamferShape.closePath();
  const innerHole = new THREE15.Path();
  innerHole.moveTo(0.65, 0.35);
  innerHole.lineTo(4.75, 0.35);
  innerHole.lineTo(4.75, 6.45);
  innerHole.lineTo(1.25, 6.45);
  innerHole.lineTo(0.55, 4.25);
  innerHole.closePath();
  chamferShape.holes.push(innerHole);
  const chamferGeo = trackGeo(
    new THREE15.ExtrudeGeometry(chamferShape, { depth: 0.45, bevelEnabled: false })
  );
  const chamferFrame = setShadow(new THREE15.Mesh(chamferGeo, mats.creamFacadeMat));
  chamferFrame.position.set(-17.8, PLAZA_CONSTANTS.slab1Y, 2.38);
  floor2Group.add(chamferFrame);
  const fin = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.18, 6.4, 0.52)), mats.darkMetalMat)
  );
  fin.position.set(-15.2, PLAZA_CONSTANTS.slab1Y + 3.2, 2.45);
  floor2Group.add(fin);
  const rightWallCream = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(4.2, 3.65, 0.38)), mats.creamFacadeMat)
  );
  rightWallCream.position.set(12.9, PLAZA_CONSTANTS.floor2Y + 1.6, 2.55);
  floor2Group.add(rightWallCream);
  const rightWallTan = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(2.8, 3.65, 0.4)), mats.tanPierMat)
  );
  rightWallTan.position.set(16.4, PLAZA_CONSTANTS.floor2Y + 1.6, 2.55);
  floor2Group.add(rightWallTan);
  const emblemDisc = new THREE15.Mesh(
    trackGeo(new THREE15.CircleGeometry(1.04, 48)),
    mats.emblemMedallionMat
  );
  emblemDisc.position.set(13.8, PLAZA_CONSTANTS.floor2Y + 1.92, 2.79);
  floor2Group.add(emblemDisc);
  const debesmscatSign = new THREE15.Mesh(
    trackGeo(new THREE15.PlaneGeometry(2.45, 0.48)),
    mats.debesmscatSignMat
  );
  debesmscatSign.position.set(13.8, PLAZA_CONSTANTS.floor2Y + 0.56, 2.79);
  floor2Group.add(debesmscatSign);
  for (const sz of [-5.85, -3.75]) {
    const gRail = new THREE15.Mesh(
      trackGeo(new THREE15.BoxGeometry(4.5, 1.02, 0.08)),
      mats.darkMetalMat
    );
    gRail.position.set(-5.3, PLAZA_CONSTANTS.floor2Y + 0.51, sz);
    floor2Group.add(gRail);
  }
  const eastStairRail = new THREE15.Mesh(
    trackGeo(new THREE15.BoxGeometry(0.08, 1.02, 2.15)),
    mats.darkMetalMat
  );
  eastStairRail.position.set(-3.05, PLAZA_CONSTANTS.floor2Y + 0.51, -4.8);
  floor2Group.add(eastStairRail);
  const y2Floor = PLAZA_CONSTANTS.floor2Y + 0.025;
  const confTable = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(4.2, 0.76, 1.35)), mats.deskWoodMat)
  );
  confTable.position.set(-13.1, y2Floor + 0.38, -4);
  floor2Group.add(confTable);
  for (const cx of [-14.4, -13.1, -11.8]) {
    addExecutiveChair(floor2Group, cx, y2Floor, -5.05, 0);
    addExecutiveChair(floor2Group, cx, y2Floor, -2.95, Math.PI);
  }
  addExecutiveChair(floor2Group, -15.6, y2Floor, -4, Math.PI * 0.5);
  addExecutiveChair(floor2Group, -10.6, y2Floor, -4, -Math.PI * 0.5);
  for (const wx of [-0.3, 3.2, 6.7]) {
    addWorkstationDesk(floor2Group, wx, y2Floor, -5.6, 0, 2.1, 0.85, false);
    addStaffChair(floor2Group, wx, y2Floor, -6.45, 0);
    addVisitorChair(floor2Group, wx, y2Floor, -4.55, Math.PI);
  }
  const presPartN = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.16, 1.05, 5.1)), mats.interiorWallMat)
  );
  presPartN.position.set(9.82, y2Floor + 0.525, -5.15);
  floor2Group.add(presPartN);
  const presGlassN = new THREE15.Mesh(
    trackGeo(new THREE15.BoxGeometry(0.06, 2.25, 5.05)),
    mats.glassMat
  );
  presGlassN.position.set(9.82, y2Floor + 2.18, -5.15);
  floor2Group.add(presGlassN);
  const presPartHdr = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.18, 0.72, 2.35)), mats.interiorWallMat)
  );
  presPartHdr.position.set(9.82, PLAZA_CONSTANTS.floor2Y + 3.04, -1.45);
  floor2Group.add(presPartHdr);
  const presPartS = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.16, 3.35, 0.5)), mats.interiorWallMat)
  );
  presPartS.position.set(9.82, PLAZA_CONSTANTS.floor2Y + 1.675, -0.05);
  floor2Group.add(presPartS);
  const presRug = new THREE15.Mesh(
    trackGeo(new THREE15.BoxGeometry(4.4, 0.018, 3.8)),
    mats.execRugMat
  );
  presRug.position.set(13.9, y2Floor + 9e-3, -4.9);
  presRug.receiveShadow = true;
  floor2Group.add(presRug);
  const yRug = y2Floor + 0.018;
  addWorkstationDesk(floor2Group, 13.9, yRug, -5.05, 0, 3.1, 0.96, true);
  addExecutiveChair(floor2Group, 13.9, yRug, -6.08, 0);
  const blotter = new THREE15.Mesh(
    trackGeo(new THREE15.BoxGeometry(0.95, 0.014, 0.48)),
    mats.leatherChairMat
  );
  blotter.position.set(13.9, yRug + 0.768, -5.12);
  floor2Group.add(blotter);
  const lampBase = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.CylinderGeometry(0.11, 0.13, 0.04, 12)), mats.monumentBronzeMat)
  );
  lampBase.position.set(15.05, yRug + 0.78, -5.22);
  floor2Group.add(lampBase);
  const lampStem = new THREE15.Mesh(
    trackGeo(new THREE15.CylinderGeometry(0.02, 0.02, 0.28, 8)),
    mats.monumentBronzeMat
  );
  lampStem.position.set(15.05, yRug + 0.92, -5.22);
  floor2Group.add(lampStem);
  const lampShade = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.ConeGeometry(0.16, 0.14, 14)), mats.tanPierMat)
  );
  lampShade.position.set(15.05, yRug + 1.07, -5.22);
  floor2Group.add(lampShade);
  addExecutiveChair(floor2Group, 13, yRug, -3.9, Math.PI);
  addExecutiveChair(floor2Group, 14.8, yRug, -3.9, Math.PI);
  const presCredenza = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(0.62, 0.88, 2.85)), mats.deskWoodMat)
  );
  presCredenza.position.set(17.25, y2Floor + 0.44, -4.9);
  floor2Group.add(presCredenza);
  const frontParapet = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(35.8, 0.62, 0.68)), mats.creamFacadeMat)
  );
  frontParapet.position.set(0, 7.22, 2.65);
  roofGroup.add(frontParapet);
  const mainRoofSlab = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(35.8, 0.22, 10.8)), mats.creamFacadeMat)
  );
  mainRoofSlab.position.set(0, 7.12, -2.55);
  roofGroup.add(mainRoofSlab);
  const roofRise = 1.36;
  const roofHalfRun = 5.5;
  const roofSlopeAng = Math.atan2(roofRise, roofHalfRun);
  const roofSlopeLen = Math.hypot(roofRise, roofHalfRun) + 0.1;
  const frontRoofSlope = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(36.2, 0.11, roofSlopeLen)), mats.terracottaRoofMat)
  );
  frontRoofSlope.position.set(0, 8.29, -2.55 + roofHalfRun * 0.5);
  frontRoofSlope.rotation.x = roofSlopeAng;
  roofGroup.add(frontRoofSlope);
  const rearRoofSlope = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(36.2, 0.11, roofSlopeLen)), mats.terracottaRoofMat)
  );
  rearRoofSlope.position.set(0, 8.29, -2.55 - roofHalfRun * 0.5);
  rearRoofSlope.rotation.x = -roofSlopeAng;
  roofGroup.add(rearRoofSlope);
  const ridgeCap = setShadow(
    new THREE15.Mesh(trackGeo(new THREE15.BoxGeometry(36.26, 0.14, 0.36)), mats.terracottaRoofMat)
  );
  ridgeCap.position.set(0, 8.95, -2.55);
  roofGroup.add(ridgeCap);
  const gableShape = new THREE15.Shape();
  gableShape.moveTo(-5.4, 0);
  gableShape.lineTo(5.4, 0);
  gableShape.lineTo(0, 1.66);
  gableShape.closePath();
  const gableGeo = trackGeo(new THREE15.ExtrudeGeometry(gableShape, { depth: 0.24, bevelEnabled: false }));
  for (const gx of [-17.92, 17.68]) {
    const gable = setShadow(new THREE15.Mesh(gableGeo, mats.creamFacadeMat));
    gable.rotation.y = Math.PI * 0.5;
    gable.position.set(gx, 7.22, -2.55);
    roofGroup.add(gable);
  }
  const indoorLights = [];
  for (const ly of [PLAZA_CONSTANTS.slab1Y + 2.8, PLAZA_CONSTANTS.floor2Y + 2.8]) {
    for (const lx of [-11.5, 0.5, 11.5]) {
      const bar = new THREE15.Mesh(
        trackGeo(new THREE15.BoxGeometry(1.6, 0.06, 0.2)),
        mats.lightBarMat
      );
      bar.position.set(lx, ly + 0.25, -3.5);
      (ly < 3.5 ? floor2Group : roofGroup).add(bar);
      const pt = new THREE15.PointLight(12772044, 0.9, 13, 1.85);
      pt.position.set(lx, ly, -3.5);
      group.add(pt);
      indoorLights.push(pt);
    }
  }
  const plazaVineGeo = trackGeo(new THREE15.BoxGeometry(0.08, 1.6, 0.08));
  for (const [vx, vz] of [
    [-9.6, 2.98],
    [10.4, 2.98],
    [-17.7, 2.86],
    [17.7, 2.75]
  ]) {
    for (let s = 0; s < 3; s++) {
      const v = new THREE15.Mesh(plazaVineGeo, mats.treeCanopyMat);
      v.position.set(vx + (s % 2 ? 0.14 : -0.14), 0.9 + s * 1.45, vz);
      v.rotation.z = s % 2 ? 0.16 : -0.14;
      floor1Group.add(v);
    }
  }
  const plazaPlankGeo = trackGeo(new THREE15.BoxGeometry(2.4, 0.14, 0.05));
  for (const [bx, by, rot] of [
    [-16, PLAZA_CONSTANTS.slab1Y + 1.5, 0.18],
    [-16, PLAZA_CONSTANTS.slab1Y + 1.85, -0.14],
    [16.3, PLAZA_CONSTANTS.slab1Y + 1.5, -0.16],
    [16.3, PLAZA_CONSTANTS.slab1Y + 1.85, 0.15]
  ]) {
    const p = setShadow(new THREE15.Mesh(plazaPlankGeo, mats.treeTrunkMat), true, false);
    p.position.set(bx, by, 0.28);
    p.rotation.z = rot;
    floor1Group.add(p);
  }
  const skipPlazaDynamic = /* @__PURE__ */ new Set([
    ...flagPivots.map((f) => f.pivot),
    standaloneTreesGroup
  ]);
  mergeStaticMeshesByMaterial(groundPlazaGroup, skipPlazaDynamic, trackGeo, {
    includeTransparentDepthWriteFalse: true
  });
  mergeStaticMeshesByMaterial(floor1Group, skipPlazaDynamic, trackGeo, {
    includeTransparentDepthWriteFalse: true
  });
  mergeStaticMeshesByMaterial(floor2Group, skipPlazaDynamic, trackGeo, {
    includeTransparentDepthWriteFalse: true
  });
  mergeStaticMeshesByMaterial(roofGroup, skipPlazaDynamic, trackGeo, {
    includeTransparentDepthWriteFalse: true
  });
  const triangleCount = countTriangles3(group);
  return {
    group,
    exportGroup,
    triangleCount,
    setFloorView: (floor, roofCutaway) => {
      if (floor === "all") {
        floor1Group.visible = true;
        floor2Group.visible = true;
        roofGroup.visible = !roofCutaway;
      } else if (floor === "0") {
        floor1Group.visible = true;
        floor2Group.visible = false;
        roofGroup.visible = false;
      } else {
        floor1Group.visible = true;
        floor2Group.visible = true;
        roofGroup.visible = !roofCutaway;
      }
    },
    setStandaloneGroundVisible: (visible) => {
      lawn.visible = visible;
      standaloneTreesGroup.visible = visible;
    },
    setIndoorLightsVisible: (visible) => {
      for (let i = 0; i < indoorLights.length; i++) {
        indoorLights[i].visible = visible;
      }
    },
    update: (elapsed, flicker, isNight = true, isActiveNear = true) => {
      let anyOn = false;
      for (let i = 0; i < indoorLights.length; i++) {
        const s = evaluateFlickerChannel(elapsed, i, flicker, isNight);
        if (s.isOn) anyOn = true;
        indoorLights[i].intensity = !isActiveNear ? 0 : !isNight ? 0.9 : s.isOn ? 1.05 * s.factor : 0;
      }
      const barSample = evaluateFlickerChannel(elapsed, 0, flicker, isNight);
      mats.lightBarMat.emissiveIntensity = !isNight ? 0.55 : barSample.isOn ? 1.35 * barSample.factor : anyOn ? 0.08 : 0.03;
      for (let i = 0; i < flagPivots.length; i++) {
        const { pivot, phase } = flagPivots[i];
        pivot.rotation.y = 0.24 + Math.sin(elapsed * 2.1 + phase) * 0.16;
        pivot.rotation.z = Math.sin(elapsed * 2.8 + phase * 1.3) * 0.035;
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      mats.dispose();
    }
  };
}

// src/intro/introScene.ts
import * as THREE19 from "three";

// src/character/animator.ts
import * as THREE16 from "three";
function createAnimatorState() {
  return {
    twitchPulse: 0,
    nextTwitchAt: 1.8,
    twitchHeadZ: 0,
    twitchHeadY: 0,
    twitchJawBoost: 0
  };
}
function dampAngle(current, target, lambda, dt) {
  return THREE16.MathUtils.damp(current, target, lambda, dt);
}
function updateCharacterPose(rig, pose, elapsed, delta, state, instant = false) {
  const dt = Math.min(0.05, Math.max(1e-3, delta));
  const lambda = instant ? 60 : 9.5;
  const { metrics } = rig;
  if (pose === "twitch") {
    if (elapsed >= state.nextTwitchAt) {
      state.twitchPulse = 1;
      const dir = Math.sin(elapsed * 71.3) > 0 ? 1 : -1;
      state.twitchHeadZ = dir * (0.28 + Math.abs(Math.cos(elapsed * 19.7)) * 0.34);
      state.twitchHeadY = -dir * (0.18 + Math.abs(Math.sin(elapsed * 33.1)) * 0.25);
      state.twitchJawBoost = 0.26;
      state.nextTwitchAt = elapsed + 2.2 + (Math.sin(elapsed * 13.7) + 1) * 1.1;
    }
    state.twitchPulse = THREE16.MathUtils.damp(state.twitchPulse, 0, 12, dt);
  } else {
    state.twitchPulse = 0;
  }
  const breath = Math.sin(elapsed * 2.1);
  const fastTremor = Math.sin(elapsed * 29) * 0.025 * state.twitchPulse;
  let pelvisY = rig.basePelvisY;
  let pelvisRx = 0;
  let pelvisRy = 0;
  let pelvisRz = 0;
  let spineLowerRx = metrics.hunchForwardRad * 0.45;
  let spineLowerRz = 0;
  let spineUpperRx = metrics.hunchForwardRad * 0.55;
  let spineUpperRy = 0;
  let spineUpperRz = metrics.shoulderAsymmetryRad * 0.35;
  let neckRx = -metrics.hunchForwardRad * 0.4;
  let headRx = -0.1;
  let headRy = 0;
  let headRz = metrics.headTiltRad;
  let jawRx = metrics.jawDropAngleRad;
  let shLRx = 0.14;
  let shLRz = -0.18;
  let elLRx = -0.35;
  let wrLRx = 0.2;
  let shRRx = 0.14;
  let shRRz = 0.18;
  let elRRx = -0.35;
  let wrRRx = 0.2;
  let hipLRx = -0.08;
  let kneeLRx = 0.16;
  let ankleLRx = -0.08;
  let hipRRx = -0.08;
  let kneeRRx = 0.16;
  let ankleRRx = -0.08;
  let fingerCurl = 0.42;
  if (pose === "twitch") {
    pelvisY = rig.basePelvisY - 0.16 + breath * 0.015;
    pelvisRx = 0.1;
    pelvisRy = Math.sin(elapsed * 0.7) * 0.08;
    spineLowerRx = metrics.hunchForwardRad * 0.72 + breath * 0.05;
    spineUpperRx = metrics.hunchForwardRad * 0.85 + 0.24 + breath * 0.06;
    spineUpperRy = Math.sin(elapsed * 0.85) * 0.1;
    neckRx = -0.42 + fastTremor;
    headRx = -0.36 + Math.sin(elapsed * 1.5) * 0.05;
    headRy = state.twitchHeadY * state.twitchPulse + Math.sin(elapsed * 0.95) * 0.12;
    headRz = metrics.headTiltRad * 1.35 + state.twitchHeadZ * state.twitchPulse + fastTremor * 1.6;
    jawRx = metrics.jawDropAngleRad * 1.05 + breath * 0.05 + state.twitchJawBoost * state.twitchPulse;
    shLRx = -0.32 + Math.sin(elapsed * 1.4) * 0.05;
    shLRz = -0.22;
    elLRx = -0.78 + breath * 0.07;
    wrLRx = 0.42;
    shRRx = -0.18 - Math.sin(elapsed * 1.4) * 0.05;
    shRRz = 0.26;
    elRRx = -0.54 - breath * 0.06;
    wrRRx = 0.52;
    hipLRx = -0.44;
    kneeLRx = 0.78;
    ankleLRx = -0.34;
    hipRRx = -0.34;
    kneeRRx = 0.62;
    ankleRRx = -0.28;
    fingerCurl = 0.42 + Math.sin(elapsed * 5.2) * 0.14;
  } else if (pose === "stalk") {
    const cycle = elapsed * 2.8;
    const stride = Math.sin(cycle);
    const liftL = Math.max(0, Math.cos(cycle));
    const liftR = Math.max(0, -Math.cos(cycle));
    const doubleStep = Math.abs(Math.sin(cycle));
    pelvisY = rig.basePelvisY - 0.14 + doubleStep * 0.045;
    pelvisRx = 0.17;
    pelvisRy = stride * 0.2;
    pelvisRz = Math.cos(cycle) * 0.075;
    spineLowerRx = metrics.hunchForwardRad * 0.85 + doubleStep * 0.04;
    spineLowerRz = -Math.cos(cycle) * 0.11;
    spineUpperRx = metrics.hunchForwardRad * 0.92 + 0.18;
    spineUpperRy = -stride * 0.26;
    neckRx = -0.44;
    headRx = -0.3 + doubleStep * 0.06;
    headRy = stride * 0.09;
    headRz = metrics.headTiltRad * 1.05 + Math.cos(cycle) * 0.06;
    jawRx = metrics.jawDropAngleRad * 0.92 + doubleStep * 0.12;
    shLRx = 0.18 - stride * 0.44;
    shLRz = -0.24;
    elLRx = -0.78 + stride * 0.24;
    wrLRx = 0.34 - stride * 0.12;
    shRRx = 0.22 + stride * 0.42;
    shRRz = 0.26;
    elRRx = -0.72 - stride * 0.24;
    wrRRx = 0.38 + stride * 0.12;
    hipLRx = -0.34 + stride * 0.44;
    kneeLRx = 0.54 + liftL * 0.48;
    ankleLRx = -0.2 - liftL * 0.22;
    hipRRx = -0.36 - stride * 0.42;
    kneeRRx = 0.58 + liftR * 0.44;
    ankleRRx = -0.22 - liftR * 0.2;
    fingerCurl = 0.52 + doubleStep * 0.08;
  } else if (pose === "lunge") {
    const shriekVib = Math.sin(elapsed * 42) * 0.025;
    pelvisY = rig.basePelvisY - 0.19;
    pelvisRx = 0.28;
    pelvisRy = -0.14;
    spineLowerRx = 0.18;
    spineUpperRx = 0.08 + shriekVib;
    spineUpperRy = 0.18;
    neckRx = -0.34;
    headRx = -0.44 + shriekVib;
    headRz = metrics.headTiltRad * 0.6 + shriekVib * 1.8;
    jawRx = Math.min(0.84, metrics.jawDropAngleRad + 0.18 + Math.sin(elapsed * 20) * 0.04);
    shLRx = -1.18;
    shLRz = -0.42;
    elLRx = -0.58;
    wrLRx = -0.18;
    shRRx = -1.06;
    shRRz = 0.44;
    elRRx = -0.68;
    wrRRx = -0.2;
    hipLRx = -0.54;
    kneeLRx = 0.86;
    ankleLRx = -0.32;
    hipRRx = -0.28;
    kneeRRx = 0.58;
    ankleRRx = -0.3;
    fingerCurl = 0.16;
  } else if (pose === "bind") {
    pelvisY = rig.basePelvisY;
    pelvisRx = 0;
    pelvisRy = 0;
    pelvisRz = 0;
    spineLowerRx = 0.04;
    spineLowerRz = 0;
    spineUpperRx = 0.04;
    spineUpperRy = 0;
    spineUpperRz = 0;
    neckRx = 0;
    headRx = 0;
    headRy = 0;
    headRz = 0;
    jawRx = metrics.jawDropAngleRad * 0.35;
    shLRx = 0;
    shLRz = -1.15;
    elLRx = -0.08;
    wrLRx = 0;
    shRRx = 0;
    shRRz = 1.15;
    elRRx = -0.08;
    wrRRx = 0;
    hipLRx = 0;
    kneeLRx = 0;
    ankleLRx = 0;
    hipRRx = 0;
    kneeRRx = 0;
    ankleRRx = 0;
    fingerCurl = 0.15;
  }
  rig.pelvisPivot.position.y = dampAngle(rig.pelvisPivot.position.y, pelvisY, lambda, dt);
  rig.pelvisPivot.rotation.x = dampAngle(rig.pelvisPivot.rotation.x, pelvisRx, lambda, dt);
  rig.pelvisPivot.rotation.y = dampAngle(rig.pelvisPivot.rotation.y, pelvisRy, lambda, dt);
  rig.pelvisPivot.rotation.z = dampAngle(rig.pelvisPivot.rotation.z, pelvisRz, lambda, dt);
  rig.spineLowerPivot.rotation.x = dampAngle(rig.spineLowerPivot.rotation.x, spineLowerRx, lambda, dt);
  rig.spineLowerPivot.rotation.z = dampAngle(rig.spineLowerPivot.rotation.z, spineLowerRz, lambda, dt);
  rig.spineUpperPivot.rotation.x = dampAngle(rig.spineUpperPivot.rotation.x, spineUpperRx, lambda, dt);
  rig.spineUpperPivot.rotation.y = dampAngle(rig.spineUpperPivot.rotation.y, spineUpperRy, lambda, dt);
  rig.spineUpperPivot.rotation.z = dampAngle(rig.spineUpperPivot.rotation.z, spineUpperRz, lambda, dt);
  rig.neckPivot.rotation.x = dampAngle(rig.neckPivot.rotation.x, neckRx, lambda, dt);
  rig.headPivot.rotation.x = dampAngle(rig.headPivot.rotation.x, headRx, lambda * 1.4, dt);
  rig.headPivot.rotation.y = dampAngle(rig.headPivot.rotation.y, headRy, lambda * 1.5, dt);
  rig.headPivot.rotation.z = dampAngle(rig.headPivot.rotation.z, headRz, lambda * 1.5, dt);
  rig.jawPivot.rotation.x = dampAngle(rig.jawPivot.rotation.x, jawRx, lambda * 1.3, dt);
  rig.jawPivot.scale.y = THREE16.MathUtils.damp(
    rig.jawPivot.scale.y,
    metrics.jawStretchY,
    lambda,
    dt
  );
  rig.shoulderLPivot.rotation.x = dampAngle(rig.shoulderLPivot.rotation.x, shLRx, lambda, dt);
  rig.shoulderLPivot.rotation.z = dampAngle(rig.shoulderLPivot.rotation.z, shLRz, lambda, dt);
  rig.elbowLPivot.rotation.x = dampAngle(rig.elbowLPivot.rotation.x, elLRx, lambda, dt);
  rig.wristLPivot.rotation.x = dampAngle(rig.wristLPivot.rotation.x, wrLRx, lambda, dt);
  rig.shoulderRPivot.rotation.x = dampAngle(rig.shoulderRPivot.rotation.x, shRRx, lambda, dt);
  rig.shoulderRPivot.rotation.z = dampAngle(rig.shoulderRPivot.rotation.z, shRRz, lambda, dt);
  rig.elbowRPivot.rotation.x = dampAngle(rig.elbowRPivot.rotation.x, elRRx, lambda, dt);
  rig.wristRPivot.rotation.x = dampAngle(rig.wristRPivot.rotation.x, wrRRx, lambda, dt);
  rig.hipLPivot.rotation.x = dampAngle(rig.hipLPivot.rotation.x, hipLRx, lambda, dt);
  rig.kneeLPivot.rotation.x = dampAngle(rig.kneeLPivot.rotation.x, kneeLRx, lambda, dt);
  rig.ankleLPivot.rotation.x = dampAngle(rig.ankleLPivot.rotation.x, ankleLRx, lambda, dt);
  rig.hipRPivot.rotation.x = dampAngle(rig.hipRPivot.rotation.x, hipRRx, lambda, dt);
  rig.kneeRPivot.rotation.x = dampAngle(rig.kneeRPivot.rotation.x, kneeRRx, lambda, dt);
  rig.ankleRPivot.rotation.x = dampAngle(rig.ankleRPivot.rotation.x, ankleRRx, lambda, dt);
  for (let i = 0; i < rig.fingersL.length; i++) {
    const f = rig.fingersL[i];
    const spasm = pose === "twitch" ? Math.sin(elapsed * 7 + i * 1.7) * 0.11 : 0;
    f.rotation.x = dampAngle(f.rotation.x, fingerCurl + spasm, lambda, dt);
  }
  for (let i = 0; i < rig.fingersR.length; i++) {
    const f = rig.fingersR[i];
    const spasm = pose === "twitch" ? Math.cos(elapsed * 6.3 + i * 2.1) * 0.11 : 0;
    f.rotation.x = dampAngle(f.rotation.x, fingerCurl + spasm, lambda, dt);
  }
  if (rig.fanHubPivot) {
    const fanSpeed = pose === "lunge" ? 22 : pose === "bind" ? 0.5 : 7.5;
    const stutter = Math.sin(elapsed * 11.3) > -0.35 ? 1 : 0.15;
    rig.fanHubPivot.rotation.z -= dt * fanSpeed * stutter;
  }
  const ledStrobe = pose === "lunge" ? 1.4 + Math.abs(Math.sin(elapsed * 24)) * 1.4 : 0.7 + Math.max(0, Math.sin(elapsed * 6.2 + state.twitchPulse * 8)) * 1.3;
  for (const led of rig.faultLeds) {
    led.emissiveIntensity = ledStrobe;
  }
}

// src/character/sculptor.ts
import * as THREE18 from "three";

// src/character/textures.ts
import * as THREE17 from "three";
function hash2D2(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ n >>> 13) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ n >>> 16) >>> 0) / 4294967295;
}
function valueNoise2D2(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D2(ix, iy, seed);
  const b = hash2D2(ix + 1, iy, seed);
  const c = hash2D2(ix, iy + 1, seed);
  const d = hash2D2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm2D2(x, y, seed, octaves = 4) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise2D2(x * freq, y * freq, seed + i * 97);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return value / norm;
}
function tileableFbmX(u, v, scale, seed, octaves = 4) {
  const angle = u * Math.PI * 2;
  const cx = Math.cos(angle) * scale * 0.5 + 10;
  const cy = Math.sin(angle) * scale * 0.5 + 10;
  return fbm2D2(cx + v * scale * 0.35, cy + v * scale, seed, octaves);
}
function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const num = parseInt(clean, 16);
  return [num >> 16 & 255, num >> 8 & 255, num & 255];
}
function mixRgb(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k
  ];
}
function drawBranchingVeins(ctx, size, color, count, seed, alpha) {
  const rng = createSeededRng(seed);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    let x = size * (0.1 + rng() * 0.8);
    let y = rng() * size;
    let angle = rng() * Math.PI * 2;
    const steps = 12 + Math.floor(rng() * 14);
    const width = 1.3 + rng() * 1.2;
    ctx.globalAlpha = alpha * (0.5 + rng() * 0.45);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < steps; s++) {
      angle += (rng() - 0.5) * 0.65;
      const len = 5 + rng() * 7;
      x += Math.cos(angle) * len;
      y += Math.sin(angle) * len;
      ctx.lineWidth = Math.max(0.35, width * (1 - s / steps));
      ctx.lineTo(x, y);
      if (s > 3 && rng() < 0.25) {
        const bx = x;
        const by = y;
        let bAngle = angle + (rng() > 0.5 ? 0.65 : -0.65);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx, by);
        let cx = bx;
        let cy = by;
        for (let b = 0; b < 5; b++) {
          bAngle += (rng() - 0.5) * 0.5;
          cx += Math.cos(bAngle) * 4.5;
          cy += Math.sin(bAngle) * 4.5;
          ctx.lineWidth = Math.max(0.25, width * 0.42 * (1 - b / 5));
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}
function drawScarsAndLacerations(albedoCtx, bumpCtx, roughCtx, size, seed, isFlayed) {
  const rng = createSeededRng(seed + 511);
  const scarCount = isFlayed ? 16 : 9;
  for (let i = 0; i < scarCount; i++) {
    const sx = size * (0.12 + rng() * 0.76);
    const sy = size * (0.08 + rng() * 0.84);
    const angle = rng() * Math.PI * 2;
    const length = 22 + rng() * 54;
    const ex = sx + Math.cos(angle) * length;
    const ey = sy + Math.sin(angle) * length;
    const cx = (sx + ex) * 0.5 + (rng() - 0.5) * 18;
    const cy = (sy + ey) * 0.5 + (rng() - 0.5) * 18;
    albedoCtx.save();
    albedoCtx.strokeStyle = isFlayed ? "rgba(22, 2, 3, 0.92)" : "rgba(58, 7, 9, 0.85)";
    albedoCtx.lineWidth = 2.5 + rng() * 3.2;
    albedoCtx.lineCap = "round";
    albedoCtx.beginPath();
    albedoCtx.moveTo(sx, sy);
    albedoCtx.quadraticCurveTo(cx, cy, ex, ey);
    albedoCtx.stroke();
    for (let d = 0; d < 2; d++) {
      const dx = sx + (ex - sx) * (0.25 + d * 0.45);
      const dy = sy + (ey - sy) * (0.25 + d * 0.45);
      albedoCtx.strokeStyle = "rgba(42, 4, 6, 0.72)";
      albedoCtx.lineWidth = 1.4 + rng() * 1.6;
      albedoCtx.beginPath();
      albedoCtx.moveTo(dx, dy);
      albedoCtx.lineTo(dx + (rng() - 0.5) * 4, dy + 14 + rng() * 26);
      albedoCtx.stroke();
    }
    albedoCtx.strokeStyle = isFlayed ? "rgba(155, 82, 74, 0.52)" : "rgba(140, 124, 115, 0.34)";
    albedoCtx.lineWidth = 1;
    albedoCtx.beginPath();
    albedoCtx.moveTo(sx + 1.4, sy + 1.4);
    albedoCtx.quadraticCurveTo(cx + 1.4, cy + 1.4, ex + 1.4, ey + 1.4);
    albedoCtx.stroke();
    albedoCtx.restore();
    bumpCtx.save();
    bumpCtx.strokeStyle = "rgba(24, 24, 24, 0.82)";
    bumpCtx.lineWidth = 2.8;
    bumpCtx.lineCap = "round";
    bumpCtx.beginPath();
    bumpCtx.moveTo(sx, sy);
    bumpCtx.quadraticCurveTo(cx, cy, ex, ey);
    bumpCtx.stroke();
    bumpCtx.restore();
    roughCtx.save();
    roughCtx.strokeStyle = "rgba(30, 30, 30, 0.85)";
    roughCtx.lineWidth = 3.5;
    roughCtx.lineCap = "round";
    roughCtx.beginPath();
    roughCtx.moveTo(sx, sy);
    roughCtx.quadraticCurveTo(cx, cy, ex, ey);
    roughCtx.stroke();
    roughCtx.restore();
  }
}
function createCharacterTextures(archetype, seed, maxAnisotropy) {
  const spec = ARCHETYPE_SPECS[archetype];
  const size = 512;
  const skinAlbedoCanvas = document.createElement("canvas");
  const skinBumpCanvas = document.createElement("canvas");
  const skinRoughCanvas = document.createElement("canvas");
  skinAlbedoCanvas.width = skinBumpCanvas.width = skinRoughCanvas.width = size;
  skinAlbedoCanvas.height = skinBumpCanvas.height = skinRoughCanvas.height = size;
  const aCtx = skinAlbedoCanvas.getContext("2d");
  const bCtx = skinBumpCanvas.getContext("2d");
  const rCtx = skinRoughCanvas.getContext("2d");
  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const baseRgb = hexToRgb(spec.baseColorHex);
  const bruiseRgb = hexToRgb(spec.bruiseColorHex);
  const veinRgb = hexToRgb(spec.veinColorHex);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      const macro = tileableFbmX(u, v, 5.5, seed, 4);
      const lividity = tileableFbmX(u, v, 9, seed + 23, 3);
      const pores = tileableFbmX(u, v, 36, seed + 109, 2);
      const striae = archetype === "flayed" ? Math.abs(Math.sin(v * 70 + macro * 5)) * 0.55 : tileableFbmX(u, v, 14, seed + 307, 3);
      let rgb = mixRgb(baseRgb, bruiseRgb, Math.pow(lividity, 1.25) * 0.72);
      if (archetype === "flayed") {
        rgb = mixRgb(rgb, [145, 62, 54], striae * 0.45);
      } else {
        rgb = mixRgb(rgb, veinRgb, Math.max(0, macro - 0.56) * 1.1);
      }
      const poreShade = (pores - 0.5) * 22;
      aImg.data[idx] = Math.max(0, Math.min(255, rgb[0] + poreShade));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, rgb[1] + poreShade));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, rgb[2] + poreShade));
      aImg.data[idx + 3] = 255;
      const bumpVal = Math.max(
        0,
        Math.min(255, Math.round(128 + (pores - 0.5) * 90 + (striae - 0.5) * 65))
      );
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bumpVal;
      bImg.data[idx + 3] = 255;
      const roughBase = archetype === "flayed" ? 72 : 148;
      const roughVal = Math.max(
        28,
        Math.min(230, Math.round(roughBase + (lividity - 0.5) * 80 - striae * 28))
      );
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  drawBranchingVeins(
    aCtx,
    size,
    spec.veinColorHex,
    archetype === "flayed" ? 38 : 26,
    seed + 77,
    archetype === "flayed" ? 0.62 : 0.42
  );
  drawScarsAndLacerations(aCtx, bCtx, rCtx, size, seed, archetype === "flayed");
  const boneSize = 256;
  const boneAlbedoCanvas = document.createElement("canvas");
  const boneBumpCanvas = document.createElement("canvas");
  boneAlbedoCanvas.width = boneBumpCanvas.width = boneSize;
  boneAlbedoCanvas.height = boneBumpCanvas.height = boneSize;
  const baCtx = boneAlbedoCanvas.getContext("2d");
  const bbCtx = boneBumpCanvas.getContext("2d");
  const baImg = baCtx.createImageData(boneSize, boneSize);
  const bbImg = bbCtx.createImageData(boneSize, boneSize);
  const boneRgb = hexToRgb(spec.boneColorHex);
  for (let y = 0; y < boneSize; y++) {
    const v = y / boneSize;
    for (let x = 0; x < boneSize; x++) {
      const u = x / boneSize;
      const idx = (y * boneSize + x) * 4;
      const grain = tileableFbmX(u, v, 8, seed + 401, 3);
      const pit = tileableFbmX(u, v, 24, seed + 499, 2);
      const stain = Math.max(0, grain - 0.4) * 0.72;
      const rgb = mixRgb(boneRgb, [42, 30, 21], stain);
      baImg.data[idx] = rgb[0];
      baImg.data[idx + 1] = rgb[1];
      baImg.data[idx + 2] = rgb[2];
      baImg.data[idx + 3] = 255;
      const bVal = Math.max(
        0,
        Math.min(255, Math.round(128 + (pit - 0.5) * 105 + (grain - 0.5) * 55))
      );
      bbImg.data[idx] = bbImg.data[idx + 1] = bbImg.data[idx + 2] = bVal;
      bbImg.data[idx + 3] = 255;
    }
  }
  baCtx.putImageData(baImg, 0, 0);
  bbCtx.putImageData(bbImg, 0, 0);
  const eyeSize = 256;
  const eyeCanvas = document.createElement("canvas");
  eyeCanvas.width = eyeCanvas.height = eyeSize;
  const eCtx = eyeCanvas.getContext("2d");
  eCtx.fillStyle = spec.eyeScleraHex;
  eCtx.fillRect(0, 0, eyeSize, eyeSize);
  drawBranchingVeins(eCtx, eyeSize, "#4a0606", 44, seed + 888, 0.85);
  const cx = eyeSize / 2;
  const cy = eyeSize / 2;
  const irisGrad = eCtx.createRadialGradient(cx, cy, 1, cx, cy, 24);
  irisGrad.addColorStop(0, "#000000");
  irisGrad.addColorStop(0.18, "#020101");
  irisGrad.addColorStop(0.24, "#b8a99e");
  irisGrad.addColorStop(0.58, "#54463e");
  irisGrad.addColorStop(0.84, "#1c0505");
  irisGrad.addColorStop(1, "rgba(42, 6, 6, 0)");
  eCtx.fillStyle = irisGrad;
  eCtx.beginPath();
  eCtx.arc(cx, cy, 26, 0, Math.PI * 2);
  eCtx.fill();
  eCtx.fillStyle = "#000000";
  eCtx.beginPath();
  eCtx.arc(cx, cy, 3.8, 0, Math.PI * 2);
  eCtx.fill();
  const shroudCanvas = document.createElement("canvas");
  shroudCanvas.width = shroudCanvas.height = 256;
  const sCtx = shroudCanvas.getContext("2d");
  const sImg = sCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 256;
    for (let x = 0; x < 256; x++) {
      const idx = (y * 256 + x) * 4;
      const weave = x % 4 === 0 || y % 4 === 0 ? 12 : 0;
      const grime = fbm2D2(x / 30, y / 30, seed + 613, 3);
      const hemStain = (1 - v) * 14;
      const base = Math.max(10, 22 + grime * 28 - weave * 0.4 - hemStain);
      sImg.data[idx] = base + 3;
      sImg.data[idx + 1] = base + 2;
      sImg.data[idx + 2] = base;
      sImg.data[idx + 3] = 255;
    }
  }
  sCtx.putImageData(sImg, 0, 0);
  const configureMap = (canvas, isColor, repeat = 1) => {
    const tex = new THREE17.CanvasTexture(canvas);
    tex.wrapS = THREE17.RepeatWrapping;
    tex.wrapT = THREE17.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = Math.min(8, maxAnisotropy);
    if (isColor) {
      tex.colorSpace = THREE17.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  };
  const skinAlbedo = configureMap(skinAlbedoCanvas, true, 1);
  const skinBump = configureMap(skinBumpCanvas, false, 1);
  const skinRoughness = configureMap(skinRoughCanvas, false, 1);
  const boneAlbedo = configureMap(boneAlbedoCanvas, true, 2);
  const boneBump = configureMap(boneBumpCanvas, false, 2);
  const eyeAlbedo = new THREE17.CanvasTexture(eyeCanvas);
  eyeAlbedo.colorSpace = THREE17.SRGBColorSpace;
  eyeAlbedo.anisotropy = Math.min(8, maxAnisotropy);
  eyeAlbedo.needsUpdate = true;
  const shroudAlbedo = configureMap(shroudCanvas, true, 2);
  const pcbSize = 256;
  const pcbCanvas = document.createElement("canvas");
  const pcbBumpCanvas = document.createElement("canvas");
  pcbCanvas.width = pcbBumpCanvas.width = pcbSize;
  pcbCanvas.height = pcbBumpCanvas.height = pcbSize;
  const pCtx = pcbCanvas.getContext("2d");
  const pbCtx = pcbBumpCanvas.getContext("2d");
  pCtx.fillStyle = archetype === "flayed" ? "#1c0a0a" : archetype === "mire" ? "#0b0e0d" : "#081b12";
  pCtx.fillRect(0, 0, pcbSize, pcbSize);
  pbCtx.fillStyle = "#606060";
  pbCtx.fillRect(0, 0, pcbSize, pcbSize);
  const pcbRng = createSeededRng(seed + 909);
  pCtx.strokeStyle = archetype === "mire" ? "#6c5a37" : "#287a4a";
  pbCtx.strokeStyle = "#9a9a9a";
  pCtx.lineWidth = 2;
  pbCtx.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    let x = Math.floor(pcbRng() * 16) * 16 + 8;
    let y = Math.floor(pcbRng() * 16) * 16 + 8;
    pCtx.beginPath();
    pbCtx.beginPath();
    pCtx.moveTo(x, y);
    pbCtx.moveTo(x, y);
    const segs = 3 + Math.floor(pcbRng() * 4);
    for (let s = 0; s < segs; s++) {
      const dx = (Math.floor(pcbRng() * 3) - 1) * 24;
      const dy = (Math.floor(pcbRng() * 3) - 1) * 24;
      x = Math.max(8, Math.min(pcbSize - 8, x + dx));
      y = Math.max(8, Math.min(pcbSize - 8, y + dy));
      pCtx.lineTo(x, y);
      pbCtx.lineTo(x, y);
    }
    pCtx.stroke();
    pbCtx.stroke();
    pCtx.fillStyle = "#c89e47";
    pCtx.beginPath();
    pCtx.arc(x, y, 3, 0, Math.PI * 2);
    pCtx.fill();
    pbCtx.fillStyle = "#d8d8d8";
    pbCtx.beginPath();
    pbCtx.arc(x, y, 3, 0, Math.PI * 2);
    pbCtx.fill();
  }
  pCtx.strokeStyle = "rgba(210, 215, 205, 0.45)";
  pCtx.lineWidth = 1.2;
  pCtx.strokeRect(20, 22, 64, 40);
  pCtx.strokeRect(148, 134, 78, 52);
  pCtx.fillStyle = "rgba(235, 235, 225, 0.72)";
  pCtx.font = "bold 13px monospace";
  pCtx.fillText("BUG_0x00", 24, 46);
  pCtx.fillText("SYS_ERR", 156, 164);
  const screenCanvas = document.createElement("canvas");
  screenCanvas.width = screenCanvas.height = 256;
  const gCtx = screenCanvas.getContext("2d");
  gCtx.fillStyle = "#05080a";
  gCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    gCtx.fillStyle = y % 16 === 0 ? "rgba(220, 38, 38, 0.32)" : "rgba(20, 184, 166, 0.14)";
    gCtx.fillRect(0, y, 256, 2);
  }
  gCtx.fillStyle = "#ef4444";
  gCtx.font = "bold 28px monospace";
  gCtx.fillText("FATAL", 24, 92);
  gCtx.fillStyle = "#2dd4bf";
  gCtx.font = "bold 34px monospace";
  gCtx.fillText("BUG://", 24, 138);
  gCtx.fillStyle = "#fca5a5";
  gCtx.font = "bold 18px monospace";
  gCtx.fillText("0xDEAD_CORE", 24, 174);
  gCtx.strokeStyle = "#000000";
  gCtx.lineWidth = 3;
  gCtx.beginPath();
  gCtx.moveTo(190, 20);
  gCtx.lineTo(130, 118);
  gCtx.lineTo(165, 220);
  gCtx.moveTo(130, 118);
  gCtx.lineTo(35, 165);
  gCtx.stroke();
  const pcbAlbedo = configureMap(pcbCanvas, true, 1);
  const pcbBump = configureMap(pcbBumpCanvas, false, 1);
  const glitchScreen = configureMap(screenCanvas, true, 1);
  return {
    skinAlbedo,
    skinBump,
    skinRoughness,
    boneAlbedo,
    boneBump,
    eyeAlbedo,
    shroudAlbedo,
    pcbAlbedo,
    pcbBump,
    glitchScreen,
    dispose: () => {
      skinAlbedo.dispose();
      skinBump.dispose();
      skinRoughness.dispose();
      boneAlbedo.dispose();
      boneBump.dispose();
      eyeAlbedo.dispose();
      shroudAlbedo.dispose();
      pcbAlbedo.dispose();
      pcbBump.dispose();
      glitchScreen.dispose();
    }
  };
}

// src/character/sculptor.ts
function setUniformVertexColor(geo, r = 1, g = 1, b = 1) {
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geo.setAttribute("color", new THREE18.BufferAttribute(colors, 3));
}
function smoothstep01(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
function sculptCraniumGeometry(seed, asymmetry) {
  const geo = new THREE18.SphereGeometry(0.138, 44, 36);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const rng = createSeededRng(seed + 11);
  const dentSide = rng() > 0.5 ? 1 : -1;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    if (y > 0) {
      y *= 1.28;
      x *= 0.88 - Math.min(0.24, y * 0.42);
    } else {
      y *= 0.62;
    }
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
    const eyeY = 0.026;
    const eyeX = 0.045;
    const faceMask = smoothstep01(-0.01, 0.05, z);
    for (const side of [-1, 1]) {
      const dx = x - side * eyeX;
      const dy = y - eyeY;
      if (faceMask > 0.01) {
        const d2 = dx * dx + dy * dy * 1.45;
        const socket = Math.exp(-d2 / 135e-5) * faceMask;
        z -= socket * 0.078;
        aoR *= 1 - socket * 0.92;
        aoG *= 1 - socket * 0.94;
        aoB *= 1 - socket * 0.94;
        const browSlant = eyeY + 0.036 + Math.abs(x) * 0.24;
        const browDy = y - browSlant;
        const brow = Math.exp(-(dx * dx * 0.72 + browDy * browDy * 3.4) / 85e-5) * faceMask;
        z += brow * 0.032;
      }
    }
    if (faceMask > 0.01) {
      const cheekDist = Math.abs(Math.abs(x) - 0.064);
      const zygoma = Math.exp(-(cheekDist * cheekDist * 1.5 + (y + 2e-3) ** 2 * 4.2) / 11e-4) * faceMask;
      x += Math.sign(x) * zygoma * 0.02;
      z += zygoma * 0.018;
      const hollow = Math.exp(-(cheekDist * cheekDist * 1.3 + (y + 0.042) ** 2 * 2.5) / 15e-4) * faceMask;
      x -= Math.sign(x) * hollow * 0.024;
      z -= hollow * 0.022;
      aoR *= 1 - hollow * 0.45;
      aoG *= 1 - hollow * 0.58;
      aoB *= 1 - hollow * 0.58;
    }
    if (z > 0.03 && Math.abs(x) < 0.025) {
      const nasalBridge = Math.exp(-(x * x / 18e-5 + (y - 0.02) ** 2 / 75e-5));
      z += nasalBridge * 0.014;
      const nasalCavity = Math.exp(-(x * x / 18e-5 + (y + 0.016) ** 2 / 5e-4));
      z -= nasalCavity * 0.048;
      aoR *= 1 - nasalCavity * 0.9;
      aoG *= 1 - nasalCavity * 0.94;
      aoB *= 1 - nasalCavity * 0.94;
    }
    if (faceMask > 0.05 && y < -0.01 && y > -0.085) {
      const smileTargetY = -0.058 + x * x * 10.5;
      const gashDist = Math.abs(y - smileTargetY);
      const gashMask = Math.exp(-(gashDist * gashDist) / 28e-5) * (Math.abs(x) < 0.088 ? 1 : 0) * faceMask;
      z -= gashMask * 0.018;
      aoR *= 1 - gashMask * 0.25;
      aoG *= 1 - gashMask * 0.88;
      aoB *= 1 - gashMask * 0.88;
    }
    if (z > 0.03 && y < -0.035 && y > -0.088 && Math.abs(x) < 0.058) {
      const mouthPull = Math.exp(-(x * x / 16e-4 + (y + 0.058) ** 2 / 7e-4));
      z += mouthPull * 0.032;
      if (y < -0.062) {
        const palate = Math.min(1, (-y - 0.062) / 0.022);
        aoR *= 1 - palate * 0.82;
        aoG *= 1 - palate * 0.92;
        aoB *= 1 - palate * 0.92;
      }
    }
    const traumaDist = (x - dentSide * 0.06) ** 2 + (y - 0.072) ** 2 + (z - 0.015) ** 2;
    const dent = Math.exp(-traumaDist / 24e-4) * (8e-3 + asymmetry * 0.016);
    x -= dentSide * dent;
    y -= dent * 0.6;
    pos.setXYZ(i, x, y, z);
    colors[i * 3] = Math.max(0.03, Math.min(1, aoR));
    colors[i * 3 + 1] = Math.max(0.02, Math.min(1, aoG));
    colors[i * 3 + 2] = Math.max(0.02, Math.min(1, aoB));
  }
  geo.setAttribute("color", new THREE18.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}
function sculptTorsoSheathGeometry(height, emaciation, asymmetry, seed) {
  const geo = new THREE18.CylinderGeometry(0.164, 0.118, height, 36, 32, false);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const rng = createSeededRng(seed + 31);
  const twistDir = rng() > 0.5 ? 1 : -1;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const ny = (y + height * 0.5) / height;
    let capTaper = 1;
    if (ny > 0.8) {
      const topT = (ny - 0.8) / 0.2;
      capTaper = 1 - Math.pow(topT, 1.45) * 0.68;
      y += Math.pow(topT, 1.6) * 0.035;
    } else if (ny < 0.14) {
      const botT = (0.14 - ny) / 0.14;
      capTaper = 1 - Math.pow(botT, 1.5) * 0.45;
    }
    const waistPinch = Math.exp(-((ny - 0.34) ** 2) / 0.055);
    const chestExpand = Math.exp(-((ny - 0.72) ** 2) / 0.045);
    const scaleX = (1 - waistPinch * (0.3 + emaciation * 0.22) + chestExpand * 0.26) * capTaper;
    const scaleZ = (0.7 - waistPinch * (0.24 + emaciation * 0.18) + chestExpand * 0.08) * capTaper;
    x *= scaleX;
    z *= scaleZ;
    let aoR = 0.92;
    let aoG = 0.88;
    let aoB = 0.86;
    if (ny > 0.28 && ny < 0.82) {
      const ribWave = Math.sin(ny * Math.PI * 13);
      const radialFront = z > -0.02 ? 1 : 0.25;
      const hollow = Math.max(0, -ribWave) * (0.01 + emaciation * 0.025) * radialFront;
      const dist = Math.hypot(x, z) || 1;
      x -= x / dist * hollow;
      z -= z / dist * hollow;
      aoR -= hollow * 6;
      aoG -= hollow * 11;
      aoB -= hollow * 11;
    }
    if (z > 0.03 && ny > 0.38 && ny < 0.78 && Math.abs(x) < 0.09) {
      const cavity = Math.exp(-(x * x / 32e-4 + (ny - 0.58) ** 2 / 0.026));
      z -= cavity * 0.048;
      aoR *= 1 - cavity * 0.42;
      aoG *= 1 - cavity * 0.88;
      aoB *= 1 - cavity * 0.88;
    }
    if (z > 0.02 && ny > 0.18 && ny < 0.48) {
      const gutHollow = Math.exp(-(x * x / 8e-3 + (ny - 0.34) ** 2 / 0.022));
      z -= gutHollow * (0.024 + emaciation * 0.035);
      aoR *= 1 - gutHollow * 0.4;
      aoG *= 1 - gutHollow * 0.55;
      aoB *= 1 - gutHollow * 0.55;
    }
    z += Math.sin(ny * Math.PI) * (0.025 + emaciation * 0.03);
    x += twistDir * Math.sin(ny * Math.PI) * asymmetry * 0.02;
    pos.setXYZ(i, x, y, z);
    colors[i * 3] = Math.max(0.12, Math.min(1, aoR));
    colors[i * 3 + 1] = Math.max(0.04, Math.min(1, aoG));
    colors[i * 3 + 2] = Math.max(0.04, Math.min(1, aoB));
  }
  geo.setAttribute("color", new THREE18.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.rotateY(Math.PI);
  return geo;
}
function sculptGauntLimbGeometry(topR, botR, length, emaciation, seed) {
  const geo = new THREE18.CylinderGeometry(topR, botR, length, 20, 18, false);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const rng = createSeededRng(seed);
  const phase = rng() * Math.PI * 2;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const t = (y + length * 0.5) / length;
    let endRound = 1;
    if (t > 0.9) {
      endRound = 1 - Math.pow((t - 0.9) / 0.1, 1.8) * 0.35;
    } else if (t < 0.1) {
      endRound = 1 - Math.pow((0.1 - t) / 0.1, 1.8) * 0.35;
    }
    const shaftPinch = Math.sin(t * Math.PI);
    const pinch = (1 - shaftPinch * (0.2 + emaciation * 0.24)) * endRound;
    const angle = Math.atan2(z, x);
    const tendon = Math.sin(angle * 3 + phase) * 4e-3 * (0.5 + emaciation * 0.75);
    x = x * pinch + Math.cos(angle) * tendon;
    z = z * pinch + Math.sin(angle) * tendon;
    pos.setXYZ(i, x, y, z);
    const jointShade = 0.65 + shaftPinch * 0.32;
    const distalBlood = t < 0.22 ? (0.22 - t) * 1.4 : 0;
    colors[i * 3] = Math.max(0.25, jointShade);
    colors[i * 3 + 1] = Math.max(0.08, jointShade * (1 - distalBlood * 0.65));
    colors[i * 3 + 2] = Math.max(0.08, jointShade * (1 - distalBlood * 0.65));
  }
  geo.setAttribute("color", new THREE18.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.rotateY(Math.PI);
  return geo;
}
function createMandibleGeometry() {
  const curve = new THREE18.CatmullRomCurve3([
    new THREE18.Vector3(-0.064, 0.016, -0.012),
    new THREE18.Vector3(-0.056, -0.045, 0.028),
    new THREE18.Vector3(-0.034, -0.074, 0.082),
    new THREE18.Vector3(0, -0.084, 0.106),
    new THREE18.Vector3(0.034, -0.074, 0.082),
    new THREE18.Vector3(0.056, -0.045, 0.028),
    new THREE18.Vector3(0.064, 0.016, -0.012)
  ]);
  const geo = new THREE18.TubeGeometry(curve, 26, 0.017, 10, false);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    if (z > 0.075 && y < -0.05) {
      y -= 0.016 * Math.exp(-(x * x / 9e-4));
    }
    pos.setXYZ(i, x, y, z);
    const shade = z < 0.04 ? 0.45 : 0.82;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade * 0.36;
    colors[i * 3 + 2] = shade * 0.36;
  }
  geo.setAttribute("color", new THREE18.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}
function createTatteredRagStrip(width, height, seed, mat) {
  const geo = new THREE18.PlaneGeometry(width, height, 6, 14);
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
  const mesh = new THREE18.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
function countGroupTriangles(root) {
  let tris = 0;
  root.traverse((obj) => {
    if (obj.isMesh) {
      const mesh = obj;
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
function buildHorrorCharacter(dna, maxAnisotropy, isSoftwareGl) {
  const metrics = computeAnatomyMetrics(dna);
  const spec = ARCHETYPE_SPECS[dna.archetype];
  const rng = createSeededRng(dna.seed);
  const textures = createCharacterTextures(
    dna.archetype,
    dna.seed,
    maxAnisotropy
  );
  const geometriesToDispose = [];
  const materialsToDispose = [];
  const trackGeo = (g) => {
    if (!g.attributes.color) {
      setUniformVertexColor(g, 1, 1, 1);
    }
    geometriesToDispose.push(g);
    return g;
  };
  const trackMat = (m) => {
    materialsToDispose.push(m);
    return m;
  };
  const wetness = clamp01(dna.wetness);
  const fleshMat = trackMat(
    new THREE18.MeshPhysicalMaterial({
      color: 16777215,
      vertexColors: true,
      map: textures.skinAlbedo,
      bumpMap: textures.skinBump,
      bumpScale: 0.016,
      roughnessMap: textures.skinRoughness,
      roughness: Math.max(0.32, spec.baseRoughness - wetness * 0.18),
      metalness: 0.02,
      clearcoat: Math.min(0.65, spec.clearcoatBase * 0.35 + wetness * 0.28),
      clearcoatRoughness: 0.24 + (1 - wetness) * 0.25,
      envMapIntensity: 0.18
    })
  );
  const boneMat = trackMat(
    new THREE18.MeshStandardMaterial({
      color: 16777215,
      map: textures.boneAlbedo,
      bumpMap: textures.boneBump,
      bumpScale: 0.012,
      roughness: 0.64 - wetness * 0.14,
      metalness: 0.04,
      envMapIntensity: 0.3
    })
  );
  const sinewMat = trackMat(
    new THREE18.MeshPhysicalMaterial({
      color: dna.archetype === "mire" ? 3544084 : 5376266,
      roughness: 0.18,
      metalness: 0.03,
      clearcoat: 0.95,
      clearcoatRoughness: 0.06,
      envMapIntensity: 0.65
    })
  );
  const clawMat = trackMat(
    new THREE18.MeshStandardMaterial({
      color: 1705992,
      roughness: 0.24,
      metalness: 0.16,
      envMapIntensity: 0.55
    })
  );
  const ironMat = trackMat(
    new THREE18.MeshStandardMaterial({
      color: 3877412,
      roughness: 0.44,
      metalness: 0.82,
      envMapIntensity: 0.8
    })
  );
  const eyeMat = trackMat(
    new THREE18.MeshPhysicalMaterial({
      color: 16777215,
      map: textures.eyeAlbedo,
      roughness: 0.05,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      emissive: new THREE18.Color(spec.eyeEmissiveHex),
      emissiveIntensity: spec.eyeEmissiveIntensity,
      envMapIntensity: 1
    })
  );
  const innerMouthMat = trackMat(
    new THREE18.MeshStandardMaterial({
      color: 1180163,
      roughness: 0.18,
      metalness: 0
    })
  );
  const shroudMat = trackMat(
    new THREE18.MeshStandardMaterial({
      color: 16777215,
      map: textures.shroudAlbedo,
      roughness: 0.92,
      metalness: 0,
      side: THREE18.DoubleSide
    })
  );
  const pcbMat = trackMat(
    new THREE18.MeshStandardMaterial({
      color: 16777215,
      map: textures.pcbAlbedo,
      bumpMap: textures.pcbBump,
      bumpScale: 8e-3,
      roughness: 0.42,
      metalness: 0.18,
      envMapIntensity: 0.55
    })
  );
  const copperMat = trackMat(
    new THREE18.MeshStandardMaterial({
      color: 11559220,
      roughness: 0.3,
      metalness: 0.88,
      envMapIntensity: 0.85
    })
  );
  const goldPinMat = trackMat(
    new THREE18.MeshStandardMaterial({
      color: 13935679,
      roughness: 0.24,
      metalness: 0.92,
      envMapIntensity: 0.95
    })
  );
  const heatsinkMat = trackMat(
    new THREE18.MeshStandardMaterial({
      color: 1777444,
      roughness: 0.36,
      metalness: 0.82,
      envMapIntensity: 0.7
    })
  );
  const siliconMat = trackMat(
    new THREE18.MeshStandardMaterial({
      color: 1053206,
      roughness: 0.48,
      metalness: 0.16,
      envMapIntensity: 0.4
    })
  );
  const cableBlackMat = trackMat(
    new THREE18.MeshStandardMaterial({
      color: 1447964,
      roughness: 0.58,
      metalness: 0.08
    })
  );
  const cableRedMat = trackMat(
    new THREE18.MeshStandardMaterial({
      color: 7213072,
      roughness: 0.46,
      metalness: 0.06
    })
  );
  const ledMat = trackMat(
    new THREE18.MeshStandardMaterial({
      color: 15680580,
      emissive: new THREE18.Color(14427686),
      emissiveIntensity: 1.75,
      roughness: 0.18,
      metalness: 0
    })
  );
  const screenMat = trackMat(
    new THREE18.MeshStandardMaterial({
      color: 16777215,
      map: textures.glitchScreen,
      emissive: new THREE18.Color(16777215),
      emissiveMap: textures.glitchScreen,
      emissiveIntensity: 0.75,
      roughness: 0.16,
      metalness: 0.1
    })
  );
  const root = new THREE18.Group();
  root.name = "BUG_HorrorCharacter";
  const makeShadowed = (mesh, cast = true) => {
    mesh.castShadow = !isSoftwareGl && cast;
    mesh.receiveShadow = !isSoftwareGl;
    return mesh;
  };
  const basePelvisY = metrics.thighLength + metrics.shinLength + 0.07;
  const pelvisPivot = new THREE18.Group();
  pelvisPivot.name = "Pelvis";
  pelvisPivot.position.set(0, basePelvisY, 0);
  root.add(pelvisPivot);
  const pelvisGeo = trackGeo(new THREE18.SphereGeometry(0.118, 22, 16));
  const pelvisMesh = makeShadowed(new THREE18.Mesh(pelvisGeo, fleshMat));
  pelvisMesh.scale.set(1.16, 0.86, 0.78);
  pelvisPivot.add(pelvisMesh);
  for (const side of [-1, 1]) {
    const crestGeo = trackGeo(new THREE18.TorusGeometry(0.068, 0.015, 8, 14, Math.PI * 0.72));
    const crest = makeShadowed(new THREE18.Mesh(crestGeo, boneMat));
    crest.position.set(side * 0.072, 0.032, 0.01);
    crest.rotation.set(Math.PI * 0.48, side * 0.45, side * 0.55);
    pelvisPivot.add(crest);
  }
  const spineLowerPivot = new THREE18.Group();
  spineLowerPivot.name = "SpineLower";
  spineLowerPivot.position.set(0, 0.04, 0);
  pelvisPivot.add(spineLowerPivot);
  const torsoHeight = metrics.torsoHeight;
  const torsoSheath = makeShadowed(
    new THREE18.Mesh(
      trackGeo(
        sculptTorsoSheathGeometry(torsoHeight, dna.emaciation, dna.asymmetry, dna.seed)
      ),
      fleshMat
    )
  );
  torsoSheath.position.set(0, torsoHeight * 0.48, 0.01);
  spineLowerPivot.add(torsoSheath);
  const visceraGeo = trackGeo(new THREE18.SphereGeometry(0.072, 16, 12));
  const viscera = makeShadowed(new THREE18.Mesh(visceraGeo, sinewMat));
  viscera.scale.set(1.02, 1.4, 0.72);
  viscera.position.set(0, torsoHeight * 0.56, 0.022);
  spineLowerPivot.add(viscera);
  const moboGeo = trackGeo(new THREE18.BoxGeometry(0.118, 0.148, 0.014));
  const moboMesh = makeShadowed(new THREE18.Mesh(moboGeo, pcbMat));
  moboMesh.position.set(-4e-3, torsoHeight * 0.59, 0.064);
  moboMesh.rotation.set(-0.06, 0.04, -0.05);
  spineLowerPivot.add(moboMesh);
  const screenBezel = makeShadowed(
    new THREE18.Mesh(trackGeo(new THREE18.BoxGeometry(0.068, 0.05, 0.012)), heatsinkMat)
  );
  screenBezel.position.set(0.036, torsoHeight * 0.72, 0.092);
  screenBezel.rotation.set(-0.14, 0.24, -0.1);
  spineLowerPivot.add(screenBezel);
  const screenFace = new THREE18.Mesh(trackGeo(new THREE18.PlaneGeometry(0.06, 0.042)), screenMat);
  screenFace.position.set(0, 0, 7e-3);
  screenBezel.add(screenFace);
  const fanHousing = new THREE18.Group();
  fanHousing.position.set(-0.016, torsoHeight * 0.55, 0.088);
  fanHousing.rotation.set(-0.08, -0.05, 0.08);
  spineLowerPivot.add(fanHousing);
  const fanRing = makeShadowed(
    new THREE18.Mesh(trackGeo(new THREE18.TorusGeometry(0.038, 5e-3, 8, 20)), heatsinkMat)
  );
  fanHousing.add(fanRing);
  const ledDot = new THREE18.Mesh(trackGeo(new THREE18.SphereGeometry(65e-4, 8, 8)), ledMat);
  ledDot.position.set(0.028, 0.03, 4e-3);
  fanHousing.add(ledDot);
  const fanHubPivot = new THREE18.Group();
  fanHubPivot.name = "ChestCoolingFanHub";
  fanHousing.add(fanHubPivot);
  const fanCenter = makeShadowed(
    new THREE18.Mesh(trackGeo(new THREE18.CylinderGeometry(0.011, 0.011, 0.012, 12)), siliconMat)
  );
  fanCenter.rotation.x = Math.PI * 0.5;
  fanHubPivot.add(fanCenter);
  const bladeGeo = trackGeo(new THREE18.BoxGeometry(9e-3, 0.026, 25e-4));
  for (let b = 0; b < 7; b++) {
    const angle = b / 7 * Math.PI * 2;
    const bladeHolder = new THREE18.Group();
    bladeHolder.rotation.z = angle;
    const blade = makeShadowed(new THREE18.Mesh(bladeGeo, siliconMat));
    blade.position.set(0, 0.02, 0);
    blade.rotation.y = 0.48;
    bladeHolder.add(blade);
    fanHubPivot.add(bladeHolder);
  }
  const ribbonCurve = new THREE18.CatmullRomCurve3([
    new THREE18.Vector3(-0.055, torsoHeight * 0.25, 0.058),
    new THREE18.Vector3(-0.082, torsoHeight * 0.42, 0.088),
    new THREE18.Vector3(-0.042, torsoHeight * 0.62, 0.082)
  ]);
  const ribbonGeo = trackGeo(new THREE18.TubeGeometry(ribbonCurve, 14, 0.012, 4, false));
  ribbonGeo.scale(1, 1, 0.35);
  const ribbonMesh = makeShadowed(new THREE18.Mesh(ribbonGeo, cableBlackMat));
  spineLowerPivot.add(ribbonMesh);
  for (const side of [-1, 1]) {
    const pipeCurve = new THREE18.CatmullRomCurve3([
      new THREE18.Vector3(side * 0.015, torsoHeight * 0.62, 0.048),
      new THREE18.Vector3(side * 0.095, torsoHeight * 0.68, 0.012),
      new THREE18.Vector3(side * 0.065, torsoHeight * 0.78, -0.075)
    ]);
    const pipeMesh = makeShadowed(
      new THREE18.Mesh(trackGeo(new THREE18.TubeGeometry(pipeCurve, 12, 45e-4, 6, false)), copperMat)
    );
    spineLowerPivot.add(pipeMesh);
  }
  const vertebraCount = 11;
  const vertebraGeo = trackGeo(new THREE18.CylinderGeometry(0.023, 0.026, 0.032, 10));
  const spinousGeo = trackGeo(new THREE18.ConeGeometry(0.012, 0.076, 6));
  spinousGeo.rotateX(-Math.PI * 0.55);
  const finGeo = trackGeo(new THREE18.BoxGeometry(0.068, 4e-3, 0.042));
  const capBodyGeo = trackGeo(new THREE18.CylinderGeometry(85e-4, 85e-4, 0.028, 10));
  capBodyGeo.rotateX(Math.PI * 0.5);
  for (let v = 0; v < vertebraCount; v++) {
    const t = v / (vertebraCount - 1);
    const vy = 0.04 + t * (torsoHeight * 0.9);
    const vz = -0.078 + Math.sin(t * Math.PI) * -0.024;
    const vx = Math.sin(t * Math.PI) * metrics.shoulderAsymmetryRad * 0.08;
    const disc = makeShadowed(new THREE18.Mesh(vertebraGeo, boneMat));
    disc.position.set(vx, vy, vz);
    spineLowerPivot.add(disc);
    if (v % 2 === 1 && v >= 3) {
      const fin = makeShadowed(new THREE18.Mesh(finGeo, heatsinkMat));
      fin.position.set(vx, vy, vz - 0.03);
      fin.rotation.z = (v % 4 === 1 ? 1 : -1) * 0.14;
      spineLowerPivot.add(fin);
    } else {
      const spike = makeShadowed(new THREE18.Mesh(spinousGeo, boneMat));
      spike.position.set(vx, vy, vz - 0.038);
      spineLowerPivot.add(spike);
    }
    if (v === 4 || v === 7) {
      const cap = makeShadowed(new THREE18.Mesh(capBodyGeo, siliconMat));
      cap.position.set(vx + (v === 4 ? 0.036 : -0.034), vy, vz - 0.022);
      spineLowerPivot.add(cap);
    }
  }
  const ribPairs = 7;
  for (let r = 0; r < ribPairs; r++) {
    const rt = r / (ribPairs - 1);
    const ry = torsoHeight * (0.42 + rt * 0.42);
    const ribWidth = 0.118 + Math.sin(rt * Math.PI * 0.85) * 0.052;
    const ribDepth = 0.095 + Math.sin(rt * Math.PI * 0.85) * 0.025;
    const ribRadius = 0.01 + (1 - Math.abs(rt - 0.5)) * 4e-3;
    for (const side of [-1, 1]) {
      const splayed = r >= 1 && r <= 4;
      const fractured = r === 2 && side === 1 || r === 4 && side === -1;
      const pts = [
        new THREE18.Vector3(side * 0.018, ry, -0.085),
        new THREE18.Vector3(side * ribWidth * 0.85, ry - 0.01, -0.03),
        new THREE18.Vector3(side * ribWidth, ry - 0.025, 0.042),
        new THREE18.Vector3(
          side * (splayed ? 0.076 : fractured ? 0.058 : 0.028),
          ry - (fractured ? 0.018 : 0.032),
          ribDepth * (fractured ? 1.15 : 0.94)
        )
      ];
      const curve = new THREE18.CatmullRomCurve3(pts);
      const ribGeo = trackGeo(new THREE18.TubeGeometry(curve, 14, ribRadius, 6, false));
      const ribMesh = makeShadowed(new THREE18.Mesh(ribGeo, boneMat));
      spineLowerPivot.add(ribMesh);
    }
  }
  const sternumGeo = trackGeo(new THREE18.BoxGeometry(0.024, torsoHeight * 0.16, 0.016));
  const sternum = makeShadowed(new THREE18.Mesh(sternumGeo, boneMat));
  sternum.position.set(0, torsoHeight * 0.78, 0.096);
  sternum.rotation.x = -0.1;
  spineLowerPivot.add(sternum);
  const spineUpperPivot = new THREE18.Group();
  spineUpperPivot.name = "SpineUpper";
  spineUpperPivot.position.set(0, torsoHeight * 0.88, 0.01);
  spineLowerPivot.add(spineUpperPivot);
  const trapGeo = trackGeo(new THREE18.SphereGeometry(0.145, 24, 16));
  const trapBridge = makeShadowed(new THREE18.Mesh(trapGeo, fleshMat));
  trapBridge.scale.set(1.42, 0.42, 0.72);
  trapBridge.position.set(0, -0.02, -5e-3);
  spineUpperPivot.add(trapBridge);
  for (const side of [-1, 1]) {
    const clavCurve = new THREE18.CatmullRomCurve3([
      new THREE18.Vector3(side * 0.02, 5e-3, 0.072),
      new THREE18.Vector3(side * 0.11, 0.026, 0.042),
      new THREE18.Vector3(side * 0.205, 0.018, -0.01)
    ]);
    const clav = makeShadowed(
      new THREE18.Mesh(trackGeo(new THREE18.TubeGeometry(clavCurve, 12, 0.011, 7, false)), boneMat)
    );
    spineUpperPivot.add(clav);
    const scapShape = new THREE18.Shape();
    scapShape.moveTo(0, 0);
    scapShape.lineTo(side * 0.1, 0.03);
    scapShape.lineTo(side * 0.055, -0.14);
    scapShape.closePath();
    const scapGeo = trackGeo(
      new THREE18.ExtrudeGeometry(scapShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelSize: 5e-3,
        bevelThickness: 5e-3,
        bevelSegments: 2
      })
    );
    const scap = makeShadowed(new THREE18.Mesh(scapGeo, boneMat));
    scap.position.set(side * 0.045, 8e-3, -0.094);
    scap.rotation.y = side * -0.35;
    scap.rotation.x = 0.2;
    spineUpperPivot.add(scap);
    const pinGeo = trackGeo(new THREE18.TorusGeometry(0.024, 4e-3, 6, 14, Math.PI * 1.45));
    const pin = makeShadowed(new THREE18.Mesh(pinGeo, ironMat));
    pin.position.set(side * 0.115, 0.028, 0.02);
    pin.rotation.set(0.4, side * 0.5, side * 0.3);
    spineUpperPivot.add(pin);
  }
  if (spec.hasExposedFascia) {
    for (const side of [-1, 1]) {
      const fasciaCurve = new THREE18.CatmullRomCurve3([
        new THREE18.Vector3(side * 0.02, -0.025, 0.095),
        new THREE18.Vector3(side * 0.12, 0.012, 0.072),
        new THREE18.Vector3(side * 0.205, -0.01, 0.01)
      ]);
      const fascia = makeShadowed(
        new THREE18.Mesh(trackGeo(new THREE18.TubeGeometry(fasciaCurve, 14, 0.016, 7, false)), sinewMat)
      );
      spineUpperPivot.add(fascia);
    }
  }
  if (spec.hasBoneSpurs) {
    const spurSpecs = [
      { pos: [-0.11, 0.03, -0.09], rot: [0.35, -0.4, 0.55], len: 0.28 },
      { pos: [-0.07, -0.05, -0.1], rot: [0.55, -0.2, 0.3], len: 0.22 },
      { pos: [0.09, 0.01, -0.095], rot: [0.4, 0.35, -0.45], len: 0.2 }
    ];
    for (const s of spurSpecs) {
      const curve = new THREE18.CatmullRomCurve3([
        new THREE18.Vector3(0, 0, 0),
        new THREE18.Vector3(0, s.len * 0.55, -s.len * 0.25),
        new THREE18.Vector3(0.02, s.len, -s.len * 0.12)
      ]);
      const spurGeo = trackGeo(new THREE18.TubeGeometry(curve, 12, 0.016, 6, false));
      const p = spurGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = Math.max(0, Math.min(1, p.getY(i) / s.len));
        p.setX(i, p.getX(i) * (1 - t * 0.78));
      }
      spurGeo.computeVertexNormals();
      const spur = makeShadowed(new THREE18.Mesh(spurGeo, boneMat));
      spur.position.set(s.pos[0], s.pos[1], s.pos[2]);
      spur.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
      spineUpperPivot.add(spur);
    }
  }
  if (spec.hasShroud) {
    const shoulderWrapL = createTatteredRagStrip(0.14, 0.44, dna.seed + 71, shroudMat);
    shoulderWrapL.position.set(-0.15, -0.2, -0.06);
    shoulderWrapL.rotation.set(0.14, -0.45, 0.1);
    spineUpperPivot.add(shoulderWrapL);
    const ragOffsets = [
      { x: -0.075, z: 0.085, ry: -0.22, w: 0.085, h: 0.36 },
      { x: 0, z: 0.092, ry: 0.05, w: 0.105, h: 0.41 },
      { x: 0.078, z: 0.082, ry: 0.26, w: 0.08, h: 0.33 },
      { x: -0.04, z: -0.088, ry: Math.PI - 0.15, w: 0.11, h: 0.38 },
      { x: 0.05, z: -0.085, ry: Math.PI + 0.18, w: 0.095, h: 0.35 }
    ];
    for (let i = 0; i < ragOffsets.length; i++) {
      const rc = ragOffsets[i];
      const strip = createTatteredRagStrip(rc.w, rc.h, dna.seed + 93 + i * 17, shroudMat);
      strip.position.set(rc.x, -rc.h * 0.46, rc.z);
      strip.rotation.set(-0.06, rc.ry, 0);
      pelvisPivot.add(strip);
    }
  }
  const neckPivot = new THREE18.Group();
  neckPivot.name = "Neck";
  neckPivot.position.set(0, 0.025, 0.01);
  spineUpperPivot.add(neckPivot);
  const neckLen = metrics.neckLength;
  const neckSheath = makeShadowed(
    new THREE18.Mesh(
      trackGeo(sculptGauntLimbGeometry(0.041, 0.053, neckLen, dna.emaciation, dna.seed + 19)),
      fleshMat
    )
  );
  neckSheath.position.set(0, neckLen * 0.5, 0);
  neckPivot.add(neckSheath);
  for (let c = 0; c < 4; c++) {
    const cy = (c + 0.5) * (neckLen / 4);
    const cSpike = makeShadowed(new THREE18.Mesh(spinousGeo, boneMat));
    cSpike.position.set(0, cy, -0.038);
    neckPivot.add(cSpike);
  }
  for (const side of [-1, 1]) {
    const cordCurve = new THREE18.CatmullRomCurve3([
      new THREE18.Vector3(side * 0.024, -0.01, 0.048),
      new THREE18.Vector3(side * 0.042, neckLen * 0.5, 0.025),
      new THREE18.Vector3(side * 0.056, neckLen, -5e-3)
    ]);
    const cord = makeShadowed(
      new THREE18.Mesh(trackGeo(new THREE18.TubeGeometry(cordCurve, 10, 8e-3, 6, false)), sinewMat)
    );
    neckPivot.add(cord);
  }
  const headPivot = new THREE18.Group();
  headPivot.name = "Head";
  headPivot.position.set(0, neckLen + 0.055, 0.025);
  neckPivot.add(headPivot);
  const craniumMesh = makeShadowed(
    new THREE18.Mesh(trackGeo(sculptCraniumGeometry(dna.seed, dna.asymmetry)), fleshMat)
  );
  headPivot.add(craniumMesh);
  const stapleGeo = trackGeo(new THREE18.BoxGeometry(0.015, 32e-4, 6e-3));
  for (let s = 0; s < 5; s++) {
    const staple = new THREE18.Mesh(stapleGeo, s % 2 === 0 ? ironMat : goldPinMat);
    const sy = -0.052 + s * 8e-3;
    const sx = 0.048 + s * 5e-3;
    staple.position.set(sx, sy, 0.088 - s * 8e-3);
    staple.rotation.set(0.2, 0.55, 0.65);
    headPivot.add(staple);
  }
  const ramGroup = new THREE18.Group();
  ramGroup.position.set(-0.074, 0.132, 0.015);
  ramGroup.rotation.set(0.16, -0.22, 0.72);
  ramGroup.scale.setScalar(1.16);
  headPivot.add(ramGroup);
  const ramBoard = makeShadowed(new THREE18.Mesh(trackGeo(new THREE18.BoxGeometry(0.125, 0.034, 45e-4)), pcbMat));
  ramGroup.add(ramBoard);
  const ramGoldEdge = makeShadowed(new THREE18.Mesh(trackGeo(new THREE18.BoxGeometry(0.12, 5e-3, 5e-3)), goldPinMat));
  ramGoldEdge.position.set(0, -0.017, 0);
  ramGroup.add(ramGoldEdge);
  const dramChipGeo = trackGeo(new THREE18.BoxGeometry(0.016, 0.02, 7e-3));
  for (let d = 0; d < 4; d++) {
    const chip = makeShadowed(new THREE18.Mesh(dramChipGeo, siliconMat));
    chip.position.set(-0.042 + d * 0.028, 2e-3, 0);
    ramGroup.add(chip);
  }
  const skullFinGeo = trackGeo(new THREE18.BoxGeometry(4e-3, 0.032, 0.052));
  for (let f = 0; f < 4; f++) {
    const sFin = makeShadowed(new THREE18.Mesh(skullFinGeo, heatsinkMat));
    sFin.position.set(0.042 + f * 0.011, 0.138 - f * 0.01, -0.015);
    sFin.rotation.set(-0.15, 0.1, -0.32 - f * 0.06);
    headPivot.add(sFin);
  }
  if (spec.hasBoneSpurs) {
    const hornCurve = new THREE18.CatmullRomCurve3([
      new THREE18.Vector3(-0.075, 0.1, 0.02),
      new THREE18.Vector3(-0.145, 0.18, 0.04),
      new THREE18.Vector3(-0.17, 0.27, 0.01)
    ]);
    const horn = makeShadowed(
      new THREE18.Mesh(trackGeo(new THREE18.TubeGeometry(hornCurve, 12, 0.014, 6, false)), boneMat)
    );
    headPivot.add(horn);
  }
  const eyeGeo = trackGeo(new THREE18.SphereGeometry(0.017, 18, 14));
  const lidGeo = trackGeo(new THREE18.TorusGeometry(0.022, 5e-3, 6, 16));
  const eyeR = new THREE18.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(-0.045, 0.026, 0.068);
  eyeR.rotation.y = -Math.PI * 0.5 + (rng() - 0.5) * 0.08 * dna.asymmetry;
  eyeR.rotation.x = (rng() - 0.5) * 0.06 * dna.asymmetry;
  headPivot.add(eyeR);
  const lidR = new THREE18.Mesh(lidGeo, sinewMat);
  lidR.position.set(-0.045, 0.026, 0.076);
  lidR.rotation.y = -0.2;
  lidR.scale.set(1.12, 0.82, 0.85);
  headPivot.add(lidR);
  const camGroup = new THREE18.Group();
  camGroup.position.set(0.045, 0.026, 0.076);
  camGroup.rotation.y = 0.16;
  headPivot.add(camGroup);
  const camBarrel = makeShadowed(
    new THREE18.Mesh(trackGeo(new THREE18.CylinderGeometry(0.02, 0.023, 0.026, 16)), heatsinkMat)
  );
  camBarrel.rotation.x = Math.PI * 0.5;
  camGroup.add(camBarrel);
  const camAperture = new THREE18.Mesh(
    trackGeo(new THREE18.CylinderGeometry(0.012, 0.012, 0.028, 14)),
    siliconMat
  );
  camAperture.rotation.x = Math.PI * 0.5;
  camGroup.add(camAperture);
  const camLed = new THREE18.Mesh(trackGeo(new THREE18.SphereGeometry(42e-4, 8, 8)), ledMat);
  camLed.position.set(0.013, 0.011, 0.012);
  camGroup.add(camLed);
  for (let w = 0; w < 3; w++) {
    const wireCurve = new THREE18.CatmullRomCurve3([
      new THREE18.Vector3(0.062, -0.02 - w * 0.012, 0.045),
      new THREE18.Vector3(0.086 + w * 8e-3, -0.085, 0.025),
      new THREE18.Vector3(0.042, -0.155, -0.01)
    ]);
    const wireMesh = makeShadowed(
      new THREE18.Mesh(
        trackGeo(new THREE18.TubeGeometry(wireCurve, 10, 32e-4, 5, false)),
        w === 1 ? cableRedMat : w === 2 ? copperMat : cableBlackMat
      )
    );
    headPivot.add(wireMesh);
  }
  const cavityGeo = trackGeo(new THREE18.SphereGeometry(0.056, 12, 10));
  const cavity = new THREE18.Mesh(cavityGeo, innerMouthMat);
  cavity.scale.set(0.9, 0.72, 0.92);
  cavity.position.set(0, -0.072, 0.05);
  headPivot.add(cavity);
  const toothRng = createSeededRng(metrics.toothJitterSeed);
  const toothGeo = trackGeo(new THREE18.ConeGeometry(44e-4, 0.046, 6));
  toothGeo.rotateX(Math.PI);
  for (let t = 0; t < 18; t++) {
    const u = t / 17 * Math.PI * 1.1 - Math.PI * 0.55;
    const tx = Math.sin(u) * 0.045;
    const tz = 0.06 + Math.cos(u) * 0.048;
    const tooth = new THREE18.Mesh(toothGeo, boneMat);
    const scaleH = 0.65 + toothRng() * 0.9;
    tooth.position.set(tx, -0.084, tz);
    tooth.scale.set(0.75 + toothRng() * 0.3, scaleH, 0.75);
    tooth.rotation.z = (toothRng() - 0.5) * 0.3;
    tooth.rotation.x = 0.14 + (toothRng() - 0.5) * 0.18;
    headPivot.add(tooth);
  }
  const jawPivot = new THREE18.Group();
  jawPivot.name = "Jaw";
  jawPivot.position.set(0, -0.042, 0.012);
  headPivot.add(jawPivot);
  const mandibleMesh = makeShadowed(
    new THREE18.Mesh(trackGeo(createMandibleGeometry()), fleshMat)
  );
  jawPivot.add(mandibleMesh);
  const lowerToothGeo = trackGeo(new THREE18.ConeGeometry(4e-3, 0.04, 6));
  for (let t = 0; t < 16; t++) {
    const u = t / 15 * Math.PI * 1.08 - Math.PI * 0.54;
    const tx = Math.sin(u) * 0.042;
    const tz = 0.056 + Math.cos(u) * 0.046;
    const archY = -0.042 - Math.cos(u) * 0.026;
    const tooth = new THREE18.Mesh(lowerToothGeo, boneMat);
    const scaleH = 0.65 + toothRng() * 0.85;
    tooth.position.set(tx, archY + 0.014, tz);
    tooth.scale.set(0.72, scaleH, 0.72);
    tooth.rotation.z = (toothRng() - 0.5) * 0.34;
    tooth.rotation.x = -0.1 + (toothRng() - 0.5) * 0.18;
    jawPivot.add(tooth);
  }
  for (const side of [-1, 1]) {
    const cheekTendonCurve = new THREE18.CatmullRomCurve3([
      new THREE18.Vector3(side * 0.046, -6e-3, 0.032),
      new THREE18.Vector3(side * 0.042, -0.036, 0.048),
      new THREE18.Vector3(side * 0.04, -0.06, 0.055)
    ]);
    const cheekTendon = new THREE18.Mesh(
      trackGeo(new THREE18.TubeGeometry(cheekTendonCurve, 8, 52e-4, 5, false)),
      sinewMat
    );
    jawPivot.add(cheekTendon);
  }
  for (let s = 0; s < 4; s++) {
    const sx = (s - 1.5) * 0.016;
    const strandCurve = new THREE18.CatmullRomCurve3([
      new THREE18.Vector3(sx, -8e-3, 0.074),
      new THREE18.Vector3(sx * 0.8, -0.038, 0.068),
      new THREE18.Vector3(sx, -0.068, 0.078)
    ]);
    const strand = new THREE18.Mesh(
      trackGeo(new THREE18.TubeGeometry(strandCurve, 6, 22e-4, 4, false)),
      sinewMat
    );
    jawPivot.add(strand);
  }
  const buildArm = (side, suffix) => {
    const shoulderPivot = new THREE18.Group();
    shoulderPivot.name = `Shoulder_${suffix}`;
    shoulderPivot.position.set(side * 0.21, 0.012, -0.01);
    spineUpperPivot.add(shoulderPivot);
    const deltGeo = trackGeo(new THREE18.SphereGeometry(0.052, 16, 12));
    const delt = makeShadowed(new THREE18.Mesh(deltGeo, fleshMat));
    delt.scale.set(0.95, 1.15, 0.88);
    shoulderPivot.add(delt);
    const servoDisc = makeShadowed(
      new THREE18.Mesh(trackGeo(new THREE18.CylinderGeometry(0.042, 0.042, 0.018, 16)), heatsinkMat)
    );
    servoDisc.rotation.z = Math.PI * 0.5;
    servoDisc.position.set(side * 0.036, 5e-3, 0);
    shoulderPivot.add(servoDisc);
    const upperArmLen = metrics.upperArmLength;
    const upperArm = makeShadowed(
      new THREE18.Mesh(
        trackGeo(sculptGauntLimbGeometry(0.043, 0.032, upperArmLen, dna.emaciation, dna.seed + side * 41)),
        fleshMat
      )
    );
    upperArm.position.set(0, -upperArmLen * 0.5, 0);
    shoulderPivot.add(upperArm);
    const armWireCurve = new THREE18.CatmullRomCurve3([
      new THREE18.Vector3(side * 0.028, -0.02, 0.02),
      new THREE18.Vector3(side * 0.04, -upperArmLen * 0.5, 0.028),
      new THREE18.Vector3(side * 0.022, -upperArmLen + 0.02, 0.015)
    ]);
    const armWire = makeShadowed(
      new THREE18.Mesh(
        trackGeo(new THREE18.TubeGeometry(armWireCurve, 10, 38e-4, 5, false)),
        side === -1 ? cableRedMat : copperMat
      )
    );
    shoulderPivot.add(armWire);
    const elbowPivot = new THREE18.Group();
    elbowPivot.name = `Elbow_${suffix}`;
    elbowPivot.position.set(0, -upperArmLen, 0);
    shoulderPivot.add(elbowPivot);
    const elbowKnob = makeShadowed(
      new THREE18.Mesh(trackGeo(new THREE18.CylinderGeometry(0.028, 0.028, 0.044, 12)), heatsinkMat)
    );
    elbowKnob.rotation.z = Math.PI * 0.5;
    elbowPivot.add(elbowKnob);
    const forearmLen = metrics.forearmLength;
    const forearm = makeShadowed(
      new THREE18.Mesh(
        trackGeo(sculptGauntLimbGeometry(0.033, 0.022, forearmLen, dna.emaciation, dna.seed + side * 67)),
        fleshMat
      )
    );
    forearm.position.set(0, -forearmLen * 0.5, 0);
    elbowPivot.add(forearm);
    const wristPivot = new THREE18.Group();
    wristPivot.name = `Wrist_${suffix}`;
    wristPivot.position.set(0, -forearmLen, 0);
    elbowPivot.add(wristPivot);
    const palmLen = 0.09 * metrics.fingerScale * 0.72;
    const palmGeo = trackGeo(new THREE18.BoxGeometry(0.058, palmLen, 0.022));
    const palm = makeShadowed(new THREE18.Mesh(palmGeo, fleshMat));
    palm.position.set(0, -palmLen * 0.5, 0);
    wristPivot.add(palm);
    const palmPcb = makeShadowed(
      new THREE18.Mesh(trackGeo(new THREE18.BoxGeometry(0.048, palmLen * 0.72, 6e-3)), pcbMat)
    );
    palmPcb.position.set(0, -palmLen * 0.45, -0.013);
    wristPivot.add(palmPcb);
    const fingerOffsets = [
      { x: -side * 0.025, y: -palmLen * 0.45, z: 0.012, len: 0.078, spreadZ: 0.38 * -side },
      { x: -side * 0.021, y: -palmLen, z: 4e-3, len: 0.125, spreadZ: 0.14 * -side },
      { x: -side * 6e-3, y: -palmLen - 6e-3, z: 2e-3, len: 0.14, spreadZ: 0.02 * -side },
      { x: side * 0.01, y: -palmLen, z: 0, len: 0.128, spreadZ: -0.07 * -side },
      { x: side * 0.023, y: -palmLen * 0.92, z: -3e-3, len: 0.1, spreadZ: -0.2 * -side }
    ];
    const fingers = [];
    const phalanx1Geo = trackGeo(new THREE18.CylinderGeometry(62e-4, 45e-4, 1, 7));
    const clawTipGeo = trackGeo(new THREE18.ConeGeometry(52e-4, 0.072, 6));
    clawTipGeo.rotateX(Math.PI);
    for (let f = 0; f < fingerOffsets.length; f++) {
      const cfg = fingerOffsets[f];
      const fLen = cfg.len * metrics.fingerScale;
      const fingerPivot = new THREE18.Group();
      fingerPivot.position.set(cfg.x, cfg.y, cfg.z);
      fingerPivot.rotation.z = cfg.spreadZ;
      wristPivot.add(fingerPivot);
      const seg1 = makeShadowed(new THREE18.Mesh(phalanx1Geo, fleshMat));
      seg1.scale.set(1, fLen * 0.55, 1);
      seg1.position.set(0, -fLen * 0.275, 0);
      fingerPivot.add(seg1);
      const seg2Pivot = new THREE18.Group();
      seg2Pivot.position.set(0, -fLen * 0.55, 0);
      seg2Pivot.rotation.x = 0.48;
      fingerPivot.add(seg2Pivot);
      const seg2 = makeShadowed(new THREE18.Mesh(phalanx1Geo, boneMat));
      seg2.scale.set(0.82, fLen * 0.45, 0.82);
      seg2.position.set(0, -fLen * 0.225, 0);
      seg2Pivot.add(seg2);
      const claw = makeShadowed(new THREE18.Mesh(clawTipGeo, f % 2 === 1 ? goldPinMat : clawMat));
      claw.position.set(0, -fLen * 0.45 - 0.028, 0.01);
      claw.rotation.x = 0.42;
      seg2Pivot.add(claw);
      fingers.push(fingerPivot);
    }
    return { shoulderPivot, elbowPivot, wristPivot, fingers };
  };
  const armL = buildArm(-1, "L");
  const armR = buildArm(1, "R");
  const buildLeg = (side, suffix) => {
    const hipPivot = new THREE18.Group();
    hipPivot.name = `Hip_${suffix}`;
    hipPivot.position.set(side * 0.095, -0.025, 0);
    pelvisPivot.add(hipPivot);
    const hipCap = makeShadowed(
      new THREE18.Mesh(trackGeo(new THREE18.SphereGeometry(0.068, 14, 12)), fleshMat)
    );
    hipCap.scale.set(0.95, 1.05, 0.92);
    hipPivot.add(hipCap);
    const thighLen = metrics.thighLength;
    const thigh = makeShadowed(
      new THREE18.Mesh(
        trackGeo(sculptGauntLimbGeometry(0.066, 0.044, thighLen, dna.emaciation, dna.seed + side * 83)),
        fleshMat
      )
    );
    thigh.position.set(0, -thighLen * 0.5, 0);
    hipPivot.add(thigh);
    const kneePivot = new THREE18.Group();
    kneePivot.name = `Knee_${suffix}`;
    kneePivot.position.set(0, -thighLen, 0);
    hipPivot.add(kneePivot);
    const patellaGeo = new THREE18.SphereGeometry(0.034, 12, 10);
    setUniformVertexColor(patellaGeo, 0.72, 0.58, 0.54);
    geometriesToDispose.push(patellaGeo);
    const patella = makeShadowed(new THREE18.Mesh(patellaGeo, fleshMat));
    patella.scale.set(0.95, 0.9, 0.82);
    patella.position.set(0, 0, 0.014);
    kneePivot.add(patella);
    const shinLen = metrics.shinLength;
    const shin = makeShadowed(
      new THREE18.Mesh(
        trackGeo(sculptGauntLimbGeometry(0.042, 0.026, shinLen, dna.emaciation, dna.seed + side * 107)),
        fleshMat
      )
    );
    shin.position.set(0, -shinLen * 0.5, 0);
    kneePivot.add(shin);
    const anklePivot = new THREE18.Group();
    anklePivot.name = `Ankle_${suffix}`;
    anklePivot.position.set(0, -shinLen, 0);
    kneePivot.add(anklePivot);
    const footLen = 0.18;
    const footBody = makeShadowed(
      new THREE18.Mesh(trackGeo(new THREE18.BoxGeometry(0.072, 0.042, footLen)), fleshMat)
    );
    footBody.position.set(0, -0.021, footLen * 0.28);
    anklePivot.add(footBody);
    const toeGeo = trackGeo(new THREE18.ConeGeometry(85e-4, 0.075, 6));
    toeGeo.rotateX(Math.PI * 0.5);
    for (let t = 0; t < 4; t++) {
      const tx = (t - 1.5) * 0.019;
      const toe = makeShadowed(new THREE18.Mesh(toeGeo, clawMat));
      toe.position.set(tx, -0.032, footLen * 0.9);
      toe.rotation.y = (t - 1.5) * 0.12;
      anklePivot.add(toe);
    }
    return { hipPivot, kneePivot, anklePivot };
  };
  const legL = buildLeg(-1, "L");
  const legR = buildLeg(1, "R");
  root.updateMatrixWorld(true);
  const box = new THREE18.Box3().setFromObject(root);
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
    }
  };
}

// src/intro/introScene.ts
function createPrng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function makeRoadTexture(maxAnisotropy) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#1b1f26";
  ctx.fillRect(0, 0, 256, 512);
  const rand = createPrng(9104);
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 512;
    const sz = 1 + rand() * 2.2;
    ctx.fillStyle = rand() > 0.45 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.24)";
    ctx.fillRect(x, y, sz, sz * 1.4);
  }
  ctx.fillStyle = "#eab308";
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(123, y, 10, 36);
  }
  ctx.fillStyle = "rgba(226, 232, 240, 0.58)";
  ctx.fillRect(14, 0, 6, 512);
  ctx.fillRect(236, 0, 6, 512);
  const tex = new THREE19.CanvasTexture(canvas);
  tex.colorSpace = THREE19.SRGBColorSpace;
  tex.wrapS = THREE19.RepeatWrapping;
  tex.wrapT = THREE19.RepeatWrapping;
  tex.repeat.set(1, 28);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}
function makeConcreteTexture(maxAnisotropy) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#363a40";
  ctx.fillRect(0, 0, 256, 256);
  const rand = createPrng(4729);
  for (let i = 0; i < 42; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 14 + rand() * 34;
    ctx.fillStyle = rand() > 0.5 ? "rgba(18,20,24,0.16)" : "rgba(92,98,108,0.08)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 2600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const w = 1 + rand() * 2;
    ctx.fillStyle = rand() > 0.5 ? "rgba(0,0,0,0.16)" : "rgba(255,255,255,0.055)";
    ctx.fillRect(x, y, w, w);
  }
  ctx.strokeStyle = "rgba(12,14,18,0.34)";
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
  const tex = new THREE19.CanvasTexture(canvas);
  tex.colorSpace = THREE19.SRGBColorSpace;
  tex.wrapS = THREE19.RepeatWrapping;
  tex.wrapT = THREE19.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}
function makeDashClusterTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#090b0f";
  ctx.fillRect(0, 0, 512, 160);
  for (const [cx, label] of [
    [130, "RPM"],
    [382, "KM/H"]
  ]) {
    ctx.strokeStyle = "#6b7280";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, 88, 56, Math.PI * 0.78, Math.PI * 2.22);
    ctx.stroke();
    ctx.fillStyle = "#9ca3af";
    ctx.font = "bold 14px monospace";
    ctx.textAlign = "center";
    ctx.fillText(label, cx, 118);
  }
  ctx.strokeStyle = "#374151";
  ctx.lineWidth = 2;
  ctx.strokeRect(204, 34, 104, 92);
  ctx.fillStyle = "#e5e7eb";
  ctx.font = "bold 13px monospace";
  ctx.textAlign = "center";
  ctx.fillText("11:42 PM", 256, 58);
  const tex = new THREE19.CanvasTexture(canvas);
  tex.colorSpace = THREE19.SRGBColorSpace;
  return tex;
}
function createStoryIntroScene(maxAnisotropy = 4, isSoftwareGl = false) {
  const scene = new THREE19.Scene();
  scene.background = new THREE19.Color("#05070a");
  scene.fog = new THREE19.FogExp2("#05070a", 0.032);
  const camera = new THREE19.PerspectiveCamera(62, 16 / 9, 0.08, 180);
  const geometries = [];
  const materials = [];
  const textures = [];
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };
  const trackTex = (t) => {
    textures.push(t);
    return t;
  };
  const roadTex = trackTex(makeRoadTexture(maxAnisotropy));
  const concreteTex = trackTex(makeConcreteTexture(maxAnisotropy));
  const dashTex = trackTex(makeDashClusterTexture());
  const mats = {
    asphalt: trackMat(
      new THREE19.MeshStandardMaterial({ color: 16777215, map: roadTex, roughness: 0.55, metalness: 0.08 })
    ),
    ground: trackMat(new THREE19.MeshStandardMaterial({ color: "#141913", roughness: 0.94 })),
    trunk: trackMat(new THREE19.MeshStandardMaterial({ color: "#271e17", roughness: 0.92 })),
    pine: trackMat(new THREE19.MeshStandardMaterial({ color: "#122217", roughness: 0.88 })),
    metalDark: trackMat(new THREE19.MeshStandardMaterial({ color: "#1c2026", roughness: 0.52, metalness: 0.22 })),
    dashVinyl: trackMat(new THREE19.MeshStandardMaterial({ color: "#14161a", roughness: 0.82, metalness: 0.05 })),
    dashDial: trackMat(new THREE19.MeshStandardMaterial({ color: 16777215, map: dashTex, emissive: "#1e293b", emissiveIntensity: 0.7, roughness: 0.4 })),
    carBody: trackMat(new THREE19.MeshStandardMaterial({ color: "#2b323b", roughness: 0.28, metalness: 0.24 })),
    brakeLamp: trackMat(new THREE19.MeshStandardMaterial({ color: "#7f1d1d", emissive: "#ef4444", emissiveIntensity: 0.05, roughness: 0.35 })),
    sleeve: trackMat(new THREE19.MeshStandardMaterial({ color: "#364b68", roughness: 0.84 })),
    jeans: trackMat(new THREE19.MeshStandardMaterial({ color: "#1e293b", roughness: 0.88 })),
    hair: trackMat(new THREE19.MeshStandardMaterial({ color: "#181412", roughness: 0.92 })),
    skin: trackMat(new THREE19.MeshStandardMaterial({ color: "#c89b82", roughness: 0.72 })),
    concrete: trackMat(
      new THREE19.MeshStandardMaterial({ color: 16777215, map: concreteTex, roughness: 0.88, metalness: 0.04 })
    ),
    wallDark: trackMat(new THREE19.MeshStandardMaterial({ color: "#26292e", roughness: 0.88 })),
    wood: trackMat(new THREE19.MeshStandardMaterial({ color: "#583b27", roughness: 0.76 })),
    blood: trackMat(new THREE19.MeshStandardMaterial({ color: "#59080b", roughness: 0.16, metalness: 0.08 })),
    shadowBlob: trackMat(
      new THREE19.MeshBasicMaterial({ color: "#020305", transparent: true, opacity: 0.55, depthWrite: false })
    ),
    bulb: trackMat(new THREE19.MeshStandardMaterial({ color: "#fde68a", emissive: "#fef08a", emissiveIntensity: 1.7, roughness: 0.2 })),
    spark: trackMat(new THREE19.MeshBasicMaterial({ color: "#7dd3fc", transparent: true, opacity: 0 })),
    insulator: trackMat(new THREE19.MeshStandardMaterial({ color: "#64748b", roughness: 0.35, metalness: 0.1 })),
    cable: trackMat(new THREE19.MeshStandardMaterial({ color: "#1e293b", roughness: 0.6, metalness: 0.25 })),
    moonGlass: trackMat(new THREE19.MeshStandardMaterial({ color: "#3b82f6", emissive: "#60a5fa", emissiveIntensity: 0.5, roughness: 0.25 }))
  };
  const addBox = (parent, w, h, d, x, y, z, mat, castShadow = false) => {
    const m = new THREE19.Mesh(trackGeo(new THREE19.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = !isSoftwareGl && castShadow;
    m.receiveShadow = !isSoftwareGl;
    parent.add(m);
    return m;
  };
  const hemi = new THREE19.HemisphereLight("#7b93b0", "#121821", 1.05);
  scene.add(hemi);
  const act1Group = new THREE19.Group();
  scene.add(act1Group);
  const act1MoonDir = new THREE19.DirectionalLight("#93c5fd", 0.95);
  act1MoonDir.position.set(16, 28, 12);
  act1Group.add(act1MoonDir);
  addBox(act1Group, 140, 0.2, 230, 0, -0.12, -85, mats.ground);
  const roadStrip = new THREE19.Mesh(trackGeo(new THREE19.BoxGeometry(7.2, 0.04, 220)), mats.asphalt);
  roadStrip.position.set(0, 0, -85);
  roadStrip.receiveShadow = !isSoftwareGl;
  act1Group.add(roadStrip);
  const treeCoords = [];
  for (let z = 6; z >= -182; z -= 8.5) {
    treeCoords.push([-6.8 - Math.abs(z) * 1.7 % 5, z, 0.85 + Math.abs(z) * 0.3 % 0.55]);
    treeCoords.push([6.8 + Math.abs(z) * 2.3 % 5, z - 3.5, 0.9 + Math.abs(z) * 0.2 % 0.5]);
  }
  const trunkInst = new THREE19.InstancedMesh(trackGeo(new THREE19.CylinderGeometry(0.18, 0.28, 3.2, 6)), mats.trunk, treeCoords.length);
  const crownInst = new THREE19.InstancedMesh(trackGeo(new THREE19.ConeGeometry(1.7, 5.2, 7)), mats.pine, treeCoords.length);
  const dummy = new THREE19.Object3D();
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
  for (let z = 0; z >= -150; z -= 6) {
    addBox(act1Group, 0.12, 0.72, 0.12, -4.1, 0.36, z, mats.metalDark);
    addBox(act1Group, 0.12, 0.72, 0.12, 4.1, 0.36, z, mats.metalDark);
  }
  addBox(act1Group, 0.08, 0.16, 155, -4.02, 0.58, -76, mats.metalDark);
  addBox(act1Group, 0.08, 0.16, 155, 4.02, 0.58, -76, mats.metalDark);
  const roadPoleShaftGeo = trackGeo(new THREE19.CylinderGeometry(0.1, 0.15, 6.8, 7));
  const roadPoleStumpGeo = trackGeo(new THREE19.CylinderGeometry(0.13, 0.155, 1.1, 7));
  const roadPoleFallenGeo = trackGeo(new THREE19.CylinderGeometry(0.1, 0.145, 5.8, 7));
  const roadArmGeo = trackGeo(new THREE19.BoxGeometry(1.75, 0.1, 0.1));
  const roadInsGeo = trackGeo(new THREE19.CylinderGeometry(0.035, 0.05, 0.14, 6));
  const roadSparks = [];
  for (const px of [-4.75, 4.75]) {
    let prevTop = null;
    for (let pz = -14; pz >= -134; pz -= 20) {
      const standing = new THREE19.Group();
      standing.position.set(px, 0, pz);
      standing.rotation.z = px < 0 ? -0.05 : 0.06;
      act1Group.add(standing);
      const sShaft = new THREE19.Mesh(roadPoleShaftGeo, mats.trunk);
      sShaft.position.y = 3.4;
      standing.add(sShaft);
      const sArm = new THREE19.Mesh(roadArmGeo, mats.trunk);
      sArm.position.set(0, 6.25, 0);
      standing.add(sArm);
      for (const ix of [-0.72, 0, 0.72]) {
        const ins = new THREE19.Mesh(roadInsGeo, mats.insulator);
        ins.position.set(ix, 6.36, 0);
        standing.add(ins);
      }
      const curTop = new THREE19.Vector3(px, 6.4, pz);
      if (prevTop) {
        const mid = new THREE19.Vector3().addVectors(prevTop, curTop).multiplyScalar(0.5);
        mid.y -= 1.05;
        const wireCurve = new THREE19.QuadraticBezierCurve3(prevTop, mid, curTop);
        act1Group.add(new THREE19.Mesh(trackGeo(new THREE19.TubeGeometry(wireCurve, 8, 0.018, 4, false)), mats.cable));
      }
      prevTop = curTop;
    }
  }
  const roadLampHoodGeo = trackGeo(new THREE19.ConeGeometry(0.22, 0.14, 8, 1, true));
  for (const [fx, fz, yawDir] of [
    [-4.65, -39, 1],
    [4.65, -76, -1],
    [-4.65, -123, 1]
  ]) {
    const fGroup = new THREE19.Group();
    fGroup.position.set(fx, 0, fz);
    fGroup.rotation.y = yawDir * 0.18;
    act1Group.add(fGroup);
    const stump = new THREE19.Mesh(roadPoleStumpGeo, mats.trunk);
    stump.position.y = 0.55;
    stump.rotation.z = -yawDir * 0.14;
    fGroup.add(stump);
    const fallenPivot = new THREE19.Group();
    fallenPivot.position.set(yawDir * 0.18, 0.55, 0.25);
    fallenPivot.rotation.set(1.26, 0, -yawDir * 0.42);
    fGroup.add(fallenPivot);
    const fShaft = new THREE19.Mesh(roadPoleFallenGeo, mats.trunk);
    fShaft.position.y = 2.9;
    fallenPivot.add(fShaft);
    const fArm = new THREE19.Mesh(roadArmGeo, mats.trunk);
    fArm.position.set(0, 5.25, 0);
    fArm.rotation.z = 0.22;
    fallenPivot.add(fArm);
    for (const ix of [-0.72, 0, 0.72]) {
      const ins = new THREE19.Mesh(roadInsGeo, mats.insulator);
      ins.position.set(ix, 5.36, 0);
      fallenPivot.add(ins);
    }
    const hood = new THREE19.Mesh(roadLampHoodGeo, mats.metalDark);
    hood.position.set(0, 4.78, 0.42);
    fallenPivot.add(hood);
    const brokenBulb = new THREE19.Mesh(trackGeo(new THREE19.SphereGeometry(0.055, 8, 6)), mats.bulb);
    brokenBulb.position.set(0, 4.72, 0.42);
    fallenPivot.add(brokenBulb);
    const sparkWireCurve = new THREE19.CatmullRomCurve3([
      new THREE19.Vector3(yawDir * 1.45, 1.4, 3.8),
      new THREE19.Vector3(yawDir * 1.55, 0.55, 4.4),
      new THREE19.Vector3(yawDir * 1.85, 0.08, 4.95)
    ]);
    fGroup.add(new THREE19.Mesh(trackGeo(new THREE19.TubeGeometry(sparkWireCurve, 8, 0.018, 4, false)), mats.cable));
    const rSpark = new THREE19.Mesh(trackGeo(new THREE19.SphereGeometry(0.18, 6, 6)), mats.spark);
    rSpark.position.set(yawDir * 1.85, 0.14, 4.95);
    fGroup.add(rSpark);
    roadSparks.push(rSpark);
  }
  const crashSite = new THREE19.Group();
  crashSite.position.set(0, 0, -128);
  act1Group.add(crashSite);
  const fallenLog = new THREE19.Mesh(trackGeo(new THREE19.CylinderGeometry(0.45, 0.55, 9.2, 10)), mats.trunk);
  fallenLog.rotation.z = Math.PI * 0.5;
  fallenLog.rotation.y = 0.18;
  fallenLog.position.set(0.2, 0.45, 0);
  crashSite.add(fallenLog);
  addBox(crashSite, 3.6, 0.28, 0.16, 0, 0.95, 1.4, mats.brakeLamp);
  addBox(crashSite, 0.18, 1.1, 0.18, -1.4, 0.55, 1.4, mats.wood);
  addBox(crashSite, 0.18, 1.1, 0.18, 1.4, 0.55, 1.4, mats.wood);
  const carGroup = new THREE19.Group();
  act1Group.add(carGroup);
  addBox(carGroup, 1.85, 0.14, 1.65, 0, 0.88, -1.45, mats.carBody);
  addBox(carGroup, 1.85, 0.34, 0.65, 0, 0.88, -0.56, mats.dashVinyl);
  addBox(carGroup, 0.09, 0.82, 0.1, -0.84, 1.36, -0.6, mats.dashVinyl);
  addBox(carGroup, 0.09, 0.82, 0.1, 0.84, 1.36, -0.6, mats.dashVinyl);
  addBox(carGroup, 1.76, 0.08, 0.45, 0, 1.75, -0.4, mats.dashVinyl);
  const clusterFace = new THREE19.Mesh(trackGeo(new THREE19.PlaneGeometry(0.46, 0.15)), mats.dashDial);
  clusterFace.position.set(-0.34, 1.04, -0.23);
  carGroup.add(clusterFace);
  const brakeWarnLight = new THREE19.Mesh(trackGeo(new THREE19.BoxGeometry(0.11, 0.032, 0.02)), mats.brakeLamp);
  brakeWarnLight.position.set(-0.34, 1.06, -0.222);
  carGroup.add(brakeWarnLight);
  const speedNeedlePivot = new THREE19.Group();
  speedNeedlePivot.position.set(-0.225, 1.025, -0.22);
  carGroup.add(speedNeedlePivot);
  addBox(speedNeedlePivot, 8e-3, 0.045, 8e-3, 0, 0.022, 0, mats.brakeLamp);
  const steeringPivot = new THREE19.Group();
  steeringPivot.position.set(-0.34, 1.02, -0.06);
  steeringPivot.rotation.x = -0.32;
  carGroup.add(steeringPivot);
  const wheelRim = new THREE19.Mesh(trackGeo(new THREE19.TorusGeometry(0.165, 0.022, 10, 24)), mats.metalDark);
  steeringPivot.add(wheelRim);
  addBox(steeringPivot, 0.3, 0.028, 0.02, 0, -0.01, 0, mats.metalDark);
  addBox(steeringPivot, 0.028, 0.15, 0.02, 0, -0.08, 0, mats.metalDark);
  addBox(steeringPivot, 0.085, 0.065, 0.035, 0, 0, 0.01, mats.dashVinyl);
  for (const side of [-1, 1]) {
    addBox(steeringPivot, 0.058, 0.068, 0.058, side * 0.155, 0.03, 0.02, mats.skin);
    addBox(steeringPivot, 0.072, 0.076, 0.24, side * 0.185, 0.01, 0.15, mats.sleeve);
  }
  for (const hx of [-0.62, 0.62]) {
    const spot = new THREE19.SpotLight("#fff7ed", 155, 110, 0.56, 0.65, 1);
    spot.position.set(hx, 0.78, -1.85);
    spot.target.position.set(hx * 0.45, 0.05, -28);
    carGroup.add(spot);
    carGroup.add(spot.target);
  }
  const roadScatterFill = new THREE19.PointLight("#fef3c7", 7.5, 42, 1.1);
  roadScatterFill.position.set(0, 1.25, -11);
  carGroup.add(roadScatterFill);
  const cabinFill = new THREE19.PointLight("#cbd5e1", 1.45, 3.8, 1.2);
  cabinFill.position.set(-0.2, 1.56, -0.02);
  carGroup.add(cabinFill);
  const dashGlow = new THREE19.PointLight("#ef4444", 0.65, 1.9, 1.2);
  dashGlow.position.set(-0.34, 1.06, -0.25);
  carGroup.add(dashGlow);
  const corridorGroup = new THREE19.Group();
  corridorGroup.visible = false;
  scene.add(corridorGroup);
  addBox(corridorGroup, 5.2, 0.2, 32, 0, -0.1, -12, mats.concrete);
  addBox(corridorGroup, 5.2, 0.2, 32, 0, 3.5, -12, mats.wallDark);
  addBox(corridorGroup, 0.24, 3.6, 32, -2.5, 1.7, -12, mats.wallDark);
  addBox(corridorGroup, 0.24, 3.6, 32, 2.5, 1.7, -12, mats.wallDark);
  addBox(corridorGroup, 1.6, 3.5, 0.25, -1.7, 1.75, -26, mats.wallDark);
  addBox(corridorGroup, 1.6, 3.5, 0.25, 1.7, 1.75, -26, mats.wallDark);
  addBox(corridorGroup, 2, 1.1, 0.25, 0, 2.95, -26, mats.wallDark);
  for (let i = 0; i < 6; i++) {
    const bz = -2 - i * 3.8;
    addBox(corridorGroup, 0.42, 0.02, 1.8, (i % 2 === 0 ? 1 : -1) * 0.25, 0.015, bz, mats.blood);
  }
  const corridorLights = [];
  for (const lz of [-4, -12, -20]) {
    addBox(corridorGroup, 0.9, 0.06, 0.24, 0, 3.36, lz, mats.bulb);
    const pt = new THREE19.PointLight("#d9e3d8", 8.5, 16, 1.25);
    pt.position.set(0, 3.05, lz);
    corridorGroup.add(pt);
    corridorLights.push(pt);
  }
  const bugCarryGroup = new THREE19.Group();
  corridorGroup.add(bugCarryGroup);
  const bugKeyLight = new THREE19.PointLight("#fca5a5", 5.2, 7.5, 1.2);
  bugKeyLight.position.set(0.85, 2.05, -1.75);
  bugCarryGroup.add(bugKeyLight);
  const bugCoolRim = new THREE19.PointLight("#93c5fd", 3, 7, 1.25);
  bugCoolRim.position.set(-1.1, 1.85, -1.45);
  bugCarryGroup.add(bugCoolRim);
  const bugRig = buildHorrorCharacter(
    createInitialDNA("stalker", 4729),
    maxAnisotropy,
    isSoftwareGl
  );
  bugRig.root.rotation.y = Math.PI;
  const bugAnimState = createAnimatorState();
  bugCarryGroup.add(bugRig.root);
  const peterSlung = new THREE19.Group();
  peterSlung.position.set(-0.34, 1.62, -0.04);
  peterSlung.rotation.set(0.18, 0.16, 0.36);
  bugCarryGroup.add(peterSlung);
  addBox(peterSlung, 0.38, 0.24, 0.56, 0, 0, 0.02, mats.sleeve);
  addBox(peterSlung, 0.21, 0.22, 0.22, 0, 0.02, 0.38, mats.skin);
  addBox(peterSlung, 0.22, 0.08, 0.23, 0, 0.12, 0.38, mats.hair);
  addBox(peterSlung, 0.14, 0.54, 0.15, -0.1, -0.26, -0.28, mats.jeans);
  addBox(peterSlung, 0.14, 0.54, 0.15, 0.1, -0.28, -0.26, mats.jeans);
  addBox(peterSlung, 0.14, 0.08, 0.2, -0.1, -0.54, -0.3, mats.metalDark);
  addBox(peterSlung, 0.14, 0.08, 0.2, 0.1, -0.56, -0.28, mats.metalDark);
  addBox(peterSlung, 0.1, 0.44, 0.1, -0.24, -0.18, 0.08, mats.sleeve);
  addBox(peterSlung, 0.08, 0.1, 0.08, -0.24, -0.42, 0.08, mats.skin);
  const roomGroup = new THREE19.Group();
  roomGroup.visible = false;
  scene.add(roomGroup);
  addBox(roomGroup, 9.2, 0.2, 8.6, 0, -0.1, 0, mats.concrete);
  addBox(roomGroup, 9.2, 0.2, 8.6, 0, 3.5, 0, mats.wallDark);
  addBox(roomGroup, 0.25, 3.6, 8.6, -4.5, 1.7, 0, mats.wallDark);
  addBox(roomGroup, 0.25, 3.6, 8.6, 4.5, 1.7, 0, mats.wallDark);
  addBox(roomGroup, 9.2, 1.25, 0.25, 0, 0.625, -4.2, mats.wallDark);
  addBox(roomGroup, 9.2, 0.95, 0.25, 0, 3.05, -4.2, mats.wallDark);
  addBox(roomGroup, 3.4, 1.4, 0.25, -2.9, 1.95, -4.2, mats.wallDark);
  addBox(roomGroup, 3.4, 1.4, 0.25, 2.9, 1.95, -4.2, mats.wallDark);
  addBox(roomGroup, 2.4, 1.35, 0.06, 0, 1.95, -4.22, mats.moonGlass);
  for (const bx of [-0.7, 0, 0.7]) {
    addBox(roomGroup, 0.06, 1.38, 0.09, bx, 1.95, -4.16, mats.metalDark);
  }
  addBox(roomGroup, 3.6, 3.6, 0.25, -2.7, 1.7, 4.2, mats.wallDark);
  addBox(roomGroup, 3.6, 3.6, 0.25, 2.7, 1.7, 4.2, mats.wallDark);
  addBox(roomGroup, 2, 1, 0.25, 0, 3, 4.2, mats.wallDark);
  const roomDoorPivot = new THREE19.Group();
  roomDoorPivot.position.set(-0.85, 0, 4.2);
  roomGroup.add(roomDoorPivot);
  addBox(roomDoorPivot, 1.7, 2.48, 0.1, 0.85, 1.24, 0, mats.metalDark, true);
  addBox(roomDoorPivot, 0.08, 0.18, 0.18, 1.52, 1.12, 0, mats.wood);
  const addFloorShadow = (x, z, rx, rz) => {
    const s = new THREE19.Mesh(trackGeo(new THREE19.CircleGeometry(1, 20)), mats.shadowBlob);
    s.rotation.x = -Math.PI * 0.5;
    s.scale.set(rx, rz, 1);
    s.position.set(x, 8e-3, z);
    roomGroup.add(s);
  };
  addBox(roomGroup, 1.6, 0.08, 0.88, 2.5, 0.76, -1.6, mats.wood, true);
  for (const lx of [1.8, 3.2]) {
    for (const lz of [-1.95, -1.25]) {
      addBox(roomGroup, 0.08, 0.74, 0.08, lx, 0.37, lz, mats.wood);
    }
  }
  addFloorShadow(2.5, -1.6, 1.1, 0.75);
  const tippedChair = new THREE19.Group();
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
  addBox(roomGroup, 1.05, 2.1, 0.75, 2.35, 1.05, -3.72, mats.metalDark, true);
  addBox(roomGroup, 0.44, 1.88, 0.04, 2.11, 1.05, -3.33, mats.wallDark);
  addBox(roomGroup, 0.44, 1.88, 0.04, 2.59, 1.05, -3.33, mats.wallDark);
  addFloorShadow(2.35, -3.72, 0.85, 0.65);
  const bloodDisc = new THREE19.Mesh(trackGeo(new THREE19.CircleGeometry(0.95, 20)), mats.blood);
  bloodDisc.rotation.x = -Math.PI * 0.5;
  bloodDisc.position.set(0.3, 0.015, 0.4);
  roomGroup.add(bloodDisc);
  const lampCord = new THREE19.Group();
  lampCord.position.set(0.6, 3.4, -0.2);
  roomGroup.add(lampCord);
  addBox(lampCord, 0.03, 0.85, 0.03, 0, -0.42, 0, mats.metalDark);
  const bulbMesh = new THREE19.Mesh(trackGeo(new THREE19.SphereGeometry(0.08, 10, 8)), mats.bulb);
  bulbMesh.position.set(0, -0.88, 0);
  lampCord.add(bulbMesh);
  const roomLampLight = new THREE19.PointLight("#fbbf24", 11, 18, 1.15);
  roomLampLight.position.set(0, -0.96, 0);
  lampCord.add(roomLampLight);
  const roomFillLight = new THREE19.PointLight("#93c5fd", 2.4, 14, 1.3);
  roomFillLight.position.set(-1.2, 2.2, 1.5);
  roomGroup.add(roomFillLight);
  const moonSpot = new THREE19.SpotLight("#60a5fa", 24, 20, 0.62, 0.65, 1.15);
  moonSpot.position.set(0, 2.3, -5.6);
  moonSpot.target.position.set(0.4, 0, 1);
  roomGroup.add(moonSpot);
  roomGroup.add(moonSpot.target);
  const _look = new THREE19.Vector3();
  return {
    scene,
    camera,
    update: (frame, elapsedWallSec, delta) => {
      const t = frame.elapsedSec;
      if (frame.actIndex === 0) {
        act1Group.visible = true;
        corridorGroup.visible = false;
        roomGroup.visible = false;
        scene.fog = new THREE19.FogExp2("#05070a", 0.03);
        const distTraveled = t < 3.2 ? t * 17.5 : 3.2 * 17.5 + (t - 3.2) * 26.8;
        const carZ = -Math.min(125.6, distTraveled);
        const swerveX = t >= 3.2 && t < 5.85 ? Math.sin((t - 3.2) * 4.5) * Math.min(1.45, (t - 3.2) * 0.65) : 0;
        carGroup.position.set(swerveX, 0, carZ);
        carGroup.rotation.z = -frame.steeringSwerve * 0.09;
        carGroup.rotation.y = -frame.steeringSwerve * 0.14;
        steeringPivot.rotation.z = -frame.steeringSwerve * 1.45;
        speedNeedlePivot.rotation.z = -(frame.speedKmh / 100 * 2.2 - 1.1);
        mats.brakeLamp.emissiveIntensity = frame.brakeWarning ? Math.sin(elapsedWallSec * 18) > 0 ? 2.8 : 0.35 : 0.04;
        const jx = Math.sin(elapsedWallSec * 41) * frame.cameraShake;
        const jy = Math.cos(elapsedWallSec * 53) * frame.cameraShake * 0.7;
        camera.position.set(swerveX - 0.34 + jx, 1.28 + jy, carZ + 0.38);
        _look.set(swerveX * 0.9 - 0.14, 0.94 + jy * 0.5, carZ - 14);
        camera.lookAt(_look);
        camera.rotation.z += Math.sin(elapsedWallSec * 29) * frame.cameraShake * 0.35;
        const sparkPulse = Math.sin(elapsedWallSec * 23) * Math.cos(elapsedWallSec * 39);
        mats.spark.opacity = sparkPulse > 0.55 ? 0.95 : 0;
        for (let s = 0; s < roadSparks.length; s++) {
          roadSparks[s].visible = (s + Math.floor(elapsedWallSec * 8)) % 2 === 0 && mats.spark.opacity > 0.1;
        }
      } else if (frame.actIndex === 1) {
        act1Group.visible = false;
        corridorGroup.visible = true;
        roomGroup.visible = false;
        scene.fog = new THREE19.FogExp2("#07090d", 0.048);
        if (bugCarryGroup.parent !== corridorGroup) {
          corridorGroup.add(bugCarryGroup);
        }
        bugCarryGroup.visible = true;
        peterSlung.visible = true;
        const walkProgress = Math.min(1, (t - 6.4) / 6.2);
        const bugZ = -1.5 - walkProgress * 22;
        const stepBob = Math.abs(Math.sin(t * 4.5)) * 0.08;
        bugCarryGroup.position.set(Math.sin(t * 2.2) * 0.08, stepBob, bugZ);
        updateCharacterPose(bugRig, t > 9.4 && t < 11.1 ? "twitch" : "stalk", t, delta, bugAnimState);
        corridorLights.forEach((pt, idx) => {
          const flk = Math.sin(elapsedWallSec * (17 + idx * 7)) < -0.62 ? 1.2 : 8.5;
          pt.intensity = flk;
        });
        const jx = Math.sin(elapsedWallSec * 19) * frame.cameraShake * 0.4;
        camera.position.set(bugCarryGroup.position.x + 0.95 + jx, 1.34 + stepBob * 0.45, bugZ - 2.15);
        _look.set(bugCarryGroup.position.x - 0.05, 1.34, bugZ + 0.05);
        camera.lookAt(_look);
        camera.rotation.z += 0.14 + Math.sin(t * 2.25) * 0.04;
      } else {
        act1Group.visible = false;
        corridorGroup.visible = false;
        roomGroup.visible = true;
        scene.fog = new THREE19.FogExp2("#06080c", 0.052);
        if (bugCarryGroup.parent !== roomGroup) {
          roomGroup.add(bugCarryGroup);
        }
        peterSlung.visible = false;
        bugCarryGroup.visible = t < 15.8;
        const retreat = Math.max(0, (t - 13.6) * 0.85);
        bugCarryGroup.position.set(0.15, 0, 4.9 + retreat);
        bugRig.root.rotation.y = Math.PI;
        updateCharacterPose(bugRig, "twitch", t, delta, bugAnimState);
        roomDoorPivot.rotation.y = -1.05 * (1 - frame.doorShutProgress);
        lampCord.rotation.z = Math.sin(elapsedWallSec * 1.45) * 0.045;
        const bulbFlicker = Math.sin(elapsedWallSec * 29) * Math.cos(elapsedWallSec * 13) < -0.58 ? 2.8 : 11;
        roomLampLight.intensity = bulbFlicker;
        const standT = Math.min(1, Math.max(0, (t - 12.8) / 3.8));
        const ease = standT * standT * (3 - 2 * standT);
        const idleBreath = frame.phase === "menu" ? Math.sin(elapsedWallSec * 0.6) * 0.14 : 0;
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
    }
  };
}

// src/intro/introTimeline.ts
var INTRO_ACTS = [
  { id: "act1", kicker: "ACT I", label: "Dark Road & Brake Failure", startSec: 0, endSec: 6.4 },
  { id: "act2", kicker: "ACT II", label: "Dragged by Bug", startSec: 6.4, endSec: 12.6 },
  { id: "act3", kicker: "ACT III", label: "Locked Room Awakening", startSec: 12.6, endSec: 18.5 }
];
var INTRO_TOTAL_SEC = 18.5;
function clamp(v, min, max) {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}
function smoothstep2(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
function getIntroSubtitle(t) {
  if (t >= 0.45 && t < 3.15) {
    return "11:42 PM \u2014 Peter drives down the unlit back road...";
  }
  if (t >= 3.25 && t < 5.75) {
    return `Peter: "What the\u2014 the brakes aren't responding! Watch out\u2014!"`;
  }
  if (t >= 7.15 && t < 9.65) {
    return "Something tall and crooked hauls you across the cold concrete...";
  }
  if (t >= 9.75 && t < 12.35) {
    return "Through blurred vision, you see Bug dragging you toward an isolated room.";
  }
  if (t >= 13.35 && t < 16.45) {
    return "Heavy steel slams shut. You wake up trapped inside the dark room.";
  }
  return null;
}
function evaluateIntroFrame(rawElapsedSec) {
  const t = clamp(rawElapsedSec, 0, INTRO_TOTAL_SEC + 10);
  const progress01 = clamp(t / INTRO_TOTAL_SEC, 0, 1);
  let phase = "menu";
  let actIndex = 2;
  if (t < 3.2) {
    phase = "driving";
    actIndex = 0;
  } else if (t < 5.85) {
    phase = "brake_fail";
    actIndex = 0;
  } else if (t < 6.75) {
    phase = "crash_blackout";
    actIndex = 0;
  } else if (t < 12.6) {
    phase = "carried_by_bug";
    actIndex = 1;
  } else if (t < INTRO_TOTAL_SEC) {
    phase = "dropped_in_room";
    actIndex = 2;
  } else {
    phase = "menu";
    actIndex = 2;
  }
  let speedKmh = 0;
  if (t < 3.2) {
    speedKmh = Math.round(54 + smoothstep2(0, 3.2, t) * 10);
  } else if (t < 5.85) {
    speedKmh = Math.round(64 + smoothstep2(3.2, 5.85, t) * 24);
  }
  const brakeWarning = t >= 3.2 && t < 6.1;
  const steeringSwerve = t >= 3.2 && t < 5.85 ? Math.sin((t - 3.2) * 5.6) * smoothstep2(3.2, 4.1, t) * 0.65 : 0;
  let blackoutAlpha = 0;
  if (t < 0.6) {
    blackoutAlpha = 1 - smoothstep2(0, 0.6, t);
  } else if (t >= 5.65 && t < 6.95) {
    if (t < 5.88) blackoutAlpha = smoothstep2(5.65, 5.88, t);
    else if (t < 6.55) blackoutAlpha = 1;
    else blackoutAlpha = 1 - smoothstep2(6.55, 6.95, t);
  } else if (t >= 12.35 && t < 13.25) {
    if (t < 12.62) blackoutAlpha = smoothstep2(12.35, 12.62, t);
    else if (t < 12.88) blackoutAlpha = 1;
    else blackoutAlpha = 1 - smoothstep2(12.88, 13.25, t);
  }
  let eyelidOpen = 1;
  if (t >= 6.55 && t < 12.5) {
    const pulseA = smoothstep2(6.75, 7.35, t);
    const blinkDip = Math.exp(-Math.pow((t - 8.55) / 0.24, 2)) * 0.68 + Math.exp(-Math.pow((t - 10.65) / 0.28, 2)) * 0.55;
    eyelidOpen = clamp(pulseA * (0.86 - blinkDip), 0.14, 1);
  } else if (t >= 12.85 && t < 14.3) {
    eyelidOpen = clamp(0.25 + smoothstep2(12.95, 14.2, t) * 0.75, 0.2, 1);
  }
  let cameraShake = 8e-3;
  if (t >= 3.2 && t < 5.65) {
    cameraShake = 0.018 + smoothstep2(3.2, 5.65, t) * 0.065;
  } else if (t >= 5.65 && t < 6.2) {
    cameraShake = 0.18 * (1 - smoothstep2(5.85, 6.2, t));
  } else if (t >= 6.75 && t < 12.5) {
    cameraShake = 0.02 + Math.abs(Math.sin(t * 4.4)) * 0.022;
  } else if (t >= 12.85 && t < 13.45) {
    cameraShake = 0.09 * (1 - smoothstep2(12.9, 13.45, t));
  }
  const bugVisible = t >= 6.4 && t < 16.2;
  const doorShutProgress = t < 12.6 ? 0 : clamp(smoothstep2(12.6, 13.25, t), 0, 1);
  const menuOpacity = t < 16.4 ? 0 : smoothstep2(16.4, INTRO_TOTAL_SEC, t);
  const menuVisible = menuOpacity > 0.01;
  const act = INTRO_ACTS[actIndex];
  return {
    elapsedSec: t,
    progress01,
    phase,
    actIndex,
    actKicker: act.kicker,
    actLabel: act.label,
    speedKmh,
    brakeWarning,
    steeringSwerve,
    blackoutAlpha,
    eyelidOpen,
    cameraShake,
    bugVisible,
    doorShutProgress,
    subtitle: getIntroSubtitle(t),
    menuVisible,
    menuOpacity
  };
}

// src/sdk/campusWorld.ts
function detectSoftwareWebGL() {
  if (typeof document === "undefined") return false;
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return true;
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}
var EMPTY_OPENED = /* @__PURE__ */ new Set();
function createDebesmscatCampusWorld(options) {
  const { scene, renderer } = options;
  const isSoftwareGl = options.isSoftwareGl ?? detectSoftwareWebGL();
  let activePreset = options.lightingPreset ?? "morgue";
  let flickerEnabled = options.flicker ?? true;
  if (renderer.toneMapping === THREE20.NoToneMapping) {
    renderer.outputColorSpace = THREE20.SRGBColorSpace;
    renderer.toneMapping = THREE20.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
  }
  let createdEnvTexture = null;
  if (!scene.environment) {
    const pmremGenerator = new THREE20.PMREMGenerator(renderer);
    createdEnvTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = createdEnvTexture;
    pmremGenerator.dispose();
  }
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const group = new THREE20.Group();
  group.name = "DEBESMSCAT_Campus_World";
  scene.add(group);
  const lightingRig = createHouseLighting(isSoftwareGl);
  group.add(lightingRig.group);
  lightingRig.configureForMode("campus");
  lightingRig.applyPreset(activePreset, scene);
  const campusRig = buildCampusGrounds(maxAnisotropy, isSoftwareGl);
  group.add(campusRig.group);
  const extraCampusRig = buildExtraCampusBuildings(maxAnisotropy, isSoftwareGl);
  group.add(extraCampusRig.group);
  const plazaRig = buildPlazaBuilding(maxAnisotropy, isSoftwareGl);
  plazaRig.setStandaloneGroundVisible(false);
  plazaRig.setFloorView("all", false);
  plazaRig.group.position.set(
    CAMPUS_LOT_TRANSFORMS.plaza.x,
    CAMPUS_LOT_TRANSFORMS.plaza.y,
    CAMPUS_LOT_TRANSFORMS.plaza.z
  );
  plazaRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.plaza.rotY;
  group.add(plazaRig.group);
  const coeRig = buildCoeBuilding(maxAnisotropy, isSoftwareGl);
  coeRig.setStandaloneGroundVisible(false);
  coeRig.setCutaway(false);
  coeRig.group.position.set(
    CAMPUS_LOT_TRANSFORMS.coe.x,
    CAMPUS_LOT_TRANSFORMS.coe.y,
    CAMPUS_LOT_TRANSFORMS.coe.z
  );
  coeRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.coe.rotY;
  group.add(coeRig.group);
  const osasRig = buildOsasBuilding(maxAnisotropy, isSoftwareGl);
  osasRig.setStandaloneGroundVisible(false);
  osasRig.setCutaway(false);
  osasRig.group.position.set(
    CAMPUS_LOT_TRANSFORMS.osas.x,
    CAMPUS_LOT_TRANSFORMS.osas.y,
    CAMPUS_LOT_TRANSFORMS.osas.z
  );
  osasRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.osas.rotY;
  group.add(osasRig.group);
  const houseRig = buildHorrorHouse(maxAnisotropy, isSoftwareGl, "4");
  houseRig.setStandaloneGroundVisible(false);
  houseRig.setFloorView("all", false);
  houseRig.group.position.set(
    CAMPUS_LOT_TRANSFORMS.house.x,
    CAMPUS_LOT_TRANSFORMS.house.y,
    CAMPUS_LOT_TRANSFORMS.house.z
  );
  houseRig.group.rotation.y = CAMPUS_LOT_TRANSFORMS.house.rotY;
  group.add(houseRig.group);
  const colliders = buildCampusColliders();
  void buildHouseColliders;
  return {
    group,
    lightingRig,
    colliders,
    hideCabinets: CAMPUS_HIDE_CABINETS,
    spawnPosition: CAMPUS_CONSTANTS.spawnPosition,
    spawnYaw: CAMPUS_CONSTANTS.spawnYaw,
    playerHeight: CAMPUS_CONSTANTS.playerHeight,
    playerRadius: CAMPUS_CONSTANTS.playerRadius,
    stepPlayer: (currX, currZ, currFloor, nextX, nextZ, radius = CAMPUS_CONSTANTS.playerRadius) => stepCampusWalkMovement(currX, currZ, currFloor, nextX, nextZ, radius, colliders),
    getRoomLabel: (x, z, floor, onStairs = false) => getCampusRoomLabelAt(x, z, floor, onStairs),
    setLightingPreset: (preset) => {
      activePreset = preset;
      lightingRig.applyPreset(preset, scene);
    },
    setFlicker: (enabled) => {
      flickerEnabled = enabled;
    },
    setFlashlight: (enabled, pos, lookTarget) => {
      lightingRig.flashlight.intensity = enabled && activePreset !== "daylight" ? 5.6 : 0;
      if (pos) {
        if (Array.isArray(pos)) {
          lightingRig.flashlight.position.set(pos[0], pos[1], pos[2]);
        } else {
          lightingRig.flashlight.position.copy(pos);
        }
      }
      if (lookTarget) {
        if (Array.isArray(lookTarget)) {
          lightingRig.flashlight.target.position.set(
            lookTarget[0],
            lookTarget[1],
            lookTarget[2]
          );
        } else {
          lightingRig.flashlight.target.position.copy(lookTarget);
        }
      }
    },
    update: (elapsed, delta, focusX = 0, focusZ = 90) => {
      const isNight = activePreset !== "daylight";
      lightingRig.updateFlicker(elapsed, flickerEnabled, activePreset);
      campusRig.update(elapsed, isNight, flickerEnabled);
      extraCampusRig.update(elapsed, flickerEnabled, isNight, focusX, focusZ);
      const nearPlaza = Math.hypot(
        focusX - CAMPUS_LOT_TRANSFORMS.plaza.x,
        focusZ - CAMPUS_LOT_TRANSFORMS.plaza.z
      ) < 58;
      const nearCoe = Math.hypot(focusX - CAMPUS_LOT_TRANSFORMS.coe.x, focusZ - CAMPUS_LOT_TRANSFORMS.coe.z) < 58;
      const nearOsas = Math.hypot(focusX - CAMPUS_LOT_TRANSFORMS.osas.x, focusZ - CAMPUS_LOT_TRANSFORMS.osas.z) < 58;
      plazaRig.update(elapsed, flickerEnabled, isNight, nearPlaza);
      coeRig.update(elapsed, flickerEnabled, isNight, nearCoe);
      osasRig.update(elapsed, flickerEnabled, isNight, nearOsas);
      houseRig.update(
        elapsed,
        delta,
        flickerEnabled,
        {
          openedIds: EMPTY_OPENED,
          hidingId: null,
          nearbyId: null,
          walkedInId: null,
          exitUnlocked: true
        },
        isNight
      );
    },
    dispose: () => {
      scene.remove(group);
      group.remove(lightingRig.group);
      campusRig.dispose();
      extraCampusRig.dispose();
      plazaRig.dispose();
      coeRig.dispose();
      osasRig.dispose();
      houseRig.dispose();
      if (createdEnvTexture) {
        if (scene.environment === createdEnvTexture) {
          scene.environment = null;
        }
        createdEnvTexture.dispose();
      }
    }
  };
}
export {
  CAMPUS_CONSTANTS,
  CAMPUS_HIDE_CABINETS,
  EXTRA_CAMPUS_LOTS,
  INTRO_TOTAL_SEC,
  createDebesmscatCampusWorld,
  createStoryIntroScene,
  detectSoftwareWebGL,
  evaluateIntroFrame
};
