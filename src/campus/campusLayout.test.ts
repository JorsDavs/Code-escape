import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMPUS_HIDE_CABINETS,
  EXTRA_CAMPUS_LOTS,
  FIVE_ROOM_BUILDING_PLANS,
  FiveRoomExtraKey,
  getLotWorldBoundingBox,
  getTwoStoryStairSpec,
  localToWorldPoint,
} from '../campusBuildings/campusBuildingLayout';
import {
  buildCampusColliders,
  CAMPUS_CAMERA_VIEWS,
  CAMPUS_CONSTANTS,
  CAMPUS_LOCKED_DOOR_SPECS,
  CAMPUS_LOT_TRANSFORMS,
  CampusLockState,
  getCampusRoomLabelAt,
  getDoorIdsForBuilding,
  isOnCampusRoadSurface,
  stepCampusWalkMovement,
  TRICYCLE_PLACEMENTS,
} from './campusLayout';
import { FloorIndex } from '../house/layout';

test('campus spawn starts inside Main Gate facing straight North up the long Entrance Avenue', () => {
  const colliders = buildCampusColliders();
  const [sx, , sz] = CAMPUS_CONSTANTS.spawnPosition;
  const step = stepCampusWalkMovement(
    sx,
    sz,
    0,
    sx,
    sz - 0.6,
    CAMPUS_CONSTANTS.playerRadius,
    colliders
  );
  assert.ok(step.z < sz, 'Player walks smoothly forward up Entrance Avenue');
  assert.equal(getCampusRoomLabelAt(step.x, step.z, 0, false), 'Main Entrance Avenue');
  assert.equal(step.floor, 0);
});

test('player can walk Main Gate -> River Bridge -> Long Entrance Road -> Roundabout -> Loop -> College of Education', () => {
  const colliders = buildCampusColliders();
  let x = 0.0;
  let z = 326.0; // Just outside Main Gate (Z=324)
  let floor: FloorIndex = 0;

  // 1. Walk straight North through Main Gate (Z=324), across River Bridge (Z=194), all the way up Entrance Avenue to Roundabout (Z=46)
  while (z > 46.0) {
    const nextZ = Math.max(46.0, z - 1.5);
    const res = stepCampusWalkMovement(x, z, floor, x, nextZ, CAMPUS_CONSTANTS.playerRadius, colliders);
    assert.ok(res.z < z, `Entrance road unobstructed at z=${z}`);
    if (res.z > 199.5 || res.z < 188.5) {
      assert.ok(isOnCampusRoadSurface(res.x, res.z));
    }
    x = res.x;
    z = res.z;
    floor = res.floor;
  }

  // 2. Verify Park Road, Page 1 Inner Access Road, Student Center Spur, Classroom T-Driveway, East Woods Road, Roundabout, Cross Road, Loop & COE Driveway
  assert.ok(isOnCampusRoadSurface(-36.0, 312.5), 'First left turn DEBESMSCAT Park Road is asphalt');
  assert.ok(isOnCampusRoadSurface(-23.5, 302.0), 'Page 1 Inner Access Road (south) is asphalt');
  assert.ok(isOnCampusRoadSurface(-23.5, 280.0), 'Page 1 Inner Access Road (Annex) is asphalt');
  assert.ok(isOnCampusRoadSurface(-23.5, 256.0), 'Page 1 Inner Access Road (north) is asphalt');
  assert.ok(isOnCampusRoadSurface(-27.5, 256.0), 'Page 1 Student Center spur road is asphalt');
  assert.ok(isOnCampusRoadSurface(-15.0, 229.0), 'Page 1 Classroom T-Driveway is asphalt');
  assert.ok(isOnCampusRoadSurface(25.0, 91.0), 'Page 3 East Woods Paved Branch Road is asphalt');
  assert.ok(isOnCampusRoadSurface(10.0, 34.0), 'Roundabout east side is asphalt');
  assert.ok(isOnCampusRoadSurface(56.0, -40.0), 'East Loop Road is asphalt');
  assert.ok(isOnCampusRoadSurface(-56.0, -40.0), 'West Loop Road is asphalt');
  assert.ok(isOnCampusRoadSurface(0.0, -18.5), 'Inner Cross Road behind Plaza is asphalt');
  assert.ok(isOnCampusRoadSurface(-50.0, -108.0), 'Top-left corner arc is asphalt');
  assert.ok(isOnCampusRoadSurface(50.0, -108.0), 'Top-right corner arc is asphalt');
  assert.ok(isOnCampusRoadSurface(-6.0, -120.0), 'COE Apex Driveway is asphalt');

  // 3. Walk straight from Top Loop Road (Z=-114) into College of Education (Top Center North Apex)
  x = CAMPUS_LOT_TRANSFORMS.coe.x;
  z = -114.0;
  assert.equal(getCampusRoomLabelAt(x, z, 0, false), 'North Loop Road (Educ / Gym)');

  while (z > CAMPUS_LOT_TRANSFORMS.coe.z - 0.5) {
    const res = stepCampusWalkMovement(x, z, 0, x, z - 0.5, CAMPUS_CONSTANTS.playerRadius, colliders);
    assert.ok(res.z < z, `COE entrance unobstructed at z=${z}`);
    z = res.z;
  }
  assert.equal(getCampusRoomLabelAt(x, z, 0, false), 'COE Dean Lobby & Hallway');
});

