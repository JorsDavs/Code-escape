import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCampusColliders,
  CAMPUS_CONSTANTS,
  CAMPUS_LOCKED_DOOR_SPECS,
  CampusLockState,
  stepCampusWalkMovement,
} from '../campus/campusLayout';
import { evaluateUserCode, ProgrammingLanguage } from './codeEvaluator';
import {
  CAMPUS_CAMPAIGN_STAGES,
  CAMPUS_CODE_CHALLENGES,
  CAMPUS_KEY_PICKUPS,
  findNearestCampusPrompt,
  getActiveObjectiveHint,
  isKeyPickupVisible,
  STARTER_BAG_PICKUPS,
} from './codeEscapeEngine';

const LANGUAGES: readonly ProgrammingLanguage[] = ['python', 'cpp', 'php', 'c'];

test('all 24 campus & 3F House coding challenges execute cleanly and pass in Python, C++, PHP, and C', () => {
  assert.equal(CAMPUS_CAMPAIGN_STAGES.length, 22, '22 sequential stages leading up to 3F House');
  assert.equal(CAMPUS_CODE_CHALLENGES.length, 24, '21 campus halls + 3 progressive floors in 3F House');
  assert.equal(CAMPUS_CAMPAIGN_STAGES[0].buildingKey, 'student-center', 'Campaign starts at Student Center');
  assert.equal(CAMPUS_CAMPAIGN_STAGES[21].buildingKey, 'house', 'Final Stage 22 is the 3F Haunted House');

  for (const ch of CAMPUS_CODE_CHALLENGES) {
    for (const lang of LANGUAGES) {
      const code = ch.sampleSolution[lang];
      assert.ok(code && code.trim().length > 0, `Missing ${lang} sampleSolution for ${ch.id}`);
      const res = evaluateUserCode(lang, code, ch.tests);
      assert.equal(
        res.compiled,
        true,
        `${ch.id} [${lang}] failed to compile: ${res.compileError}`
      );
      assert.equal(
        res.allPassed,
        true,
        `${ch.id} [${lang}] failed tests: ${JSON.stringify(res.results)}`
      );
    }
  }
});

test('all starter pickups, keys, and terminals sit on reachable surfaces or walkable interior spots', () => {
  const colliders = buildCampusColliders();
  const allUnlocked: CampusLockState = {
    gateUnlocked: true,
    unlockedDoors: new Set(CAMPUS_LOCKED_DOOR_SPECS.map((d) => d.id)),
  };

  const isStandableSpot = (x: number, z: number, floor: 0 | 1 | 2, lockState: CampusLockState) => {
    const step = stepCampusWalkMovement(
      x,
      z,
      floor,
      x + 0.04,
      z + 0.04,
      CAMPUS_CONSTANTS.playerRadius,
      colliders,
      lockState
    );
    return Math.hypot(step.x - (x + 0.04), step.z - (z + 0.04)) < 0.04;
  };

  const checkReachableSurface = (
    label: string,
    pos: readonly [number, number, number],
    floor: 0 | 1 | 2,
    lockState: CampusLockState = allUnlocked
  ) => {
    const [px, , pz] = pos;
    if (isStandableSpot(px, pz, floor, lockState)) return;
    for (const r of [0.65, 0.95, 1.25, 1.45]) {
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const sx = px + Math.cos(ang) * r;
        const sz = pz + Math.sin(ang) * r;
        if (isStandableSpot(sx, sz, floor, lockState)) return;
      }
    }
    assert.fail(`${label} at (${px}, floor ${floor}, ${pz}) has no unobstructed standing spot within 1.45m`);
  };

  const allLocked: CampusLockState = { gateUnlocked: false, unlockedDoors: new Set() };
  for (const item of STARTER_BAG_PICKUPS) {
    checkReachableSurface(`Starter ${item.id}`, item.position, item.floor, allLocked);
  }
  for (const key of CAMPUS_KEY_PICKUPS) {
    const lockState = key.id === 'key-student-center' ? allLocked : allUnlocked;
    checkReachableSurface(`Key ${key.id}`, key.position, key.floor, lockState);
  }
  for (const ch of CAMPUS_CODE_CHALLENGES) {
    assert.ok(
      isStandableSpot(ch.position[0], ch.position[2], ch.floor, allUnlocked),
      `Challenge ${ch.id} at (${ch.position[0]}, floor ${ch.floor}, ${ch.position[2]}) overlaps a collider`
    );
  }
});

