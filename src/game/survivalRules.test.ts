import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCampusColliders,
  CAMPUS_CONSTANTS,
  CAMPUS_LOCKED_DOOR_SPECS,
  CampusLockState,
  stepCampusWalkMovement,
} from '../campus/campusLayout';
import {
  CAMPUS_BATTERY_PACKS,
  CAMPUS_BREAKER_BOXES,
  computeEscapeReportCard,
  DIFFICULTY_PRESETS,
  getRequiredBreakerForChallenge,
  mergeBestRecord,
  parseCampaignSave,
  serializeCampaignSave,
  stepBattery,
  stepStamina,
} from './survivalRules';

test('difficulty presets scale lives, monster speed, and battery drain', () => {
  assert.ok(DIFFICULTY_PRESETS.practice.maxLives > DIFFICULTY_PRESETS.normal.maxLives);
  assert.ok(DIFFICULTY_PRESETS.normal.maxLives > DIFFICULTY_PRESETS.nightmare.maxLives);
  assert.ok(DIFFICULTY_PRESETS.practice.monsterSpeedMult < DIFFICULTY_PRESETS.nightmare.monsterSpeedMult);
  assert.ok(DIFFICULTY_PRESETS.practice.batteryDrainPerSec < DIFFICULTY_PRESETS.nightmare.batteryDrainPerSec);
});

test('stamina depletes during sprint, enters exhausted lock until 28%, and recovers', () => {
  let stamina = 100;
  let exhausted = false;

  for (let i = 0; i < 60 && !exhausted; i++) {
    const r = stepStamina({
      stamina,
      exhausted,
      dt: 0.1,
      wantsSprint: true,
      isMoving: true,
      difficulty: 'normal',
    });
    stamina = r.stamina;
    exhausted = r.exhausted;
  }
  assert.equal(exhausted, true);
  assert.equal(stamina, 0);

  const blocked = stepStamina({
    stamina,
    exhausted,
    dt: 0.1,
    wantsSprint: true,
    isMoving: true,
    difficulty: 'normal',
  });
  assert.equal(blocked.canSprint, false);

  for (let i = 0; i < 30; i++) {
    const r = stepStamina({
      stamina,
      exhausted,
      dt: 0.1,
      wantsSprint: false,
      isMoving: false,
      difficulty: 'normal',
    });
    stamina = r.stamina;
    exhausted = r.exhausted;
  }
  assert.equal(exhausted, false);
  assert.ok(stamina >= 28);
});

test('battery drains while active and emergency dynamo recovers up to 20% when off', () => {
  const drained = stepBattery({
    battery: 50,
    dt: 10,
    flashlightActive: true,
    difficulty: 'normal',
  });
  assert.ok(drained < 50);

  let emergency = 0;
  for (let i = 0; i < 25; i++) {
    emergency = stepBattery({
      battery: emergency,
      dt: 1,
      flashlightActive: false,
      difficulty: 'normal',
    });
  }
  assert.equal(Math.round(emergency), 20);
});

test('all battery packs and breaker boxes are reachable inside unlocked buildings without wall traps', () => {
  const colliders = buildCampusColliders();
  const allOpen: CampusLockState = {
    gateUnlocked: true,
    unlockedDoors: new Set(CAMPUS_LOCKED_DOOR_SPECS.map((d) => d.id)),
  };

  for (const bp of CAMPUS_BATTERY_PACKS) {
    let reachable = false;
    for (let dx = -1.2; dx <= 1.2 && !reachable; dx += 0.3) {
      for (let dz = -1.2; dz <= 1.2 && !reachable; dz += 0.3) {
        const sx = bp.position[0] + dx;
        const sz = bp.position[2] + dz;
        const res = stepCampusWalkMovement(
          sx,
          sz,
          bp.floor,
          sx,
          sz,
          CAMPUS_CONSTANTS.playerRadius,
          colliders,
          allOpen
        );
        if (Math.hypot(res.x - sx, res.z - sz) < 0.05 && res.floor === bp.floor) {
          reachable = true;
        }
      }
    }
    assert.ok(reachable, `Battery pack ${bp.id} must be reachable within 1.45m`);
  }

  for (const brk of CAMPUS_BREAKER_BOXES) {
    const res = stepCampusWalkMovement(
      brk.position[0],
      brk.position[2],
      brk.floor,
      brk.position[0],
      brk.position[2],
      CAMPUS_CONSTANTS.playerRadius,
      colliders,
      allOpen
    );
    assert.ok(
      Math.hypot(res.x - brk.position[0], res.z - brk.position[2]) < 0.2,
      `Breaker box ${brk.id} must sit in a clear walkable spot`
    );
  }
});

test('breaker gating unlocks challenge after flipping breaker box', () => {
  const flipped = new Set<string>();
  const reqBefore = getRequiredBreakerForChallenge('ch-student-center', flipped);
  assert.ok(reqBefore !== null);
  flipped.add(reqBefore!.id);
  assert.equal(getRequiredBreakerForChallenge('ch-student-center', flipped), null);
});

test('checkpoint serialization round-trips progress and rejects empty or invalid saves', () => {
  assert.equal(parseCampaignSave('not json'), null);
  const raw = serializeCampaignSave({
    version: 1,
    savedAt: 1700000000000,
    difficulty: 'nightmare',
    language: 'cpp',
    course: 'engineering',
    elapsedSec: 215,
    livesRemaining: 2,
    battery: 78,
    collectedBagItems: ['flashlight'],
    collectedClueIds: ['clue-gate-warning'],
    collectedKeyIds: ['key-agri'],
    unlockedDoorIds: ['door-agri'],
    solvedChallengeIds: ['ch-agri'],
    flippedBreakerIds: ['brk-agri'],
    collectedBatteryIds: ['bat-entrance-crate'],
    gateUnlocked: false,
    stats: { totalSubmits: 2, correctSubmits: 1, hintsUsed: 1, timesCaught: 0 },
  });
  const parsed = parseCampaignSave(raw);
  assert.ok(parsed !== null);
  assert.equal(parsed?.difficulty, 'nightmare');
  assert.equal(parsed?.language, 'cpp');
  assert.equal(parsed?.course, 'engineering');
  assert.deepEqual(parsed?.solvedChallengeIds, ['ch-agri']);
});

test('escape report card ranks S/A/B/C and merges best records accurately', () => {
  const sReport = computeEscapeReportCard({
    stats: { totalSubmits: 24, correctSubmits: 22, hintsUsed: 1, timesCaught: 0 },
    elapsedSec: 900,
    clearedBuildings: 22,
    difficulty: 'normal',
    language: 'python',
    course: 'agriculture',
  });
  assert.equal(sReport.course, 'agriculture');
  assert.equal(sReport.rank, 'S');
  assert.equal(sReport.accuracyPct, 92);

  const cReport = computeEscapeReportCard({
    stats: { totalSubmits: 20, correctSubmits: 8, hintsUsed: 6, timesCaught: 3 },
    elapsedSec: 2400,
    clearedBuildings: 22,
    difficulty: 'normal',
    language: 'python',
  });
  assert.equal(cReport.rank, 'C');

  const merged = mergeBestRecord({}, cReport);
  const upgraded = mergeBestRecord(merged, sReport);
  assert.equal(upgraded.normal?.bestRank, 'S');
  assert.equal(upgraded.normal?.bestTimeSec, 900);
});
