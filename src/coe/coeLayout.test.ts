import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCoeColliders,
  COE_CAMERA_VIEWS,
  COE_CONSTANTS,
  getCoeRoomLabelAt,
  stepCoeWalkMovement,
} from './coeLayout';

test('DEBESMSCAT College of Education defines front, portico, wing, interior, and aerial camera views', () => {
  const ids = COE_CAMERA_VIEWS.map((v) => v.id);
  assert.ok(ids.includes('coe-front'));
  assert.ok(ids.includes('coe-portico'));
  assert.ok(ids.includes('coe-west'));
  assert.ok(ids.includes('coe-east'));
  assert.ok(ids.includes('coe-interior'));
  assert.ok(ids.includes('coe-aerial'));
});

test('player spawns on lawn facing entrance and can walk straight up steps into COE Lobby', () => {
  const colliders = buildCoeColliders();
  let px = COE_CONSTANTS.spawnPosition[0];
  let pz = COE_CONSTANTS.spawnPosition[2];
  let floorY: number = COE_CONSTANTS.groundY;

  assert.equal(getCoeRoomLabelAt(px, pz), 'COE Campus Lawn');

  for (let i = 0; i < 110; i++) {
    const res = stepCoeWalkMovement(px, pz, px, pz - 0.08, COE_CONSTANTS.playerRadius, colliders);
    px = res.x;
    pz = res.z;
    floorY = res.floorY;
  }

  assert.ok(pz < -0.5, `Expected player to walk inside hallway past Z=1.1, got Z=${pz}`);
  assert.equal(floorY, COE_CONSTANTS.porchY);
  assert.equal(getCoeRoomLabelAt(px, pz), 'COE Dean Lobby & Hallway');
});

test('west classroom front wall blocks walking straight through closed window wall', () => {
  const colliders = buildCoeColliders();
  let px = -7.8;
  let pz = 0.2;
  for (let i = 0; i < 20; i++) {
    const res = stepCoeWalkMovement(px, pz, px, pz + 0.08, COE_CONSTANTS.playerRadius, colliders);
    px = res.x;
    pz = res.z;
  }
  assert.ok(pz < 0.9, `Expected west classroom front wall to block exit at Z=0.95, got Z=${pz}`);
});

test('player can walk through all 5 connected COE rooms via doorway corridor', () => {
  const colliders = buildCoeColliders();
  const walkTo = (startX: number, startZ: number, targetX: number, targetZ: number): [number, number] => {
    let px = startX;
    let pz = startZ;
    for (let i = 0; i < 60; i++) {
      const dx = targetX - px;
      const dz = targetZ - pz;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.08) break;
      const move = Math.min(0.3, dist);
      const res = stepCoeWalkMovement(
        px,
        pz,
        px + (dx / dist) * move,
        pz + (dz / dist) * move,
        COE_CONSTANTS.playerRadius,
        colliders
      );
      assert.ok(Math.hypot(targetX - res.x, targetZ - res.z) < dist, `COE blocked near (${px.toFixed(2)}, ${pz.toFixed(2)})`);
      px = res.x;
      pz = res.z;
    }
    return [px, pz];
  };

  let [px, pz] = walkTo(COE_CONSTANTS.spawnPosition[0], COE_CONSTANTS.spawnPosition[2], -0.2, -1.85);
  assert.equal(getCoeRoomLabelAt(px, pz), 'COE Dean Lobby & Hallway');

  [px, pz] = walkTo(px, pz, -6.3, -1.85);
  assert.equal(getCoeRoomLabelAt(px, pz), 'West Lecture Room 1');

  [px, pz] = walkTo(px, pz, -10.65, -1.85);
  assert.equal(getCoeRoomLabelAt(px, pz), 'EdTech & Microteaching Lab');

  [px, pz] = walkTo(px, pz, 5.9, -1.85);
  assert.equal(getCoeRoomLabelAt(px, pz), 'COE Faculty Office');

  [px, pz] = walkTo(px, pz, 10.55, -1.85);
  assert.equal(getCoeRoomLabelAt(px, pz), 'East Lecture Room 2');
});
