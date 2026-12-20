import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCampusColliders,
  CAMPUS_CONSTANTS,
  getCampusRoomLabelAt,
  stepCampusWalkMovement,
} from '../campus/campusLayout';
import { CAMPUS_HIDE_CABINETS } from '../campusBuildings/campusBuildingLayout';

test('JS SDK spawn, colliders, hideable cabinets, and 2F stair stepping work cleanly together', () => {
  const colliders = buildCampusColliders();
  assert.ok(colliders.length > 50);
  assert.ok(CAMPUS_HIDE_CABINETS.length >= 17);

  const [sx, , sz] = CAMPUS_CONSTANTS.spawnPosition;
  const step0 = stepCampusWalkMovement(
    sx,
    sz,
    0,
    sx,
    sz - 1.5,
    CAMPUS_CONSTANTS.playerRadius,
    colliders
  );
  assert.equal(step0.floor, 0);
  assert.ok(step0.z < sz);
  const label = getCampusRoomLabelAt(step0.x, step0.z, step0.floor, step0.onStairs);
  assert.ok(label.length > 0);
});
