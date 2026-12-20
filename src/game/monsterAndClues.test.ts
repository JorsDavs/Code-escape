import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCampusColliders,
  CAMPUS_CONSTANTS,
  stepCampusWalkMovement,
} from '../campus/campusLayout';
import { CAMPUS_CODE_CHALLENGES } from './codeEscapeEngine';
import {
  createInitialMonsterState,
  notifyMonsterNoise,
  stepMonsterAi,
} from './monsterAi';
import {
  CAMPUS_PAPER_CLUES,
  GATE_OVERRIDE_CODE,
  getFragmentForChallenge,
  getSectorStatuses,
  validateGateOverride,
} from './paperClues';
import { normalizeRoomCode, sanitizePlayerName } from '../network/coopProtocol';

import { CAMPUS_LOCKED_DOOR_SPECS } from '../campus/campusLayout';

test('all paper clues sit on reachable desks, counters, or outdoor props without floating above 0', () => {
  const colliders = buildCampusColliders();
  const allLocked = { gateUnlocked: false, unlockedDoors: new Set<string>() };
  const allUnlocked = {
    gateUnlocked: true,
    unlockedDoors: new Set(CAMPUS_LOCKED_DOOR_SPECS.map((d) => d.id)),
  };
  const preUnlockClues = new Set(['clue-gate-warning', 'clue-hollow-keeper', 'clue-map-location']);

  const isStandable = (x: number, z: number, floor: 0 | 1 | 2, lockState: typeof allLocked) => {
    const stepped = stepCampusWalkMovement(
      x,
      z,
      floor,
      x + 0.04,
      z + 0.04,
      CAMPUS_CONSTANTS.playerRadius,
      colliders,
      lockState
    );
    return Math.hypot(stepped.x - (x + 0.04), stepped.z - (z + 0.04)) < 0.05;
  };

  for (const clue of CAMPUS_PAPER_CLUES) {
    const [x, y, z] = clue.position;
    assert.ok(y >= 0.4, `Paper clue ${clue.id} must rest on an elevated desk/crate/counter (y=${y})`);
    const lockState = preUnlockClues.has(clue.id) ? allLocked : allUnlocked;
    let reachable = isStandable(x, z, clue.floor, lockState);
    if (!reachable) {
      for (const r of [0.65, 0.95, 1.25, 1.45]) {
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          if (isStandable(x + Math.cos(ang) * r, z + Math.sin(ang) * r, clue.floor, lockState)) {
            reachable = true;
            break;
          }
        }
        if (reachable) break;
      }
    }
    assert.ok(reachable, `Paper clue ${clue.id} at [${x}, ${y}, ${z}] is not reachable within 1.45m`);
  }
});

test('blueprint fragments cover every campus challenge and gate override validates cleanly', () => {
  const allIds = new Set(CAMPUS_CODE_CHALLENGES.map((c) => c.id));
  for (const id of allIds) {
    const frag = getFragmentForChallenge(id);
    assert.ok(frag, `Missing blueprint fragment mapping for ${id}`);
  }

  const statuses = getSectorStatuses(allIds);
  assert.equal(statuses.length, 4);
  for (const st of statuses) {
    assert.equal(st.complete, true, `Sector ${st.sector.id} should be complete when all solved`);
  }

  const allArmed = { A: true, B: true, C: true, D: true };

  // Missing master key
  assert.equal(
    validateGateOverride({
      hasMasterKey: false,
      solvedChallengeIds: allIds,
      armedSectors: allArmed,
      enteredCode: GATE_OVERRIDE_CODE,
    }).ok,
    false
  );

  // Incomplete sector
  const partial = new Set(allIds);
  partial.delete('ch-student-center');
  assert.equal(
    validateGateOverride({
      hasMasterKey: true,
      solvedChallengeIds: partial,
      armedSectors: allArmed,
      enteredCode: GATE_OVERRIDE_CODE,
    }).ok,
    false
  );

  // Unarmed breaker
  assert.equal(
    validateGateOverride({
      hasMasterKey: true,
      solvedChallengeIds: allIds,
      armedSectors: { A: true, B: true, C: false, D: true },
      enteredCode: GATE_OVERRIDE_CODE,
    }).ok,
    false
  );

  // Wrong code
  assert.equal(
    validateGateOverride({
      hasMasterKey: true,
      solvedChallengeIds: allIds,
      armedSectors: allArmed,
      enteredCode: '1234',
    }).ok,
    false
  );

  // Success with 3749
  assert.equal(
    validateGateOverride({
      hasMasterKey: true,
      solvedChallengeIds: allIds,
      armedSectors: allArmed,
      enteredCode: '3749',
    }).ok,
    true
  );
});