test('sequential progression: staggered Flashlight -> Map -> Student Center Key -> House 3F -> Main Gate', () => {
  const collectedBag = new Set<'map' | 'flashlight'>();
  const collectedKeys = new Set<string>();
  const solvedChallenges = new Set<string>();

  const scKey = CAMPUS_KEY_PICKUPS.find((k) => k.id === 'key-student-center')!;
  const annexKey = CAMPUS_KEY_PICKUPS.find((k) => k.id === 'key-annex')!;
  const gateKey = CAMPUS_KEY_PICKUPS.find((k) => k.id === 'key-main-gate')!;

  // All three are NOT immediately available together at spawn
  assert.equal(isKeyPickupVisible(scKey, collectedKeys, solvedChallenges, collectedBag), false);
  assert.equal(isKeyPickupVisible(annexKey, collectedKeys, solvedChallenges, collectedBag), false);
  assert.equal(isKeyPickupVisible(gateKey, collectedKeys, solvedChallenges, collectedBag), false);

  const hintStart = getActiveObjectiveHint({
    collectedBagItems: collectedBag,
    collectedKeyIds: collectedKeys,
    unlockedDoorIds: new Set(),
    solvedChallengeIds: new Set(),
    gateUnlocked: false,
  });
  assert.ok(hintStart.title.includes('Flashlight'));

  collectedBag.add('flashlight');
  assert.equal(isKeyPickupVisible(scKey, collectedKeys, solvedChallenges, collectedBag), false);
  const hintAfterFlashlight = getActiveObjectiveHint({
    collectedBagItems: collectedBag,
    collectedKeyIds: collectedKeys,
    unlockedDoorIds: new Set(),
    solvedChallengeIds: new Set(),
    gateUnlocked: false,
  });
  assert.ok(hintAfterFlashlight.title.includes('Map'));

  collectedBag.add('map');
  assert.equal(isKeyPickupVisible(scKey, collectedKeys, solvedChallenges, collectedBag), true);

  const hintAfterMap = getActiveObjectiveHint({
    collectedBagItems: collectedBag,
    collectedKeyIds: collectedKeys,
    unlockedDoorIds: new Set(),
    solvedChallengeIds: new Set(),
    gateUnlocked: false,
  });
  assert.ok(hintAfterMap.title.includes('Student Center'));

  // Starter items must be well separated from spawn (0, 318) and from each other
  const flash = STARTER_BAG_PICKUPS.find((p) => p.itemKind === 'flashlight')!;
  const map = STARTER_BAG_PICKUPS.find((p) => p.itemKind === 'map')!;
  assert.ok(Math.hypot(flash.position[0], flash.position[2] - 318) > 100);
  assert.ok(Math.hypot(map.position[0] - flash.position[0], map.position[2] - flash.position[2]) > 80);
  assert.ok(Math.hypot(scKey.position[0] - map.position[0], scKey.position[2] - map.position[2]) > 60);

  solvedChallenges.add('ch-student-center');
  assert.equal(isKeyPickupVisible(annexKey, collectedKeys, solvedChallenges, collectedBag), true);
  assert.equal(isKeyPickupVisible(gateKey, collectedKeys, solvedChallenges, collectedBag), false);

  solvedChallenges.add('ch-house-3f');
  assert.equal(isKeyPickupVisible(gateKey, collectedKeys, solvedChallenges, collectedBag), true);

  // Main gate prompt recognizes missing master key
  const gatePrompt = findNearestCampusPrompt(0, 322.2, 0, {
    collectedBagItems: collectedBag,
    collectedKeyIds: collectedKeys,
    unlockedDoorIds: new Set(),
    solvedChallengeIds: new Set(),
    gateUnlocked: false,
  });
  assert.equal(gatePrompt?.kind, 'main-gate');
  if (gatePrompt?.kind === 'main-gate') {
    assert.equal(gatePrompt.hasMasterKey, false);
  }
});