test('player can walk from shifted 2F Plaza (0, -2) 1F up stairs to 2F Office of the President', () => {
  const colliders = buildCampusColliders();
  const px = CAMPUS_LOT_TRANSFORMS.plaza.x; // 0
  let x = px - 3.0;
  let z = CAMPUS_LOT_TRANSFORMS.plaza.z - 4.8;
  let floor: FloorIndex = 0;

  for (let i = 0; i < 16; i++) {
    const res = stepCampusWalkMovement(
      x,
      z,
      floor,
      x - 0.35,
      z,
      CAMPUS_CONSTANTS.playerRadius,
      colliders
    );
    x = res.x;
    z = res.z;
    floor = res.floor;
  }
  assert.equal(floor, 1, 'Player reaches 2F inside Plaza');

  for (let i = 0; i < 12; i++) {
    const res = stepCampusWalkMovement(x, z, floor, x, z + 0.3, CAMPUS_CONSTANTS.playerRadius, colliders);
    z = res.z;
    floor = res.floor;
  }
  while (x < px + 11.2) {
    const res = stepCampusWalkMovement(x, z, floor, x + 0.4, z, CAMPUS_CONSTANTS.playerRadius, colliders);
    x = res.x;
    floor = res.floor;
  }
  assert.equal(getCampusRoomLabelAt(x, z, floor, false), '2F Office of the President');
});

test('player can walk into 3F House in East Woods through unlocked front porch', () => {
  const colliders = buildCampusColliders();
  const x = CAMPUS_LOT_TRANSFORMS.house.x; // 52
  let z = 82.0; // Haunted woods clearing north of rotated house porch
  let floor: FloorIndex = 0;

  while (z < 88.0) {
    const res = stepCampusWalkMovement(x, z, floor, x, z + 0.45, CAMPUS_CONSTANTS.playerRadius, colliders);
    assert.ok(res.z > z, `Should walk smoothly into 3F House doorway at z=${z}`);
    z = res.z;
    floor = res.floor;
  }
  assert.ok(getCampusRoomLabelAt(x, z, floor, false).startsWith('3F House ·'));
});

