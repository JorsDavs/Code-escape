import * as THREE from 'three';
import { CAMPUS_LOCKED_DOOR_SPECS } from './campusLayout';
import {
  BagItemKind,
  CAMPUS_CODE_CHALLENGES,
  CAMPUS_KEY_PICKUPS,
  isBagPickupVisible,
  isChallengeAvailable,
  isKeyPickupVisible,
  STARTER_BAG_PICKUPS,
} from '../game/codeEscapeEngine';
import { CAMPUS_PAPER_CLUES } from '../game/paperClues';
import {
  CAMPUS_BATTERY_PACKS,
  CAMPUS_BREAKER_BOXES,
  getRequiredBreakerForChallenge,
} from '../game/survivalRules';

export interface CampusInteractablesState {
  unlockedDoors: ReadonlySet<string>;
  collectedBagItems: ReadonlySet<BagItemKind>;
  collectedClueIds?: ReadonlySet<string>;
  collectedKeyIds: ReadonlySet<string>;
  solvedChallengeIds: ReadonlySet<string>;
  collectedBatteryIds?: ReadonlySet<string>;
  flippedBreakerIds?: ReadonlySet<string>;
}

export interface CampusInteractablesRig {
  group: THREE.Group;
  triangleCount: number;
  update: (elapsed: number, state: CampusInteractablesState) => void;
  dispose: () => void;
}