test('Hollow Keeper tease phase never captures and transitions to patrol on flashlight pickup', () => {
  const m = createInitialMonsterState();
  assert.equal(m.mode, 'tease');

  // Approaching in tease mode vanishes instead of capturing
  const res = stepMonsterAi(m, {
    dt: 0.1,
    elapsed: 1,
    playerX: m.x,
    playerZ: m.z + 5,
    playerFloor: 0,
    playerFlashlightOn: false,
    playerIsSprinting: false,
    playerIsHiding: false,
    hasFlashlightInBag: false,
    hasMainGateKey: false,
    clearedBuildingsCount: 0,
    gateUnlocked: false,
  });
  assert.equal(res.didCapture, false);
  assert.equal(res.teaseVanished, true);

  // Grabbing flashlight switches monster to active patrol
  stepMonsterAi(m, {
    dt: 0.1,
    elapsed: 2,
    playerX: 0,
    playerZ: 150,
    playerFloor: 0,
    playerFlashlightOn: true,
    playerIsSprinting: false,
    playerIsHiding: false,
    hasFlashlightInBag: true,
    hasMainGateKey: false,
    clearedBuildingsCount: 0,
    gateUnlocked: false,
  });
  assert.equal(m.mode, 'patrol');
});

test('flashlight dilemma: ON detects farther than OFF; hiding breaks chase', () => {
  const mOff = createInitialMonsterState();
  mOff.mode = 'patrol';
  mOff.x = 0;
  mOff.z = 100;

  stepMonsterAi(mOff, {
    dt: 0.1,
    elapsed: 5,
    playerX: 0,
    playerZ: 118, // 18m away
    playerFloor: 0,
    playerFlashlightOn: false,
    playerIsSprinting: false,
    playerIsHiding: false,
    hasFlashlightInBag: true,
    hasMainGateKey: false,
    clearedBuildingsCount: 0,
    gateUnlocked: false,
  });
  assert.equal(mOff.mode, 'patrol', 'Flashlight OFF at 18m should avoid detection');

  const mOn = createInitialMonsterState();
  mOn.mode = 'patrol';
  mOn.x = 0;
  mOn.z = 100;

  const chaseRes = stepMonsterAi(mOn, {
    dt: 0.1,
    elapsed: 5,
    playerX: 0,
    playerZ: 118, // 18m away
    playerFloor: 0,
    playerFlashlightOn: true,
    playerIsSprinting: false,
    playerIsHiding: false,
    hasFlashlightInBag: true,
    hasMainGateKey: false,
    clearedBuildingsCount: 0,
    gateUnlocked: false,
  });
  assert.equal(mOn.mode, 'chase', 'Flashlight ON at 18m should trigger chase');
  assert.equal(chaseRes.enteredChase, true);

  // Hiding decays chase timer into investigate
  for (let i = 0; i < 40; i++) {
    stepMonsterAi(mOn, {
      dt: 0.2,
      elapsed: 6 + i * 0.2,
      playerX: 0,
      playerZ: 128,
      playerFloor: 0,
      playerFlashlightOn: false,
      playerIsSprinting: false,
      playerIsHiding: true,
      hasFlashlightInBag: true,
      hasMainGateKey: false,
      clearedBuildingsCount: 0,
      gateUnlocked: false,
    });
  }
  assert.ok(
    mOn.mode === 'investigate' || mOn.mode === 'patrol',
    `Hiding should break chase pursuit (got ${mOn.mode})`
  );
});

test('noise alerts, Final Gate Sprint twist, and capture cooldown work', () => {
  const m = createInitialMonsterState();
  m.mode = 'patrol';
  m.x = 0;
  m.z = 100;

  notifyMonsterNoise(m, 10, 150, 'loud');
  assert.equal(m.mode, 'investigate');

  // Final Gate Sprint with Master Key chases immediately
  const sprintRes = stepMonsterAi(m, {
    dt: 0.1,
    elapsed: 10,
    playerX: 0,
    playerZ: 310,
    playerFloor: 0,
    playerFlashlightOn: false,
    playerIsSprinting: false,
    playerIsHiding: false,
    hasFlashlightInBag: true,
    hasMainGateKey: true,
    clearedBuildingsCount: 21,
    gateUnlocked: false,
  });
  assert.equal(m.mode, 'chase');
  assert.equal(sprintRes.enteredChase, true);

  // Close contact captures and puts monster in cooldown
  m.x = 0;
  m.z = 309.2;
  const capRes = stepMonsterAi(m, {
    dt: 0.1,
    elapsed: 11,
    playerX: 0,
    playerZ: 310,
    playerFloor: 0,
    playerFlashlightOn: false,
    playerIsSprinting: false,
    playerIsHiding: false,
    hasFlashlightInBag: true,
    hasMainGateKey: true,
    clearedBuildingsCount: 21,
    gateUnlocked: false,
  });
  assert.equal(capRes.didCapture, true);
  assert.equal(m.mode, 'cooldown');
  assert.equal(m.visible, false);
});

test('co-op protocol sanitizers clean names and normalize room codes', () => {
  assert.equal(sanitizePlayerName('  <script>Peter!</script>  '), 'scriptPeterscript');
  assert.equal(sanitizePlayerName('   '), 'Survivor');
  assert.equal(normalizeRoomCode('ab12'), 'AB12');
  assert.equal(normalizeRoomCode('a-b!3#4'), 'AB34');
  assert.equal(normalizeRoomCode('ab'), null);
});