test('all campus landmarks have zero lot overlap, camera views, and accessible entrances', () => {
  const expectedCamIds = [
    'campus-overview',
    'campus-aerial',
    'campus-gate',
    'campus-park',
    'campus-rice-field',
    'campus-student-center',
    'campus-bridge',
    'campus-road',
    'campus-plaza',
    'campus-educ',
    'campus-osas',
    'campus-library',
    'campus-registrar',
    'campus-cit',
    'campus-bcourt',
    'campus-field',
    'campus-gymnasium',
    'campus-nstp',
    'campus-computer-lab',
    'campus-hostel',
    'campus-clinic',
    'campus-foodtech',
    'campus-graduate-school',
    'campus-engineering',
    'campus-function-hall',
    'campus-blue-bldg',
    'campus-courtyard',
    'campus-ccit',
    'campus-sciencelab',
    'campus-annex',
    'campus-old-library',
    'campus-yellow-bldg',
    'campus-abe',
    'campus-house',
    'campus-classrooms',
  ];
  for (const id of expectedCamIds) {
    assert.ok(
      CAMPUS_CAMERA_VIEWS.some((v) => v.id === id),
      `Missing camera view for ${id}`
    );
  }

  const allBoxes = [
    { name: '2F Plaza', minX: -18, maxX: 18, minZ: -10, maxZ: 1 },
    { name: 'COE', minX: -19.05, maxX: 7.05, minZ: -131.6, maxZ: -122.95 },
    { name: 'OSAS', minX: -43.8, maxX: -36.5, minZ: -95.95, maxZ: -74.05 },
    { name: '3F House', minX: 52 - 6.2, maxX: 52 + 6.2, minZ: 91 - 5.8, maxZ: 91 + 5.8 },
    ...EXTRA_CAMPUS_LOTS.map((l) => ({
      name: l.label,
      ...getLotWorldBoundingBox(l),
    })),
  ];
  for (let i = 0; i < allBoxes.length; i++) {
    for (let j = i + 1; j < allBoxes.length; j++) {
      const a = allBoxes[i];
      const b = allBoxes[j];
      const overlap =
        a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
      assert.equal(overlap, false, `Unexpected lot overlap between ${a.name} and ${b.name}`);
    }
  }

  const colliders = buildCampusColliders();
  for (const lot of EXTRA_CAMPUS_LOTS) {
    const startLocalZ = lot.depth * 0.5 + 1.5;
    const endLocalZ = lot.openAir ? 0.0 : lot.key === 'computer-lab' ? 1.8 : 0.5;
    let [px, pz] = localToWorldPoint(lot, lot.doorX, startLocalZ);
    const [tx, tz] = localToWorldPoint(lot, lot.doorX, endLocalZ);

    for (let step = 0; step < 30; step++) {
      const dx = tx - px;
      const dz = tz - pz;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.08) break;
      const move = Math.min(0.4, dist);
      const res = stepCampusWalkMovement(
        px,
        pz,
        0,
        px + (dx / dist) * move,
        pz + (dz / dist) * move,
        CAMPUS_CONSTANTS.playerRadius,
        colliders
      );
      const nextDist = Math.hypot(tx - res.x, tz - res.z);
      assert.ok(nextDist < dist, `${lot.label} entrance blocked at (${px.toFixed(2)}, ${pz.toFixed(2)})`);
      px = res.x;
      pz = res.z;
    }

    const plan =
      !lot.openAir && lot.key !== 'computer-lab' && lot.key !== 'gymnasium'
        ? FIVE_ROOM_BUILDING_PLANS[lot.key as FiveRoomExtraKey]
        : null;
    const entryRoom = plan?.rooms.find((r) => r.wallEdge === 'front-entry');
    const expectedLabel = lot.openAir
      ? `${lot.label} · Grounds`
      : lot.key === 'computer-lab'
        ? 'Computer Lab · Front Office'
        : lot.key === 'gymnasium'
          ? 'DEBESMSCAT Gymnasium · Main Court'
          : `${lot.label} · ${entryRoom!.label}`;
    assert.equal(
      getCampusRoomLabelAt(px, pz, 0, false),
      expectedLabel,
      `Player could not reach ${expectedLabel}`
    );
  }
});

