import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHouseColliders,
  checkEscapeCode,
  createEscapePuzzle,
  getHouseWallSegments,
  getRoomLabelAt,
  getWalkedInHidingSpot,
  HOUSE_CONSTANTS,
  HOUSE_INTERACTABLES,
  resolveCircleCollision,
  resolvePlayerVerticalState,
  ROOM_VIEWS,
  stepWalkMovement,
} from './layout';

test('3-story house defines rooms across all 3 floors and overview', () => {
  const rooms3f = ROOM_VIEWS.filter((r) => r.floor === '2');
  const rooms2f = ROOM_VIEWS.filter((r) => r.floor === '1');
  const rooms1f = ROOM_VIEWS.filter((r) => r.floor === '0');
  assert.ok(rooms3f.length >= 3);
  assert.ok(rooms2f.length >= 3);
  assert.ok(rooms1f.length >= 3);
});

test('player spawns on 3rd floor inside Bedroom facing clear open doorway', () => {
  const [sx, sy, sz] = HOUSE_CONSTANTS.spawnPosition;
  assert.equal(HOUSE_CONSTANTS.spawnFloor, 2);
  assert.ok(Math.abs(sy - 7.62) < 0.01);
  assert.equal(getRoomLabelAt(sx, sz, 2, false), '3F Bedroom');

  const colliders = buildHouseColliders();
  const resolved = resolveCircleCollision(sx, sz, 2, HOUSE_CONSTANTS.playerRadius, colliders, false);
  assert.ok(Math.abs(resolved.x - sx) < 0.001);
  assert.ok(Math.abs(resolved.z - sz) < 0.001);
});

test('3F->2F and 2F->1F staircases smoothly transition floor elevation down to ground exit', () => {
  const colliders = buildHouseColliders();
  let px = -0.65;
  let pz = -1.2;
  let floor: 0 | 1 | 2 = 2;
  let y = 6.0;
  for (let i = 0; i < 36; i++) {
    const step = stepWalkMovement(px, pz, floor, px, pz - 0.1, HOUSE_CONSTANTS.playerRadius, colliders, false);
    px = step.x;
    pz = step.z;
    floor = step.floor;
    y = step.floorY;
  }
  assert.equal(floor, 1);
  assert.equal(y, 3.0);
  assert.ok(pz < -4.4);

  px = 0.65;
  pz = 1.0;
  floor = 1;
  y = 3.0;
  for (let i = 0; i < 36; i++) {
    const step = stepWalkMovement(px, pz, floor, px, pz + 0.1, HOUSE_CONSTANTS.playerRadius, colliders, false);
    px = step.x;
    pz = step.z;
    floor = step.floor;
    y = step.floorY;
  }
  assert.equal(floor, 0);
  assert.equal(y, 0.0);
  assert.ok(pz > 4.2);

  const mid32 = resolvePlayerVerticalState(-0.65, -2.9, 2);
  assert.ok(mid32.onStairs && Math.abs(mid32.floorY - 4.5) < 0.05);
  const mid21 = resolvePlayerVerticalState(0.65, 2.6, 1);
  assert.ok(mid21.onStairs && Math.abs(mid21.floorY - 1.5) < 0.05);
});

test('1F exit door blocks when locked and allows escaping onto porch when unlocked', () => {
  const colliders = buildHouseColliders();
  const locked = resolveCircleCollision(0, 5.5, 0, HOUSE_CONSTANTS.playerRadius, colliders, false);
  assert.ok(locked.z < 5.3);

  const unlocked = resolveCircleCollision(0, 5.8, 0, HOUSE_CONSTANTS.playerRadius, colliders, true);
  assert.ok(Math.abs(unlocked.z - 5.8) < 0.01);
  assert.equal(getRoomLabelAt(unlocked.x, unlocked.z, 0, false), 'Front Porch (Escaped)');
});

test('player can physically walk inside every hollow wardrobe and locker to hide across all 3 floors', () => {
  const colliders = buildHouseColliders();
  const hidingSpots = HOUSE_INTERACTABLES.filter((i) => i.canHide);
  assert.ok(hidingSpots.some((h) => h.floor === 2));
  assert.ok(hidingSpots.some((h) => h.floor === 1));
  assert.ok(hidingSpots.some((h) => h.floor === 0));
  assert.ok(hidingSpots.some((h) => h.hideMode === 'underbed'));
  assert.ok(hidingSpots.some((h) => h.hideMode === 'wardrobe'));

  for (const spot of hidingSpots) {
    assert.ok(spot.exitHidePosition, `${spot.id} should define exitHidePosition`);
    const [ex, , ez] = spot.exitHidePosition!;
    const resolvedExit = resolveCircleCollision(ex, ez, spot.floor, HOUSE_CONSTANTS.playerRadius, colliders, false);
    assert.ok(
      Math.hypot(resolvedExit.x - ex, resolvedExit.z - ez) < 0.01,
      `${spot.id} exitHidePosition (${ex}, ${ez}) collides: resolved (${resolvedExit.x}, ${resolvedExit.z})`
    );

    if (spot.hideMode === 'wardrobe' && spot.hidePosition) {
      let px = ex;
      let pz = ez;
      const [hx, , hz] = spot.hidePosition;
      const dx = hx - ex;
      const dz = hz - ez;
      const dist = Math.hypot(dx, dz);
      for (let i = 0; i < 20; i++) {
        const step = stepWalkMovement(
          px,
          pz,
          spot.floor,
          px + (dx / dist) * 0.08,
          pz + (dz / dist) * 0.08,
          HOUSE_CONSTANTS.playerRadius,
          colliders,
          false
        );
        px = step.x;
        pz = step.z;
      }
      const inside = getWalkedInHidingSpot(px, pz, spot.floor);
      assert.equal(
        inside?.id,
        spot.id,
        `Expected player to walk straight into ${spot.id} from (${ex},${ez}) -> stopped at (${px},${pz})`
      );
    }
  }
});

test('wall segments and escape puzzle generate cleanly across all 3 floors', () => {
  const segs = getHouseWallSegments();
  assert.ok(segs.some((s) => s.floor === 2));
  assert.ok(segs.some((s) => s.floor === 1));
  assert.ok(segs.some((s) => s.floor === 0));

  const puzzle = createEscapePuzzle(9021);
  assert.equal(puzzle.clues.length, 4);
  assert.equal(checkEscapeCode(puzzle.code, puzzle.code), true);
  assert.equal(checkEscapeCode('9999', puzzle.code === '9999' ? '0000' : puzzle.code), false);
});