export function buildCampusInteractables(): CampusInteractablesRig {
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

  const group = new THREE.Group();
  group.name = 'DEBESMSCAT_CodeEscape_Interactables';

  // Shared materials
  const steelFrameMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.55, metalness: 0.68 })
  );
  const doorPanelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x242934, roughness: 0.48, metalness: 0.62 })
  );
  const bronzeLockMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.35, metalness: 0.8 })
  );
  const redLockStripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf87171,
      emissive: 0xef4444,
      emissiveIntensity: 2.6,
      roughness: 0.25,
    })
  );
  const emeraldStripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6ee7b7,
      emissive: 0x10b981,
      emissiveIntensity: 2.2,
      roughness: 0.25,
    })
  );

  const crateWoodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5c432b, roughness: 0.86, metalness: 0.04 })
  );
  const crateTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2f2318, roughness: 0.82, metalness: 0.14 })
  );
  const stoneLegMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4b5158, roughness: 0.9, metalness: 0.05 })
  );
  const consoleDeskMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x171b24, roughness: 0.55, metalness: 0.55 })
  );
  const keyboardMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f1218, roughness: 0.7, metalness: 0.3 })
  );

  const mapPaperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      emissive: 0x0369a1,
      emissiveIntensity: 0.18,
      roughness: 0.72,
    })
  );
  const mapLineMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.75 })
  );
  const flashlightBodyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2b313d, roughness: 0.35, metalness: 0.75 })
  );
  const flashlightLensMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.8,
      roughness: 0.15,
    })
  );

  const goldKeyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xa16207,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.85,
    })
  );
  const masterKeyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf87171,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.7,
      roughness: 0.22,
      metalness: 0.86,
    })
  );
  const keyTagMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b2818, roughness: 0.75 })
  );

  const cluePaperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7f0df,
      emissive: 0x9c7c46,
      emissiveIntensity: 0.24,
      roughness: 0.86,
      metalness: 0.0,
    })
  );
  const clueInkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.9 })
  );
  const clueStampOverrideMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
      roughness: 0.65,
    })
  );
  const clueStampNormalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.18,
      roughness: 0.7,
    })
  );

  // --------------------------------------------------------------------------
  // 0. PERMANENT GROUNDED OUTDOOR SURFACES (Guard Desk, Crates, Bench, Map Table)
  //    These stay permanently in the world even after items are picked up.
  // --------------------------------------------------------------------------
  const outdoorSurfaces = new THREE.Group();
  outdoorSurfaces.name = 'GroundedPickupSurfaces';
  group.add(outdoorSurfaces);

  const addWoodenCrate = (x: number, yBase: number, z: number, w: number, h: number, d: number, yaw = 0) => {
    const cg = new THREE.Group();
    cg.position.set(x, yBase, z);
    cg.rotation.y = yaw;
    outdoorSurfaces.add(cg);

    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), crateWoodMat);
    body.position.y = h * 0.5;
    cg.add(body);

    const topTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.03, 0.04, d + 0.03)),
      crateTrimMat
    );
    topTrim.position.y = h - 0.02;
    cg.add(topTrim);

    const midBand = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.02, 0.05, d + 0.02)),
      crateTrimMat
    );
    midBand.position.y = h * 0.45;
    cg.add(midBand);
  };

  const addOutdoorTable = (x: number, yBase: number, z: number, w: number, topH: number, d: number) => {
    const tg = new THREE.Group();
    tg.position.set(x, yBase, z);
    outdoorSurfaces.add(tg);

    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.05, d)), crateWoodMat);
    top.position.y = topH - 0.025;
    tg.add(top);

    const legH = topH - 0.05;
    const legGeo = trackGeo(new THREE.BoxGeometry(0.06, legH, 0.06));
    for (const lx of [-w * 0.42, w * 0.42]) {
      for (const lz of [-d * 0.38, d * 0.38]) {
        const leg = new THREE.Mesh(legGeo, crateTrimMat);
        leg.position.set(lx, legH * 0.5, lz);
        tg.add(leg);
      }
    }
  };

  // Main Gate Guard Desk (holds clue-gate-warning at [-4.65, 0.76, 317.5])
  addOutdoorTable(-4.65, 0, 317.5, 0.86, 0.76, 0.56);
  // Grounded battery security lantern on the corner of the Main Gate Guard Desk
  {
    const lanternGroup = new THREE.Group();
    lanternGroup.position.set(-4.35, 0.76, 317.34);
    outdoorSurfaces.add(lanternGroup);

    const lanternBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.065, 0.075, 0.04, 10)),
      crateTrimMat
    );
    lanternBase.position.y = 0.02;
    lanternGroup.add(lanternBase);

    const lanternGlobe = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.045, 0.05, 0.11, 10)),
      flashlightLensMat
    );
    lanternGlobe.position.y = 0.095;
    lanternGroup.add(lanternGlobe);

    const lanternCap = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.075, 0.045, 10)),
      crateTrimMat
    );
    lanternCap.position.y = 0.172;
    lanternGroup.add(lanternCap);

    const guardDeskLight = new THREE.PointLight(0xffb86b, 1.45, 4.6, 2);
    guardDeskLight.position.set(0, 0.24, 0.06);
    lanternGroup.add(guardDeskLight);
  }
  // Supply Crate beside overturned tricycle #047 (holds clue-hollow-keeper at [4.55, 0.44, 314.8])
  addWoodenCrate(4.55, 0, 314.8, 0.68, 0.44, 0.54, 0.14);
  // West Turnout Wooden Bench North of Rice Field (holds clue-map-location at [-8.2, 0.52, 245.5])
  {
    const bg = new THREE.Group();
    bg.position.set(-8.2, 0, 245.5);
    outdoorSurfaces.add(bg);
    const plank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 0.06, 0.52)), crateWoodMat);
    plank.position.y = 0.49;
    bg.add(plank);
    const legGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.46, 0.48));
    for (const lx of [-0.46, 0.46]) {
      const leg = new THREE.Mesh(legGeo, stoneLegMat);
      leg.position.set(lx, 0.23, 0);
      bg.add(leg);
    }
  }
  // East Alley Supply Crate (holds bag-flashlight at [11.2, 0.56, 135.0])
  addWoodenCrate(11.2, 0, 135.0, 0.82, 0.56, 0.62, -0.18);
  // Roundabout Caretaker Table (holds bag-campus-map at [0.0, 0.74, 29.5], grounded on island grass y=0.19)
  addOutdoorTable(0.0, 0.19, 29.5, 0.96, 0.55, 0.64);
  // East Woods Supply Crate off North shoulder of Paved Branch Road (holds key-student-center at [29.5, 0.48, 86.5])
  addWoodenCrate(29.5, 0, 86.5, 0.68, 0.48, 0.54, 0.28);

  // --------------------------------------------------------------------------
  // 1. LOCKED BUILDING SECURITY DOORS
  // --------------------------------------------------------------------------
  interface DoorRigItem {
    id: string;
    hinge: THREE.Group;
    stripFront: THREE.Mesh;
    stripBack: THREE.Mesh;
    lockBlock: THREE.Mesh;
    openProgress: number;
  }
  const doorRigs: DoorRigItem[] = [];
  const postGeo = trackGeo(new THREE.BoxGeometry(0.11, 2.38, 0.16));
  const stripGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.56, 0.04));
  const lockBoxGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.24, 0.16));

  for (const door of CAMPUS_LOCKED_DOOR_SPECS) {
    const dg = new THREE.Group();
    dg.name = `LockedDoor_${door.id}`;
    dg.position.set(door.doorX, door.yBase, door.doorZ);
    dg.rotation.y = door.rotY;
    group.add(dg);

    const hw = door.doorWidth * 0.5;
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, steelFrameMat);
      post.position.set(sx * hw, door.doorHeight * 0.5, 0);
      dg.add(post);
    }
    const lintel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(door.doorWidth + 0.18, 0.12, 0.18)),
      steelFrameMat
    );
    lintel.position.set(0, door.doorHeight + 0.04, 0);
    dg.add(lintel);

    const hinge = new THREE.Group();
    hinge.position.set(-hw + 0.05, 0, 0);
    dg.add(hinge);

    const leafW = Math.max(0.7, door.doorWidth - 0.1);
    const panel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(leafW, door.doorHeight - 0.06, 0.08)),
      doorPanelMat
    );
    panel.position.set(leafW * 0.5, (door.doorHeight - 0.06) * 0.5, 0);
    hinge.add(panel);

    const lockBlock = new THREE.Mesh(lockBoxGeo, bronzeLockMat);
    lockBlock.position.set(leafW - 0.18, 1.08, 0);
    hinge.add(lockBlock);

    const stripFront = new THREE.Mesh(stripGeo, redLockStripMat);
    stripFront.position.set(leafW - 0.18, 1.48, 0.055);
    hinge.add(stripFront);

    const stripBack = new THREE.Mesh(stripGeo, redLockStripMat);
    stripBack.position.set(leafW - 0.18, 1.48, -0.055);
    hinge.add(stripBack);

    doorRigs.push({
      id: door.id,
      hinge,
      stripFront,
      stripBack,
      lockBlock,
      openProgress: 0,
    });
  }

  // --------------------------------------------------------------------------
  // 2. GROUNDED STARTER BAG PICKUPS (Flashlight on crate -> Map flat on table)
  // --------------------------------------------------------------------------
  interface BagPickupRig {
    itemKind: BagItemKind;
    wrapper: THREE.Group;
  }
  const bagPickupRigs: BagPickupRig[] = [];

  for (const item of STARTER_BAG_PICKUPS) {
    const [px, py, pz] = item.position;
    const wrapper = new THREE.Group();
    wrapper.name = `BagPickupWrapper_${item.itemKind}`;
    wrapper.position.set(px, py, pz);
    group.add(wrapper);

    const propGroup = new THREE.Group();
    propGroup.name = `StarterBagItem_${item.itemKind}`;
    wrapper.add(propGroup);

    if (item.itemKind === 'map') {
      propGroup.rotation.y = 0.08;
      const sheet = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.48, 0.01, 0.34)),
        mapPaperMat
      );
      sheet.position.y = 0.006;
      propGroup.add(sheet);

      const gridA = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.36, 0.003, 0.02)),
        mapLineMat
      );
      gridA.position.set(0, 0.012, -0.04);
      propGroup.add(gridA);

      const gridB = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.02, 0.003, 0.24)),
        mapLineMat
      );
      gridB.position.set(-0.04, 0.012, 0);
      propGroup.add(gridB);

      const compassWeight = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.022, 12)),
        bronzeLockMat
      );
      compassWeight.position.set(0.16, 0.02, 0.1);
      propGroup.add(compassWeight);
    } else {
      propGroup.rotation.y = 0.42;
      propGroup.position.y = 0.056;

      const body = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.05, 0.046, 0.32, 12)),
        flashlightBodyMat
      );
      body.rotation.z = Math.PI * 0.5;
      propGroup.add(body);

      const head = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.072, 0.056, 0.085, 12)),
        flashlightBodyMat
      );
      head.rotation.z = Math.PI * 0.5;
      head.position.set(0.17, 0.012, 0);
      propGroup.add(head);

      const lens = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.064, 0.064, 0.018, 12)),
        flashlightLensMat
      );
      lens.rotation.z = Math.PI * 0.5;
      lens.position.set(0.215, 0.012, 0);
      propGroup.add(lens);
    }

    bagPickupRigs.push({ itemKind: item.itemKind, wrapper });
  }

  // --------------------------------------------------------------------------
  // 3. GROUNDED KEY PICKUPS (Lying flat on desks, counters, tables & crates)
  // --------------------------------------------------------------------------
  interface KeyPickupRig {
    id: string;
    wrapper: THREE.Group;
  }
  const keyPickupRigs: KeyPickupRig[] = [];
  const keyBowGeo = trackGeo(new THREE.TorusGeometry(0.068, 0.016, 8, 16));
  const keyShaftGeo = trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.21, 8));
  const keyToothGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.022, 0.018));
  const keyTagGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.014, 0.052));

  for (let i = 0; i < CAMPUS_KEY_PICKUPS.length; i++) {
    const kp = CAMPUS_KEY_PICKUPS[i];
    const isMaster = kp.id === 'key-main-gate';
    const keyMat = isMaster ? masterKeyMat : goldKeyMat;

    const wrapper = new THREE.Group();
    wrapper.name = `KeyPickup_${kp.id}`;
    wrapper.position.set(kp.position[0], kp.position[1], kp.position[2]);
    group.add(wrapper);

    const restingKey = new THREE.Group();
    restingKey.rotation.y = ((i * 53) % 11) * 0.38 - 1.2;
    if (isMaster) restingKey.scale.setScalar(1.25);
    wrapper.add(restingKey);

    const flatMetal = new THREE.Group();
    flatMetal.rotation.x = Math.PI * 0.5;
    flatMetal.position.y = 0.018;
    restingKey.add(flatMetal);

    const bow = new THREE.Mesh(keyBowGeo, keyMat);
    bow.position.y = 0.095;
    flatMetal.add(bow);

    const shaft = new THREE.Mesh(keyShaftGeo, keyMat);
    shaft.position.y = -0.065;
    flatMetal.add(shaft);

    const tooth1 = new THREE.Mesh(keyToothGeo, keyMat);
    tooth1.position.set(0.03, -0.135, 0);
    flatMetal.add(tooth1);

    const tooth2 = new THREE.Mesh(keyToothGeo, keyMat);
    tooth2.position.set(0.025, -0.088, 0);
    tooth2.scale.x = 0.72;
    flatMetal.add(tooth2);

    const tag = new THREE.Mesh(keyTagGeo, keyTagMat);
    tag.position.set(-0.085, 0.008, -0.115);
    tag.rotation.y = 0.36;
    restingKey.add(tag);

    keyPickupRigs.push({ id: kp.id, wrapper });
  }

  // --------------------------------------------------------------------------
  // 3b. GROUNDED PAPER CLUES / FIELD NOTES (Lying flat on desks & crates)
  // --------------------------------------------------------------------------
  const clueSheetGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.008, 0.36));
  const clueLineGeo = trackGeo(new THREE.BoxGeometry(0.19, 0.003, 0.016));
  const clueStampGeo = trackGeo(new THREE.BoxGeometry(0.075, 0.004, 0.05));

  interface PaperClueRig {
    id: string;
    wrapper: THREE.Group;
  }
  const paperClueRigs: PaperClueRig[] = [];

  for (let i = 0; i < CAMPUS_PAPER_CLUES.length; i++) {
    const clue = CAMPUS_PAPER_CLUES[i];
    const wrapper = new THREE.Group();
    wrapper.name = `PaperClue_${clue.id}`;
    wrapper.position.set(clue.position[0], clue.position[1], clue.position[2]);
    group.add(wrapper);

    const sheetGroup = new THREE.Group();
    sheetGroup.position.y = 0.005;
    sheetGroup.rotation.y = (((i * 41) % 9) - 4) * 0.09;
    wrapper.add(sheetGroup);

    const sheet = new THREE.Mesh(clueSheetGeo, cluePaperMat);
    sheetGroup.add(sheet);

    for (let l = 0; l < 4; l++) {
      const line = new THREE.Mesh(clueLineGeo, clueInkMat);
      line.position.set(-0.015, 0.0055, -0.09 + l * 0.052);
      if (l === 3) line.scale.x = 0.65;
      sheetGroup.add(line);
    }

    const stamp = new THREE.Mesh(
      clueStampGeo,
      clue.category === 'override' ? clueStampOverrideMat : clueStampNormalMat
    );
    stamp.position.set(0.075, 0.006, 0.115);
    stamp.rotation.y = -0.14;
    sheetGroup.add(stamp);

    paperClueRigs.push({ id: clue.id, wrapper });
  }

  // --------------------------------------------------------------------------
  // 4. INTERACTIVE CODE TERMINAL CONSOLES
  // --------------------------------------------------------------------------
  const screenAvailMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  const screenBossMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf87171 }));
  const screenSolvedMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x34d399 }));
  const screenLockedMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x475569 }));

  const beaconAvailMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  const beaconBossMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
  const beaconSolvedMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x34d399 }));
  const beaconLockedMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x64748b }));

  interface TerminalRig {
    id: string;
    isBoss: boolean;
    screenFront: THREE.Mesh;
    screenBack: THREE.Mesh;
    beaconOrb: THREE.Mesh;
  }
  const terminalRigs: TerminalRig[] = [];
  const standPillarGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.92, 0.16));
  const deskTopGeo = trackGeo(new THREE.BoxGeometry(0.76, 0.08, 0.48));
  const crtShellGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.42, 0.32));
  const crtScreenGeo = trackGeo(new THREE.PlaneGeometry(0.46, 0.32));
  const kbGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.04, 0.16));
  const beaconPoleGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6));
  const beaconOrbGeo = trackGeo(new THREE.SphereGeometry(0.075, 10, 8));

  for (const ch of CAMPUS_CODE_CHALLENGES) {
    const cg = new THREE.Group();
    cg.name = `CodeTerminal_${ch.id}`;
    cg.position.set(ch.position[0], ch.position[1], ch.position[2]);
    group.add(cg);

    const pillar = new THREE.Mesh(standPillarGeo, consoleDeskMat);
    pillar.position.y = 0.46;
    cg.add(pillar);

    const desk = new THREE.Mesh(deskTopGeo, consoleDeskMat);
    desk.position.y = 0.94;
    cg.add(desk);

    const kb = new THREE.Mesh(kbGeo, keyboardMat);
    kb.position.set(0, 0.99, 0.12);
    cg.add(kb);

    const shell = new THREE.Mesh(crtShellGeo, consoleDeskMat);
    shell.position.set(0, 1.18, -0.08);
    cg.add(shell);

    const initScreenMat = ch.isBoss ? screenBossMat : screenAvailMat;
    const screenFront = new THREE.Mesh(crtScreenGeo, initScreenMat);
    screenFront.position.set(0, 1.18, 0.085);
    cg.add(screenFront);

    const screenBack = new THREE.Mesh(crtScreenGeo, initScreenMat);
    screenBack.position.set(0, 1.18, -0.245);
    screenBack.rotation.y = Math.PI;
    cg.add(screenBack);

    const bPole = new THREE.Mesh(beaconPoleGeo, consoleDeskMat);
    bPole.position.set(0.28, 1.24, -0.1);
    cg.add(bPole);

    const orb = new THREE.Mesh(beaconOrbGeo, ch.isBoss ? beaconBossMat : beaconAvailMat);
    orb.position.set(0.28, 1.56, -0.1);
    cg.add(orb);

    terminalRigs.push({
      id: ch.id,
      isBoss: Boolean(ch.isBoss),
      screenFront,
      screenBack,
      beaconOrb: orb,
    });
  }

  // --------------------------------------------------------------------------
  // 5. GROUNDED INDUSTRIAL BATTERY PACKS (on desks & crates, +50% charge)
  // --------------------------------------------------------------------------
  const batCasingMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f2936, roughness: 0.42, metalness: 0.55 })
  );
  const batLabelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    })
  );
  const batStripMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  const batBodyGeo = trackGeo(new THREE.BoxGeometry(0.21, 0.11, 0.13));
  const batBandGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.04, 0.135));
  const batCellStripGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.012, 0.025));
  const batTermGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.025, 8));

  const batteryPackRigs: Array<{ id: string; wrapper: THREE.Group }> = [];
  for (let i = 0; i < CAMPUS_BATTERY_PACKS.length; i++) {
    const bp = CAMPUS_BATTERY_PACKS[i];
    const wrapper = new THREE.Group();
    wrapper.name = `BatteryPack_${bp.id}`;
    wrapper.position.set(bp.position[0], bp.position[1], bp.position[2]);
    wrapper.rotation.y = (((i * 29) % 7) - 3) * 0.16;
    group.add(wrapper);

    const body = new THREE.Mesh(batBodyGeo, batCasingMat);
    body.position.y = 0.055;
    wrapper.add(body);

    const band = new THREE.Mesh(batBandGeo, batLabelMat);
    band.position.y = 0.056;
    wrapper.add(band);

    const strip = new THREE.Mesh(batCellStripGeo, batStripMat);
    strip.position.set(0, 0.114, 0.025);
    wrapper.add(strip);

    for (const sx of [-0.055, 0.055]) {
      const term = new THREE.Mesh(batTermGeo, steelFrameMat);
      term.position.set(sx, 0.122, -0.032);
      wrapper.add(term);
    }

    batteryPackRigs.push({ id: bp.id, wrapper });
  }

  // --------------------------------------------------------------------------
  // 6. GROUNDED BUILDING BREAKER BOXES (Pedestal panels with animated switch)
  // --------------------------------------------------------------------------
  const breakerCabinetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2a313d, roughness: 0.5, metalness: 0.65 })
  );
  const breakerHazardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x92400e,
      emissiveIntensity: 0.25,
      roughness: 0.55,
    })
  );
  const breakerRedLedMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xf87171 })
  );
  const breakerGreenLedMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x34d399 })
  );

  const brkBaseGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.08, 0.36));
  const brkPostGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 0.92, 10));
  const brkBoxGeo = trackGeo(new THREE.BoxGeometry(0.48, 0.64, 0.24));
  const brkDoorTrimGeo = trackGeo(new THREE.BoxGeometry(0.4, 0.06, 0.02));
  const brkLedGeo = trackGeo(new THREE.SphereGeometry(0.042, 8, 8));
  const brkLeverArmGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.24, 0.045));
  const brkLeverKnobGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.1, 8));

  interface BreakerBoxRig {
    id: string;
    leverPivot: THREE.Group;
    ledFront: THREE.Mesh;
    ledBack: THREE.Mesh;
    leverRatio: number;
  }
  const breakerBoxRigs: BreakerBoxRig[] = [];

  for (const brk of CAMPUS_BREAKER_BOXES) {
    const bg = new THREE.Group();
    bg.name = `BreakerBox_${brk.id}`;
    bg.position.set(brk.position[0], brk.position[1], brk.position[2]);
    group.add(bg);

    const base = new THREE.Mesh(brkBaseGeo, steelFrameMat);
    base.position.y = 0.04;
    bg.add(base);

    const post = new THREE.Mesh(brkPostGeo, steelFrameMat);
    post.position.y = 0.52;
    bg.add(post);

    const cabinet = new THREE.Mesh(brkBoxGeo, breakerCabinetMat);
    cabinet.position.y = 1.24;
    bg.add(cabinet);

    const hazardFront = new THREE.Mesh(brkDoorTrimGeo, breakerHazardMat);
    hazardFront.position.set(0, 1.44, 0.125);
    bg.add(hazardFront);

    const hazardBack = new THREE.Mesh(brkDoorTrimGeo, breakerHazardMat);
    hazardBack.position.set(0, 1.44, -0.125);
    bg.add(hazardBack);

    const ledFront = new THREE.Mesh(brkLedGeo, breakerRedLedMat);
    ledFront.position.set(0.14, 1.32, 0.13);
    bg.add(ledFront);

    const ledBack = new THREE.Mesh(brkLedGeo, breakerRedLedMat);
    ledBack.position.set(-0.14, 1.32, -0.13);
    bg.add(ledBack);

    const leverPivot = new THREE.Group();
    leverPivot.position.set(0.26, 1.24, 0);
    bg.add(leverPivot);

    const leverArm = new THREE.Mesh(brkLeverArmGeo, steelFrameMat);
    leverArm.position.set(0.02, 0.1, 0);
    leverPivot.add(leverArm);

    const leverKnob = new THREE.Mesh(brkLeverKnobGeo, redLockStripMat);
    leverKnob.rotation.z = Math.PI * 0.5;
    leverKnob.position.set(0.045, 0.22, 0);
    leverPivot.add(leverKnob);

    breakerBoxRigs.push({
      id: brk.id,
      leverPivot,
      ledFront,
      ledBack,
      leverRatio: 0,
    });
  }

  // --------------------------------------------------------------------------
  // 7. HORROR POLISH: 3F HAUNTED HOUSE CLAW MARKS & WARNING DECALS
  // --------------------------------------------------------------------------
  const bloodDecalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c0d0d,
      emissive: 0x240404,
      emissiveIntensity: 0.25,
      roughness: 0.55,
      metalness: 0.05,
    })
  );
  const clawDecalGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.008, 0.72));
  const stainDecalGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.54, 0.008, 12));
  const houseHorrorGroup = new THREE.Group();
  houseHorrorGroup.name = 'House3F_HorrorDecals';
  // House sits at x=52, y=0.16, z=91 facing south (-Z direction in world because rotY = PI)
  houseHorrorGroup.position.set(52, 0.175, 84.5);
  group.add(houseHorrorGroup);

  for (let c = 0; c < 3; c++) {
    const claw = new THREE.Mesh(clawDecalGeo, bloodDecalMat);
    claw.position.set(-0.22 + c * 0.14, 0.005, 0.35);
    claw.rotation.y = 0.22;
    houseHorrorGroup.add(claw);
  }
  const porchStain = new THREE.Mesh(stainDecalGeo, bloodDecalMat);
  porchStain.position.set(0.45, 0.004, -0.45);
  porchStain.scale.set(1.25, 1, 0.78);
  houseHorrorGroup.add(porchStain);

  let triangleCount = 0;
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const geo = obj.geometry;
      triangleCount += geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
    }
  });

  return {
    group,
    triangleCount: Math.round(triangleCount),
    update: (elapsed: number, state: CampusInteractablesState) => {
      // Doors
      for (const dr of doorRigs) {
        const isOpen = state.unlockedDoors.has(dr.id);
        const target = isOpen ? 1 : 0;
        dr.openProgress += (target - dr.openProgress) * 0.16;
        dr.hinge.rotation.y = dr.openProgress * 1.42;
        const targetMat = isOpen ? emeraldStripMat : redLockStripMat;
        if (dr.stripFront.material !== targetMat) {
          dr.stripFront.material = targetMat;
          dr.stripBack.material = targetMat;
        }
        dr.lockBlock.visible = !isOpen;
      }

      // Grounded Bag Items (Flashlight on crate -> Campus Map on table)
      for (let i = 0; i < bagPickupRigs.length; i++) {
        const bp = bagPickupRigs[i];
        const spec = STARTER_BAG_PICKUPS[i];
        bp.wrapper.visible = isBagPickupVisible(spec, state.collectedBagItems);
      }

      // Grounded Key Pickups
      for (let i = 0; i < keyPickupRigs.length; i++) {
        const kr = keyPickupRigs[i];
        const spec = CAMPUS_KEY_PICKUPS[i];
        kr.wrapper.visible = isKeyPickupVisible(
          spec,
          state.collectedKeyIds,
          state.solvedChallengeIds,
          state.collectedBagItems
        );
      }

      // Grounded Paper Clues
      for (let i = 0; i < paperClueRigs.length; i++) {
        const pr = paperClueRigs[i];
        pr.wrapper.visible = !state.collectedClueIds?.has(pr.id);
      }

      // Grounded Battery Packs
      for (let i = 0; i < batteryPackRigs.length; i++) {
        const bpr = batteryPackRigs[i];
        bpr.wrapper.visible = !state.collectedBatteryIds?.has(bpr.id);
      }

      // Grounded Breaker Boxes
      for (let i = 0; i < breakerBoxRigs.length; i++) {
        const br = breakerBoxRigs[i];
        const flipped = Boolean(state.flippedBreakerIds?.has(br.id));
        const targetRatio = flipped ? 1 : 0;
        br.leverRatio += (targetRatio - br.leverRatio) * 0.18;
        // Down = tripped (-0.85 rad), Up = powered (+0.78 rad)
        br.leverPivot.rotation.x = -0.85 + br.leverRatio * 1.63;
        const blinkOn = Math.sin(elapsed * 4.5 + i) > 0;
        const ledMat = flipped
          ? breakerGreenLedMat
          : blinkOn
            ? breakerRedLedMat
            : screenLockedMat;
        if (br.ledFront.material !== ledMat) {
          br.ledFront.material = ledMat;
          br.ledBack.material = ledMat;
        }
      }

      // Terminal Consoles (dimmed while required breaker is tripped)
      for (let i = 0; i < terminalRigs.length; i++) {
        const tr = terminalRigs[i];
        const solved = state.solvedChallengeIds.has(tr.id);
        const avail = isChallengeAvailable(CAMPUS_CODE_CHALLENGES[i], state.solvedChallengeIds);
        const breakerTripped = state.flippedBreakerIds
          ? Boolean(getRequiredBreakerForChallenge(tr.id, state.flippedBreakerIds))
          : false;
        const nextScreenMat = solved
          ? screenSolvedMat
          : !avail || breakerTripped
            ? screenLockedMat
            : tr.isBoss
              ? screenBossMat
              : screenAvailMat;
        const nextBeaconMat = solved
          ? beaconSolvedMat
          : !avail || breakerTripped
            ? beaconLockedMat
            : tr.isBoss
              ? beaconBossMat
              : beaconAvailMat;
        if (tr.screenFront.material !== nextScreenMat) {
          tr.screenFront.material = nextScreenMat;
          tr.screenBack.material = nextScreenMat;
        }
        if (tr.beaconOrb.material !== nextBeaconMat) {
          tr.beaconOrb.material = nextBeaconMat;
        }
        const scalePulse =
          tr.isBoss && avail && !breakerTripped && !solved
            ? 1 + Math.abs(Math.sin(elapsed * 4.2)) * 0.28
            : 1;
        tr.beaconOrb.scale.setScalar(scalePulse);
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