test('Computer Lab has 5 walkable rooms: Front Office in front plus 4 computer rooms via hallway', () => {
  const colliders = buildCampusColliders();
  const compLot = EXTRA_CAMPUS_LOTS.find((l) => l.key === 'computer-lab');
  assert.ok(compLot, 'Computer Lab lot exists');

  const walkTo = (start: [number, number], localTarget: [number, number]): [number, number] => {
    let [px, pz] = start;
    const [tx, tz] = localToWorldPoint(compLot, localTarget[0], localTarget[1]);
    for (let s = 0; s < 55; s++) {
      const dx = tx - px;
      const dz = tz - pz;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.08) break;
      const move = Math.min(0.35, dist);
      const res = stepCampusWalkMovement(
        px,
        pz,
        0,
        px + (dx / dist) * move,
        pz + (dz / dist) * move,
        CAMPUS_CONSTANTS.playerRadius,
        colliders
      );
      assert.ok(
        Math.hypot(tx - res.x, tz - res.z) < dist,
        `Path blocked inside Computer Lab heading toward local (${localTarget[0]}, ${localTarget[1]})`
      );
      px = res.x;
      pz = res.z;
    }
    return [px, pz];
  };

  // Walk directly West from East Loop Road side (X=49.5, Z=-57.5) into front double doors -> Front Office
  const outsideComlab: [number, number] = [49.5, -57.5];
  const inOffice = walkTo(outsideComlab, [0, 1.8]);
  assert.equal(getCampusRoomLabelAt(inOffice[0], inOffice[1], 0, false), 'Computer Lab · Front Office');

  const inHall = walkTo(inOffice, [0, -0.35]);
  assert.equal(getCampusRoomLabelAt(inHall[0], inHall[1], 0, false), 'Computer Lab · Interior Hallway');

  // Visit all 4 Computer Rooms from the hallway
  const r1 = walkTo(walkTo(inHall, [-9.2, -0.35]), [-9.2, 2.2]);
  assert.equal(getCampusRoomLabelAt(r1[0], r1[1], 0, false), 'Computer Lab · Room 1 (Computers)');

  const hallBack1 = walkTo(r1, [-9.2, -0.35]);
  const r3 = walkTo(walkTo(hallBack1, [-6.9, -0.35]), [-6.9, -3.9]);
  assert.equal(getCampusRoomLabelAt(r3[0], r3[1], 0, false), 'Computer Lab · Room 3 (Computers)');

  const hallBack3 = walkTo(r3, [-6.9, -0.35]);
  const r4 = walkTo(walkTo(hallBack3, [6.9, -0.35]), [6.9, -3.9]);
  assert.equal(getCampusRoomLabelAt(r4[0], r4[1], 0, false), 'Computer Lab · Room 4 (Computers)');

  const hallBack4 = walkTo(r4, [6.9, -0.35]);
  const r2 = walkTo(walkTo(hallBack4, [9.2, -0.35]), [9.2, 2.2]);
  assert.equal(getCampusRoomLabelAt(r2[0], r2[1], 0, false), 'Computer Lab · Room 2 (Computers)');
});

test('all 23 enclosed five-room campus buildings have 5 walkable interior rooms connected via hallway', () => {
  const colliders = buildCampusColliders();

  for (const lot of EXTRA_CAMPUS_LOTS) {
    if (lot.openAir || lot.key === 'computer-lab' || lot.key === 'gymnasium') continue;
    const plan = FIVE_ROOM_BUILDING_PLANS[lot.key as FiveRoomExtraKey];
    assert.ok(plan, `Missing 5-room plan for ${lot.key}`);
    assert.equal(plan.rooms.length, 5, `${lot.label} must define 5 rooms`);

    const walkLocal = (
      start: [number, number],
      targetLocal: [number, number],
      context: string
    ): [number, number] => {
      let [px, pz] = start;
      const [tx, tz] = localToWorldPoint(lot, targetLocal[0], targetLocal[1]);
      for (let s = 0; s < 55; s++) {
        const dx = tx - px;
        const dz = tz - pz;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.08) break;
        const move = Math.min(0.35, dist);
        const res = stepCampusWalkMovement(
          px,
          pz,
          0,
          px + (dx / dist) * move,
          pz + (dz / dist) * move,
          CAMPUS_CONSTANTS.playerRadius,
          colliders
        );
        assert.ok(
          Math.hypot(tx - res.x, tz - res.z) < dist,
          `${lot.label} blocked heading to ${context} (${targetLocal[0].toFixed(2)}, ${targetLocal[1].toFixed(2)})`
        );
        px = res.x;
        pz = res.z;
      }
      return [px, pz];
    };

    const hallZ = (plan.hallBackZ + plan.hallFrontZ) * 0.5;
    const entryRoom = plan.rooms.find((r) => r.wallEdge === 'front-entry');
    assert.ok(entryRoom, `${lot.label} must have a front-entry room`);

    const startWorld = localToWorldPoint(lot, lot.doorX, lot.depth * 0.5 + 1.5);
    const inEntry = walkLocal(
      startWorld,
      [lot.doorX, (entryRoom.minZ + entryRoom.maxZ) * 0.5],
      entryRoom.label
    );
    assert.equal(
      getCampusRoomLabelAt(inEntry[0], inEntry[1], 0, false),
      `${lot.label} · ${entryRoom.label}`
    );

    let hallCursor = walkLocal(inEntry, [lot.doorX, hallZ], 'Interior Hallway');
    assert.equal(
      getCampusRoomLabelAt(hallCursor[0], hallCursor[1], 0, false),
      `${lot.label} · Interior Hallway`
    );

    for (const room of plan.rooms) {
      if (room.id === entryRoom.id) continue;
      const doorwayInHall = walkLocal(hallCursor, [room.doorX, hallZ], `${room.label} doorway`);
      const roomTargetZ =
        room.wallEdge === 'hall-to-back'
          ? (room.minZ + room.maxZ) * 0.5 + 0.15
          : (room.minZ + room.maxZ) * 0.5 - 0.15;
      const inRoom = walkLocal(doorwayInHall, [room.doorX, roomTargetZ], room.label);
      assert.equal(
        getCampusRoomLabelAt(inRoom[0], inRoom[1], 0, false),
        `${lot.label} · ${room.label}`,
        `Expected ${lot.label} · ${room.label}`
      );
      hallCursor = walkLocal(inRoom, [room.doorX, hallZ], `back from ${room.label}`);
    }
  }
});

