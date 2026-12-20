import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOsasColliders,
  getOsasRoomLabelAt,
  OSAS_CAMERA_VIEWS,
  OSAS_CONSTANTS,
  stepOsasWalkMovement,
} from './osasLayout';

test('DEBESMSCAT OSAS defines front, arch, interior, and aerial camera views', () => {
  assert.ok(OSAS_CAMERA_VIEWS.some((v) => v.id === 'osas-front'));
  assert.ok(OSAS_CAMERA_VIEWS.some((v) => v.id === 'osas-lobby'));
  assert.ok(OSAS_CAMERA_VIEWS.some((v) => v.id === 'osas-aerial'));
});

test('player spawns cleanly on lawn path and can walk straight inside Student Services lobby', () => {
  const colliders = buildOsasColliders();
  let [px, , pz] = OSAS_CONSTANTS.spawnPosition;
  assert.equal(getOsasRoomLabelAt(px, pz), 'OSAS Lawn & Stepping Path');

  // Walk straight -Z through open left glass doorway (X = -2.5) into lobby
  for (let i = 0; i < 65; i++) {
    const step = stepOsasWalkMovement(px, pz, px, pz - 0.1, OSAS_CONSTANTS.playerRadius, colliders);
    px = step.x;
    pz = step.z;
  }

  assert.ok(pz < 0.3, `Expected player to enter lobby (pz=${pz})`);
  assert.equal(getOsasRoomLabelAt(px, pz), 'OSAS Student Services Lobby');
});

test('outer wing walls block walking straight through closed facade', () => {
  const colliders = buildOsasColliders();
  let px = -7.5;
  let pz = 0.2;
  for (let i = 0; i < 20; i++) {
    const step = stepOsasWalkMovement(px, pz, px, pz + 0.08, OSAS_CONSTANTS.playerRadius, colliders);
    px = step.x;
    pz = step.z;
  }
  assert.ok(pz < 0.78, `Expected wing wall at Z=0.8 to block outward exit (pz=${pz})`);
});

test('player can walk through all 5 connected OSAS offices via interior corridor', () => {
  const colliders = buildOsasColliders();
  const walkTo = (startX: number, startZ: number, targetX: number, targetZ: number): [number, number] => {
    let px = startX;
    let pz = startZ;
    for (let i = 0; i < 65; i++) {
      const dx = targetX - px;
      const dz = targetZ - pz;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.08) break;
      const move = Math.min(0.28, dist);
      const res = stepOsasWalkMovement(
        px,
        pz,
        px + (dx / dist) * move,
        pz + (dz / dist) * move,
        OSAS_CONSTANTS.playerRadius,
        colliders
      );
      assert.ok(Math.hypot(targetX - res.x, targetZ - res.z) < dist, `OSAS blocked near (${px.toFixed(2)}, ${pz.toFixed(2)})`);
      px = res.x;
      pz = res.z;
    }
    return [px, pz];
  };

  let [px, pz] = walkTo(OSAS_CONSTANTS.spawnPosition[0], OSAS_CONSTANTS.spawnPosition[2], -2.5, -0.95);
  assert.equal(getOsasRoomLabelAt(px, pz), 'OSAS Student Services Lobby');

  [px, pz] = walkTo(px, pz, -6.4, -1.15);
  assert.equal(getOsasRoomLabelAt(px, pz), 'Guidance & Counseling');

  [px, pz] = walkTo(px, pz, -9.3, -1.15);
  assert.equal(getOsasRoomLabelAt(px, pz), 'Scholarship & Grants');

  // Walk back across south of reception counter to East Wing offices
  [px, pz] = walkTo(px, pz, 0.0, -0.95);
  assert.equal(getOsasRoomLabelAt(px, pz), 'OSAS Student Services Lobby');

  [px, pz] = walkTo(px, pz, 6.4, -1.15);
  assert.equal(getOsasRoomLabelAt(px, pz), 'Student Orgs & Council');

  [px, pz] = walkTo(px, pz, 9.3, -1.15);
  assert.equal(getOsasRoomLabelAt(px, pz), 'Student Welfare & Discipline');
});
