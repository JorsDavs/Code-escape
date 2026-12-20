import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPlazaColliders,
  getPlazaRoomLabelAt,
  PLAZA_CAMERA_VIEWS,
  PLAZA_CONSTANTS,
  stepPlazaWalkMovement,
} from './plazaLayout';
import { FloorIndex } from '../house/layout';

test('2-story spacious campus building defines front, monument, 2F balcony, wing, Landbank ATM, interior, President Office, rear windows, and aerial views', () => {
  const ids = PLAZA_CAMERA_VIEWS.map((v) => v.id);
  assert.ok(ids.includes('plaza-front'));
  assert.ok(ids.includes('plaza-monument'));
  assert.ok(ids.includes('plaza-2f-balcony'));
  assert.ok(ids.includes('plaza-west-atrium'));
  assert.ok(ids.includes('plaza-landbank-atm'));
  assert.ok(ids.includes('plaza-east-canopy'));
  assert.ok(ids.includes('plaza-interior-2f'));
  assert.ok(ids.includes('plaza-president'));
  assert.ok(ids.includes('plaza-rear'));
  assert.ok(ids.includes('plaza-aerial'));
});

test('player can walk from 1F Grand Hall up interior staircase to 2F Balcony Gallery and is guarded by balcony rail', () => {
  const colliders = buildPlazaColliders();
  let px = -2.4;
  let pz = -4.8;
  let floor: FloorIndex = 0;
  let floorY: number = PLAZA_CONSTANTS.slab1Y;

  // Walk west up the stairs (-3.2 -> -7.6)
  for (let i = 0; i < 80; i++) {
    const res = stepPlazaWalkMovement(
      px,
      pz,
      floor,
      px - 0.08,
      pz,
      PLAZA_CONSTANTS.playerRadius,
      colliders
    );
    px = res.x;
    pz = res.z;
    floor = res.floor;
    floorY = res.floorY;
  }

  assert.equal(floor, 1, 'Expected player to reach 2nd floor after ascending staircase');
  assert.ok(
    Math.abs(floorY - PLAZA_CONSTANTS.floor2Y) < 0.05,
    `Expected elevation near 2F (${PLAZA_CONSTANTS.floor2Y}), got ${floorY}`
  );

  // Walk out onto 2F Balcony Gallery through center balcony opening (X = 0.5)
  px = 0.5;
  pz = -1.2;
  for (let i = 0; i < 60; i++) {
    const res = stepPlazaWalkMovement(
      px,
      pz,
      floor,
      px,
      pz + 0.08,
      PLAZA_CONSTANTS.playerRadius,
      colliders
    );
    px = res.x;
    pz = res.z;
  }

  assert.ok(pz > 1.2 && pz < 2.6, `Expected balcony rail at Z=2.55 to stop player safely on 2F balcony, got Z=${pz}`);
  assert.equal(getPlazaRoomLabelAt(px, pz, floor, false), '2F Spacious Balcony Gallery');
});

test('player can walk through open 2F partition doorway into Office of the President', () => {
  const colliders = buildPlazaColliders();
  let px = 8.8;
  let pz = -1.45;
  for (let i = 0; i < 40; i++) {
    const res = stepPlazaWalkMovement(px, pz, 1, px + 0.08, pz, PLAZA_CONSTANTS.playerRadius, colliders);
    px = res.x;
    pz = res.z;
  }
  assert.ok(px > 10.2, `Expected player to pass doorway (Z=-1.45) into President Office, got X=${px}`);
  assert.equal(getPlazaRoomLabelAt(px, pz, 1, false), '2F Office of the President');
});

test('central monument plinth and left-side LANDBANK ATM kiosk have solid colliders', () => {
  const colliders = buildPlazaColliders();
  let px = 0.0;
  let pz = 13.0;
  for (let i = 0; i < 40; i++) {
    const res = stepPlazaWalkMovement(px, pz, 0, px, pz - 0.08, PLAZA_CONSTANTS.playerRadius, colliders);
    px = res.x;
    pz = res.z;
  }
  assert.ok(pz >= 10.95, `Expected monument plinth at Z=10.95 to block straight through, got Z=${pz}`);

  // Walk toward LANDBANK ATM at X = -13.85 from front colonnade
  let ax = -13.85;
  let az = 2.1;
  for (let i = 0; i < 30; i++) {
    const res = stepPlazaWalkMovement(ax, az, 0, ax, az - 0.06, PLAZA_CONSTANTS.playerRadius, colliders);
    ax = res.x;
    az = res.z;
  }
  assert.ok(az >= 1.26, `Expected LANDBANK ATM kiosk at Z=1.26 to block player cleanly, got Z=${az}`);
});

test('ceremonial flagpole pedestals register colliders without blocking central plaza promenade', () => {
  const colliders = buildPlazaColliders();
  const flagColliders = colliders.filter((c) => c.id.startsWith('p0-flag-'));
  assert.equal(flagColliders.length, 13, 'Expected all 13 ceremonial flagpole pedestals to have colliders');

  // Walk straight along central promenade (X = 0) past flagpole row (Z = 18 -> Z = 12) without obstruction
  let pz = 18.0;
  while (pz > 12.0) {
    const res = stepPlazaWalkMovement(0.0, pz, 0, 0.0, pz - 0.4, PLAZA_CONSTANTS.playerRadius, colliders);
    assert.ok(res.z < pz, `Central promenade must stay clear at z=${pz}`);
    pz = res.z;
  }
});