test('campus includes parked and overturned tricycles with colliders along roads and woods', () => {
  const colliders = buildCampusColliders();
  assert.ok(TRICYCLE_PLACEMENTS.length >= 20, 'Plenty of tricycles placed across campus');
  const parked = TRICYCLE_PLACEMENTS.filter((t) => t.pose === 'parked');
  const toppled = TRICYCLE_PLACEMENTS.filter((t) => t.pose !== 'parked');
  assert.ok(parked.length >= 8, 'Includes parked tricycles');
  assert.ok(toppled.length >= 10, 'Includes overturned / nakatumba tricycles');

  for (const tri of TRICYCLE_PLACEMENTS) {
    assert.ok(
      colliders.some((c) => c.id === `campus-tricycle-${tri.id}`),
      `Missing collider for ${tri.id}`
    );
  }
});

test('every enclosed campus building provides hideable school cabinets with clear exitHidePosition spots', () => {
  const colliders = buildCampusColliders();
  const enclosedLots = EXTRA_CAMPUS_LOTS.filter((l) => !l.openAir);
  assert.ok(CAMPUS_HIDE_CABINETS.length >= 70, 'All enclosed 1F & 2F campus rooms include hiding cabinets');

  for (const lot of enclosedLots) {
    const inLot = CAMPUS_HIDE_CABINETS.filter((cab) =>
      cab.roomLabel.startsWith(`${lot.label} ·`)
    );
    assert.ok(inLot.length >= 3, `${lot.label} must include at least 3 hideable school cabinets`);
    if (getTwoStoryStairSpec(lot)) {
      const on2F = inLot.filter((cab) => cab.floor === 1);
      assert.ok(on2F.length >= 3, `${lot.label} 2F must include at least 3 hideable 2F cabinets`);
    }
  }

  for (const cab of CAMPUS_HIDE_CABINETS) {
    assert.equal(cab.canHide, true);
    assert.equal(cab.hideMode, 'wardrobe');
    assert.ok(cab.hidePosition && cab.hideLookTarget && cab.exitHidePosition);
    const [ex, , ez] = cab.exitHidePosition;
    const step = stepCampusWalkMovement(
      ex,
      ez,
      cab.floor,
      ex + 0.05,
      ez + 0.05,
      CAMPUS_CONSTANTS.playerRadius,
      colliders
    );
    const blockedShift = Math.hypot(step.x - (ex + 0.05), step.z - (ez + 0.05));
    assert.ok(
      blockedShift < 0.05,
      `Cabinet ${cab.id} exitHidePosition is wedged inside a collider at (${ex.toFixed(2)}, ${ez.toFixed(2)})`
    );
  }
});

test('all 11 two-story campus buildings have interior stairs to a walkable 2F with 5 rooms', () => {
  const colliders = buildCampusColliders();
  const twoStoryLots = EXTRA_CAMPUS_LOTS.filter((lot) => getTwoStoryStairSpec(lot) !== null);
  assert.equal(twoStoryLots.length, 11, 'Expected all 11 multi-story campus buildings');

  for (const lot of twoStoryLots) {
    const stairSpec = getTwoStoryStairSpec(lot)!;
    const plan = FIVE_ROOM_BUILDING_PLANS[lot.key as FiveRoomExtraKey];
    const r5 = plan.rooms[4];
    const hallZ = (plan.hallBackZ + plan.hallFrontZ) * 0.5;
    const stairMidZ = (stairSpec.stairMinZ + stairSpec.stairMaxZ) * 0.5;

    let floor: FloorIndex = 0;
    let floorY = stairSpec.cyBase1;

    const walkLocal = (
      start: [number, number],
      targetLocal: [number, number],
      context: string
    ): [number, number] => {
      let [px, pz] = start;
      const [tx, tz] = localToWorldPoint(lot, targetLocal[0], targetLocal[1]);
      for (let s = 0; s < 60; s++) {
        const dx = tx - px;
        const dz = tz - pz;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.08) break;
        const move = Math.min(0.35, dist);
        const res = stepCampusWalkMovement(
          px,
          pz,
          floor,
          px + (dx / dist) * move,
          pz + (dz / dist) * move,
          CAMPUS_CONSTANTS.playerRadius,
          colliders
        );
        assert.ok(
          Math.hypot(tx - res.x, tz - res.z) < dist,
          `${lot.label} blocked on floor ${floor} heading to ${context} (${targetLocal[0].toFixed(2)}, ${targetLocal[1].toFixed(2)})`
        );
        px = res.x;
        pz = res.z;
        floor = res.floor;
        floorY = res.floorY;
      }
      return [px, pz];
    };

    // Enter 1F -> hallway -> 1F r5 -> West stair foot -> climb East to 2F r5 landing
    let cur = walkLocal(localToWorldPoint(lot, lot.doorX, lot.depth * 0.5 + 1.5), [lot.doorX, hallZ], '1F Hallway');
    cur = walkLocal(cur, [r5.doorX, hallZ], '1F r5 doorway');
    cur = walkLocal(cur, [r5.doorX, (r5.minZ + r5.maxZ) * 0.5 + 0.35], '1F r5');
    cur = walkLocal(cur, [stairSpec.stairMinX - 0.42, stairMidZ], '1F stair foot');
    cur = walkLocal(cur, [stairSpec.stairMaxX + 0.48, stairMidZ], '2F stair landing');

    assert.equal(floor, 1, `${lot.label} player must arrive on 2F after climbing stairs`);
    assert.ok(
      Math.abs(floorY - stairSpec.cyBase2) < 0.02,
      `${lot.label} 2F floorY (${floorY}) must match cyBase2 (${stairSpec.cyBase2})`
    );
    assert.equal(
      getCampusRoomLabelAt(cur[0], cur[1], floor, false),
      `${lot.label} · 2F ${r5.label}`
    );

    // Step out into 2F Interior Hallway and verify all 5 2F rooms are reachable
    cur = walkLocal(cur, [r5.doorX, stairSpec.stairMaxZ + 0.65], '2F r5 doorway');
    let hallCursor = walkLocal(cur, [r5.doorX, hallZ], '2F Hallway');
    assert.equal(
      getCampusRoomLabelAt(hallCursor[0], hallCursor[1], floor, false),
      `${lot.label} · 2F Interior Hallway`
    );

    for (const room of plan.rooms) {
      const doorway = walkLocal(hallCursor, [room.doorX, hallZ], `2F ${room.label} doorway`);
      const targetZ =
        room.wallEdge === 'hall-to-back'
          ? (room.minZ + room.maxZ) * 0.5 + 0.25
          : (room.minZ + room.maxZ) * 0.5 - 0.15;
      const inRoom = walkLocal(doorway, [room.doorX, targetZ], `2F ${room.label}`);
      assert.equal(
        getCampusRoomLabelAt(inRoom[0], inRoom[1], floor, false),
        `${lot.label} · 2F ${room.label}`
      );
      hallCursor = walkLocal(inRoom, [room.doorX, hallZ], `back from 2F ${room.label}`);
    }
  }
});

test('Main Gate and all 22 enclosed campus buildings block entry when locked and allow passage once unlocked', () => {
  const colliders = buildCampusColliders();
  const lockedAll: CampusLockState = {
    gateUnlocked: false,
    unlockedDoors: new Set<string>(),
  };

  for (const testX of [0, 3.2, -14.0, 28.0]) {
    let pz = 322.6;
    for (let i = 0; i < 10; i++) {
      const res = stepCampusWalkMovement(
        testX,
        pz,
        0,
        testX,
        pz + 0.4,
        CAMPUS_CONSTANTS.playerRadius,
        colliders,
        lockedAll
      );
      pz = res.z;
    }
    assert.ok(pz < 324.0, `Closed Main Gate/fence must block exit at x=${testX}, got z=${pz}`);
  }

  const gateOpen: CampusLockState = {
    gateUnlocked: true,
    unlockedDoors: new Set<string>(),
  };
  let gz = 322.6;
  for (let i = 0; i < 12; i++) {
    const res = stepCampusWalkMovement(0, gz, 0, 0, gz + 0.4, CAMPUS_CONSTANTS.playerRadius, colliders, gateOpen);
    gz = res.z;
  }
  assert.ok(gz > 325.5, `Unlocked Main Gate must allow escape past z=324, got z=${gz}`);

  const coveredBuildings = new Set(CAMPUS_LOCKED_DOOR_SPECS.map((d) => d.buildingKey));
  assert.equal(coveredBuildings.size, 22, 'All 22 enclosed campaign buildings + 3F House must have locked doors');

  const doorChecks: {
    buildingKey: Parameters<typeof getDoorIdsForBuilding>[0];
    outside: [number, number];
    inside: [number, number];
  }[] = [
    { buildingKey: 'student-center', outside: [-28.0, 256.0], inside: [-32.0, 256.0] },
    { buildingKey: 'annex', outside: [-28.0, 279.45], inside: [-32.0, 279.45] },
    { buildingKey: 'plaza', outside: [0.5, -0.5], inside: [0.5, -3.5] },
    { buildingKey: 'coe', outside: [-6.2, -123.5], inside: [-6.2, -126.5] },
    { buildingKey: 'osas', outside: [-44.0, -82.475], inside: [-40.0, -82.475] },
    { buildingKey: 'house', outside: [52.0, 83.8], inside: [52.0, 87.0] },
  ];

  for (const chk of doorChecks) {
    let [px, pz] = chk.outside;
    const [tx, tz] = chk.inside;
    for (let s = 0; s < 25; s++) {
      const dx = tx - px;
      const dz = tz - pz;
      const d = Math.hypot(dx, dz);
      if (d < 0.05) break;
      const res = stepCampusWalkMovement(
        px,
        pz,
        0,
        px + (dx / d) * Math.min(0.35, d),
        pz + (dz / d) * Math.min(0.35, d),
        CAMPUS_CONSTANTS.playerRadius,
        colliders,
        lockedAll
      );
      px = res.x;
      pz = res.z;
    }
    const distStill = Math.hypot(tx - px, tz - pz);
    assert.ok(distStill > 1.0, `Locked door for ${chk.buildingKey} failed to block player (dist=${distStill})`);

    const unlockedState: CampusLockState = {
      gateUnlocked: false,
      unlockedDoors: new Set(getDoorIdsForBuilding(chk.buildingKey)),
    };
    let [ux, uz] = chk.outside;
    for (let s = 0; s < 30; s++) {
      const dx = tx - ux;
      const dz = tz - uz;
      const d = Math.hypot(dx, dz);
      if (d < 0.08) break;
      const res = stepCampusWalkMovement(
        ux,
        uz,
        0,
        ux + (dx / d) * Math.min(0.35, d),
        uz + (dz / d) * Math.min(0.35, d),
        CAMPUS_CONSTANTS.playerRadius,
        colliders,
        unlockedState
      );
      ux = res.x;
      uz = res.z;
    }
    assert.ok(
      Math.hypot(tx - ux, tz - uz) < 0.25,
      `Unlocked door for ${chk.buildingKey} must let player walk inside`
    );
  }
});

