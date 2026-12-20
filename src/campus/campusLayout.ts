import {
  buildExtraBuildingColliders,
  COMPUTER_LAB_LAYOUT,
  EXTRA_CAMPUS_LOTS,
  ExtraCampusBuildingKey,
  FIVE_ROOM_BUILDING_PLANS,
  FiveRoomExtraKey,
  getExtraBuildingLabelAt,
  getTwoStoryStairSpec,
  localToWorldPoint,
  worldToLocalPoint,
} from '../campusBuildings/campusBuildingLayout';
import { buildCoeColliders, COE_CONSTANTS, getCoeRoomLabelAt } from '../coe/coeLayout';
import {
  BoxCollider,
  FloorFilterId,
  FloorIndex,
  getRoomLabelAt,
  HOUSE_STAIRS,
  buildHouseColliders,
  resolveCircleCollision,
  resolvePlayerVerticalState,
} from '../house/layout';
import { buildOsasColliders, getOsasRoomLabelAt, OSAS_CONSTANTS } from '../osas/osasLayout';
import {
  buildPlazaColliders,
  getPlazaRoomLabelAt,
  PLAZA_CONSTANTS,
} from '../plaza/plazaLayout';

export type CampusCameraId =
  | 'campus-overview'
  | 'campus-aerial'
  | 'campus-gate'
  | 'campus-park'
  | 'campus-rice-field'
  | 'campus-student-center'
  | 'campus-bridge'
  | 'campus-road'
  | 'campus-plaza'
  | 'campus-educ'
  | 'campus-osas'
  | 'campus-house'
  | 'campus-library'
  | 'campus-old-library'
  | 'campus-registrar'
  | 'campus-ccit'
  | 'campus-engineering'
  | 'campus-cit'
  | 'campus-sciencelab'
  | 'campus-foodtech'
  | 'campus-function-hall'
  | 'campus-yellow-bldg'
  | 'campus-blue-bldg'
  | 'campus-courtyard'
  | 'campus-annex'
  | 'campus-abe'
  | 'campus-computer-lab'
  | 'campus-hostel'
  | 'campus-clinic'
  | 'campus-graduate-school'
  | 'campus-nstp'
  | 'campus-gymnasium'
  | 'campus-bcourt'
  | 'campus-field'
  | 'campus-classrooms';

export interface CampusCameraView {
  id: CampusCameraId;
  floor: FloorFilterId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMPUS_LOT_TRANSFORMS = {
  plaza: { x: 0, y: 0, z: -2.0, rotY: 0 },
  coe: { x: -6.0, y: 0, z: -126.5, rotY: 0 },
  osas: { x: -41.0, y: 0, z: -85.0, rotY: -Math.PI * 0.5 },
  house: { x: 52.0, y: 0.16, z: 91.0, rotY: Math.PI },
} as const;

export type CampusBuildingKey =
  | Exclude<
      ExtraCampusBuildingKey,
      | 'bcourt-bleacher'
      | 'gymnasium'
      | 'nstp'
      | 'classroom-south'
      | 'classroom-row'
      | 'classroom-2f'
      | 'classroom-east'
      | 'classroom-educ'
    >
  | 'plaza'
  | 'coe'
  | 'osas'
  | 'house';

export interface CampusLockState {
  gateUnlocked: boolean;
  unlockedDoors: ReadonlySet<string>;
}

export interface LockedBuildingDoorSpec {
  id: string;
  buildingKey: CampusBuildingKey;
  buildingLabel: string;
  keyId: string;
  keyName: string;
  floor: FloorIndex;
  yBase: number;
  doorX: number;
  doorZ: number;
  doorWidth: number;
  doorHeight: number;
  rotY: number;
  collider: BoxCollider;
}

function makeLockedDoorSpec(cfg: {
  id: string;
  buildingKey: CampusBuildingKey;
  buildingLabel: string;
  keyId: string;
  keyName: string;
  yBase: number;
  doorX: number;
  doorZ: number;
  doorWidth: number;
  doorHeight: number;
  rotY: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}): LockedBuildingDoorSpec {
  return {
    id: cfg.id,
    buildingKey: cfg.buildingKey,
    buildingLabel: cfg.buildingLabel,
    keyId: cfg.keyId,
    keyName: cfg.keyName,
    floor: 0,
    yBase: cfg.yBase,
    doorX: cfg.doorX,
    doorZ: cfg.doorZ,
    doorWidth: cfg.doorWidth,
    doorHeight: cfg.doorHeight,
    rotY: cfg.rotY,
    collider: {
      id: `lock-${cfg.id}`,
      floor: 0,
      minX: cfg.minX,
      maxX: cfg.maxX,
      minZ: cfg.minZ,
      maxZ: cfg.maxZ,
      lockedDoorId: cfg.id,
    },
  };
}

const BUILDING_KEY_META: Record<CampusBuildingKey, { keyId: string; keyName: string }> = {
  'student-center': { keyId: 'key-student-center', keyName: 'Student Center Key' },
  annex: { keyId: 'key-annex', keyName: 'Annex Building Key' },
  abe: { keyId: 'key-abe', keyName: 'ABE Building Key' },
  'yellow-bldg': { keyId: 'key-yellow-bldg', keyName: 'Yellow Building Key' },
  sciencelab: { keyId: 'key-sciencelab', keyName: 'Science Lab Key' },
  'blue-bldg': { keyId: 'key-blue-bldg', keyName: 'Blue Building Key' },
  ccit: { keyId: 'key-ccit', keyName: 'CCIT Building Key' },
  'old-library': { keyId: 'key-old-library', keyName: 'Old Library Key' },
  plaza: { keyId: 'key-plaza', keyName: '2F Campus Plaza Key' },
  library: { keyId: 'key-library', keyName: 'General Library Key' },
  registrar: { keyId: 'key-registrar', keyName: 'Registration Office Key' },
  cit: { keyId: 'key-cit', keyName: 'CIT Building Key' },
  'function-hall': { keyId: 'key-function-hall', keyName: 'Function Hall Key' },
  hostel: { keyId: 'key-hostel', keyName: 'Campus Hostel Key' },
  clinic: { keyId: 'key-clinic', keyName: 'Campus Clinic Key' },
  foodtech: { keyId: 'key-foodtech', keyName: 'Foodtech Building Key' },
  coe: { keyId: 'key-coe', keyName: 'College of Education Key' },
  osas: { keyId: 'key-osas', keyName: 'OSAS Building Key' },
  'graduate-school': { keyId: 'key-graduate-school', keyName: 'Graduate School Key' },
  engineering: { keyId: 'key-engineering', keyName: 'Engineering Building Key' },
  'computer-lab': { keyId: 'key-computer-lab', keyName: 'Computer Lab Key' },
  house: { keyId: 'key-house', keyName: '3F House Master Key' },
};

function buildLockedBuildingDoorSpecs(): LockedBuildingDoorSpec[] {
  const specs: LockedBuildingDoorSpec[] = [];

  for (const lot of EXTRA_CAMPUS_LOTS) {
    if (lot.openAir || lot.openDoor) continue;
    const bKey = lot.key as CampusBuildingKey;
    const meta = BUILDING_KEY_META[bKey];
    const stairSpec = getTwoStoryStairSpec(lot);
    const yBase = stairSpec ? stairSpec.cyBase1 : 0.22;

    if (lot.key === 'computer-lab') {
      const cl = COMPUTER_LAB_LAYOUT;
      const [dx, dz] = localToWorldPoint(lot, cl.doors.mainX, cl.frontZ);
      const [ax, az] = localToWorldPoint(lot, cl.doors.mainX - cl.doors.mainW * 0.5, cl.frontZ - 0.14);
      const [bx, bz] = localToWorldPoint(lot, cl.doors.mainX + cl.doors.mainW * 0.5, cl.frontZ + 0.14);
      specs.push(
        makeLockedDoorSpec({
          id: `door-${lot.key}`,
          buildingKey: bKey,
          buildingLabel: lot.label,
          keyId: meta.keyId,
          keyName: meta.keyName,
          yBase,
          doorX: dx,
          doorZ: dz,
          doorWidth: cl.doors.mainW,
          doorHeight: 2.35,
          rotY: lot.rotY,
          minX: Math.min(ax, bx),
          maxX: Math.max(ax, bx),
          minZ: Math.min(az, bz),
          maxZ: Math.max(az, bz),
        })
      );
      continue;
    }

    const plan = FIVE_ROOM_BUILDING_PLANS[lot.key as FiveRoomExtraKey];
    const doorHalf = 1.15;
    const [dx, dz] = localToWorldPoint(lot, lot.doorX, plan.frontZ);
    const [ax, az] = localToWorldPoint(lot, lot.doorX - doorHalf, plan.frontZ - 0.14);
    const [bx, bz] = localToWorldPoint(lot, lot.doorX + doorHalf, plan.frontZ + 0.14);
    specs.push(
      makeLockedDoorSpec({
        id: `door-${lot.key}`,
        buildingKey: bKey,
        buildingLabel: lot.label,
        keyId: meta.keyId,
        keyName: meta.keyName,
        yBase,
        doorX: dx,
        doorZ: dz,
        doorWidth: doorHalf * 2,
        doorHeight: 2.32,
        rotY: lot.rotY,
        minX: Math.min(ax, bx),
        maxX: Math.max(ax, bx),
        minZ: Math.min(az, bz),
        maxZ: Math.max(az, bz),
      })
    );
  }

  const plazaOrigin = CAMPUS_LOT_TRANSFORMS.plaza;
  for (const pd of [
    { id: 'door-plaza-w', cx: -11.2, w: 2.0 },
    { id: 'door-plaza-c', cx: 0.5, w: 2.2 },
    { id: 'door-plaza-e', cx: 13.9, w: 2.2 },
  ]) {
    specs.push(
      makeLockedDoorSpec({
        id: pd.id,
        buildingKey: 'plaza',
        buildingLabel: '2F Campus Plaza',
        keyId: BUILDING_KEY_META.plaza.keyId,
        keyName: BUILDING_KEY_META.plaza.keyName,
        yBase: PLAZA_CONSTANTS.slab1Y,
        doorX: plazaOrigin.x + pd.cx,
        doorZ: plazaOrigin.z + 0.25,
        doorWidth: pd.w,
        doorHeight: 2.45,
        rotY: 0,
        minX: plazaOrigin.x + pd.cx - pd.w * 0.5,
        maxX: plazaOrigin.x + pd.cx + pd.w * 0.5,
        minZ: plazaOrigin.z + 0.12,
        maxZ: plazaOrigin.z + 0.38,
      })
    );
  }

  const coeOrigin = CAMPUS_LOT_TRANSFORMS.coe;
  specs.push(
    makeLockedDoorSpec({
      id: 'door-coe',
      buildingKey: 'coe',
      buildingLabel: 'College of Education',
      keyId: BUILDING_KEY_META.coe.keyId,
      keyName: BUILDING_KEY_META.coe.keyName,
      yBase: COE_CONSTANTS.porchY,
      doorX: coeOrigin.x - 0.2,
      doorZ: coeOrigin.z + 1.085,
      doorWidth: 1.5,
      doorHeight: 2.35,
      rotY: 0,
      minX: coeOrigin.x - 0.95,
      maxX: coeOrigin.x + 0.55,
      minZ: coeOrigin.z + 0.95,
      maxZ: coeOrigin.z + 1.22,
    })
  );

  // OSAS rotated -PI/2 (facing West -X toward West Loop Road)
  const osasOrigin = CAMPUS_LOT_TRANSFORMS.osas;
  for (const od of [
    { id: 'door-osas-l', cx: -2.525, w: 1.75 },
    { id: 'door-osas-r', cx: 2.525, w: 1.75 },
  ]) {
    const [dx, dz] = localToWorldPoint(osasOrigin, od.cx, 0.92);
    const [ax, az] = localToWorldPoint(osasOrigin, od.cx - od.w * 0.5, 0.8);
    const [bx, bz] = localToWorldPoint(osasOrigin, od.cx + od.w * 0.5, 1.04);
    specs.push(
      makeLockedDoorSpec({
        id: od.id,
        buildingKey: 'osas',
        buildingLabel: 'OSAS Building',
        keyId: BUILDING_KEY_META.osas.keyId,
        keyName: BUILDING_KEY_META.osas.keyName,
        yBase: OSAS_CONSTANTS.porchY,
        doorX: dx,
        doorZ: dz,
        doorWidth: od.w,
        doorHeight: 2.32,
        rotY: osasOrigin.rotY,
        minX: Math.min(ax, bx),
        maxX: Math.max(ax, bx),
        minZ: Math.min(az, bz),
        maxZ: Math.max(az, bz),
      })
    );
  }

  const houseOrigin = CAMPUS_LOT_TRANSFORMS.house;
  specs.push(
    makeLockedDoorSpec({
      id: 'door-house',
      buildingKey: 'house',
      buildingLabel: '3F Haunted House',
      keyId: BUILDING_KEY_META.house.keyId,
      keyName: BUILDING_KEY_META.house.keyName,
      yBase: houseOrigin.y,
      doorX: houseOrigin.x,
      doorZ: houseOrigin.z - 5.6,
      doorWidth: 1.24,
      doorHeight: 2.24,
      rotY: Math.PI,
      minX: houseOrigin.x - 0.65,
      maxX: houseOrigin.x + 0.65,
      minZ: houseOrigin.z - 5.74,
      maxZ: houseOrigin.z - 5.46,
    })
  );

  return specs;
}

export const CAMPUS_LOCKED_DOOR_SPECS: readonly LockedBuildingDoorSpec[] =
  buildLockedBuildingDoorSpecs();

export function getDoorIdsForBuilding(buildingKey: CampusBuildingKey): string[] {
  return CAMPUS_LOCKED_DOOR_SPECS.filter((d) => d.buildingKey === buildingKey).map((d) => d.id);
}

export type TricyclePose = 'parked' | 'toppled-left' | 'toppled-right' | 'toppled-upside';

export interface TricyclePlacement {
  id: string;
  x: number;
  z: number;
  yaw: number;
  pose: TricyclePose;
  cabColor: string;
  todaNumber: string;
  flickerHeadlight?: boolean;
}

// 22 abandoned Philippine tricycles spanning Page 1 Gate (Z=324) -> Bridge (Z=194) -> Page 3 -> Page 4 Loop
export const TRICYCLE_PLACEMENTS: readonly TricyclePlacement[] = [
  { id: 'tri-01', x: -3.1, z: 311.5, yaw: 0.14, pose: 'parked', cabColor: '#43733b', todaNumber: '281' },
  { id: 'tri-02', x: 3.05, z: 314.0, yaw: -2.45, pose: 'toppled-left', cabColor: '#2d5c57', todaNumber: '047', flickerHeadlight: true },
  { id: 'tri-03', x: -3.1, z: 282.0, yaw: -0.08, pose: 'parked', cabColor: '#8d6e29', todaNumber: '113' },
  { id: 'tri-04', x: 3.1, z: 248.0, yaw: 2.95, pose: 'parked', cabColor: '#6f2424', todaNumber: '319' },
  { id: 'tri-05', x: -3.0, z: 215.5, yaw: 0.72, pose: 'toppled-right', cabColor: '#43733b', todaNumber: '084', flickerHeadlight: true },
  { id: 'tri-06', x: 3.1, z: 175.0, yaw: 3.05, pose: 'parked', cabColor: '#27405e', todaNumber: '172' },
  { id: 'tri-07', x: -3.1, z: 158.0, yaw: -0.22, pose: 'toppled-upside', cabColor: '#8d6e29', todaNumber: '405' },
  { id: 'tri-08', x: 3.1, z: 141.0, yaw: 2.78, pose: 'parked', cabColor: '#43733b', todaNumber: '215' },
  { id: 'tri-09', x: 3.0, z: 118.5, yaw: -1.15, pose: 'toppled-left', cabColor: '#6f2424', todaNumber: '066' },
  { id: 'tri-10', x: -3.1, z: 98.0, yaw: 0.35, pose: 'toppled-right', cabColor: '#27405e', todaNumber: '512' },
  { id: 'tri-11', x: 3.1, z: 80.5, yaw: 2.9, pose: 'parked', cabColor: '#2d5c57', todaNumber: '098' },
  { id: 'tri-12', x: -3.1, z: 61.5, yaw: -0.15, pose: 'parked', cabColor: '#43733b', todaNumber: '334' },
  { id: 'tri-13', x: 3.05, z: 53.0, yaw: 1.95, pose: 'toppled-left', cabColor: '#8d6e29', todaNumber: '199', flickerHeadlight: true },
  { id: 'tri-14', x: -24.5, z: 319.6, yaw: 1.35, pose: 'toppled-upside', cabColor: '#6f2424', todaNumber: '260' },
  { id: 'tri-15', x: -12.6, z: 27.0, yaw: -0.75, pose: 'toppled-right', cabColor: '#43733b', todaNumber: '018' },
  { id: 'tri-16', x: 12.6, z: 27.0, yaw: 2.35, pose: 'parked', cabColor: '#27405e', todaNumber: '147' },
  { id: 'tri-17', x: -18.5, z: -15.8, yaw: 1.52, pose: 'parked', cabColor: '#8d6e29', todaNumber: '229' },
  { id: 'tri-18', x: 18.5, z: -15.8, yaw: -1.35, pose: 'toppled-left', cabColor: '#2d5c57', todaNumber: '308' },
  { id: 'tri-19', x: -14.0, z: -112.0, yaw: 1.48, pose: 'toppled-right', cabColor: '#6f2424', todaNumber: '055' },
  { id: 'tri-20', x: 38.5, z: 86.2, yaw: 0.85, pose: 'toppled-upside', cabColor: '#43733b', todaNumber: '666' },
  { id: 'tri-21', x: 54.0, z: -6.5, yaw: 0.1, pose: 'parked', cabColor: '#27405e', todaNumber: '410' },
  { id: 'tri-22', x: -54.0, z: -31.0, yaw: 3.0, pose: 'toppled-left', cabColor: '#8d6e29', todaNumber: '714' },
];

// Page 1 curved branch road: first left turn inside the gate toward DEBESMSCAT Park (-53, 296)
export const PARK_ROAD_PTS: readonly [number, number][] = [
  [-2.5, 316.0],
  [-14.0, 316.0],
  [-23.5, 315.5],
  [-36.0, 312.5],
  [-46.0, 305.0],
  [-52.0, 297.5],
];

// Smooth quadratic Bezier arms linking Roundabout (0, +34) to West/East Loop Roads (±56, +7.5)
function sampleLoopArm(side: -1 | 1, steps = 12): readonly [number, number][] {
  const pts: [number, number][] = [];
  const p0x = side * 11.4;
  const p0z = 34.0;
  const p1x = side * 44.0;
  const p1z = 32.0;
  const p2x = side * 56.0;
  const p2z = 7.5;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    pts.push([
      mt * mt * p0x + 2 * mt * t * p1x + t * t * p2x,
      mt * mt * p0z + 2 * mt * t * p1z + t * t * p2z,
    ]);
  }
  return pts;
}

export const LOOP_ARM_WEST_PTS = sampleLoopArm(-1);
export const LOOP_ARM_EAST_PTS = sampleLoopArm(1);

export const CAMPUS_ROAD_BOUNDS = {
  // Page 1 South Main Gate & Stitched Main Avenue (X: -4..+4, Z: 46.5..336)
  gateZ: 324.0,
  entranceRoadMinX: -4.0,
  entranceRoadMaxX: 4.0,
  entranceRoadMinZ: 46.5,
  entranceRoadMaxZ: 336.0,
  westSidewalkMinX: -6.2,
  westSidewalkMaxX: -4.0,
  eastSidewalkMinX: 4.0,
  eastSidewalkMaxX: 6.2,

  // Page 1 Curved DEBESMSCAT Park Branch Road & Inner Access Road (Classroom / Annex / Student Center)
  parkRoadHalfWidth: 2.4,
  parkCenterX: -53.0,
  parkCenterZ: 296.0,
  page1InnerRoadMinX: -26.5,
  page1InnerRoadMaxX: -20.5,
  page1InnerRoadMinZ: 254.0,
  page1InnerRoadMaxZ: 316.0,
  // Page 1 Student Center north turnoff spur (X: -29.0..-20.5, Z: 253.5..258.5)
  studentCenterSpurMinX: -29.0,
  studentCenterSpurMaxX: -20.5,
  studentCenterSpurMinZ: 253.5,
  studentCenterSpurMaxZ: 258.5,
  // Page 1 Classroom Row T-Driveway branching West off Main Avenue
  classroomDriveMinX: -27.5,
  classroomDriveMaxX: -4.0,
  classroomDriveMinZ: 226.5,
  classroomDriveMaxZ: 231.5,

  // Page 2 River & Walkable Concrete Bridge
  riverMinZ: 189.0,
  riverMaxZ: 199.0,
  bridgeMinZ: 188.5,
  bridgeMaxZ: 199.5,
  bridgeHalfWidth: 6.4,

  // Page 3 East Woods Paved Branch Road (Old Library / Yellow Bldg -> 3F House woods)
  eastBranchRoadMinX: 4.0,
  eastBranchRoadMaxX: 45.0,
  eastBranchRoadMinZ: 88.5,
  eastBranchRoadMaxZ: 93.5,

  // Page 4 Traffic Roundabout directly South of 2F Campus Plaza forecourt
  roundaboutCenterX: 0.0,
  roundaboutCenterZ: 34.0,
  roundaboutInnerR: 6.5,
  roundaboutOuterR: 13.0,

  // Page 4 Oval Perimeter Loop Road (West X=-56, East X=+56, North Top Z=-114, corner R=20)
  loopHalfWidth: 3.5,
  westLoopCenterX: -56.0,
  westLoopMinX: -59.5,
  westLoopMaxX: -52.5,
  eastLoopCenterX: 56.0,
  eastLoopMinX: 52.5,
  eastLoopMaxX: 59.5,
  loopStraightMinZ: -94.0,
  loopStraightMaxZ: 8.0,
  topLoopCenterZ: -114.0,
  topLoopMinZ: -117.5,
  topLoopMaxZ: -110.5,
  topLoopStraightHalfX: 36.0,
  topCornerRadius: 20.0,
  topCornerInnerR: 16.5,
  topCornerOuterR: 23.5,

  // Page 4 North Apex COE Entry Driveway
  coeDriveMinX: -8.5,
  coeDriveMaxX: -3.5,
  coeDriveMinZ: -123.5,
  coeDriveMaxZ: -114.0,

  // Inner Cross Road behind Plaza & fronting Gen Lib / Registrar / CIT
  crossRoadMinZ: -22.0,
  crossRoadMaxZ: -15.0,
  crossRoadCenterZ: -18.5,
  crossRoadMinX: -52.5,
  crossRoadMaxX: 52.5,

  // Athletic Field center inside upper loop
  groundCenterX: 0.0,
  groundCenterZ: -75.0,

  // Crosswalk coordinates across Entrance Avenue, Cross Road & North Loop
  entranceCrosswalkZs: [66, 100, 134, 168, 224, 260, 300] as readonly number[],
  crossRoadCrosswalkXs: [-34, 0, 34] as readonly number[],
  topLoopCrosswalkXs: [-24, 0, 24] as readonly number[],
} as const;

export const CAMPUS_CONSTANTS = {
  playerHeight: 1.62,
  playerRadius: 0.28,
  groundY: 0.0,
  roadY: 0.035,
  sidewalkY: 0.06,
  // Spawn right inside Main Gate facing straight North up Entrance Avenue!
  spawnPosition: [0.0, 1.68, 318.0] as [number, number, number],
  spawnYaw: 0.0,
} as const;

export const CAMPUS_CAMERA_VIEWS: CampusCameraView[] = [
  {
    id: 'campus-overview',
    floor: 'all',
    label: 'Full Campus Overview',
    position: [0.0, 210.0, 395.0],
    target: [0.0, 2.0, 95.0],
  },
  {
    id: 'campus-aerial',
    floor: 'all',
    label: 'Top-Down Map',
    position: [0.0, 560.0, 96.0],
    target: [0.0, 0.0, 96.0],
  },
  {
    id: 'campus-gate',
    floor: 'all',
    label: 'Main Gate & Guard Tent',
    position: [3.0, 11.5, 348.0],
    target: [0.0, 2.8, 310.0],
  },
  {
    id: 'campus-park',
    floor: 'all',
    label: 'DEBESMSCAT Park',
    position: [-26.0, 18.0, 326.0],
    target: [-46.0, 1.2, 294.0],
  },
  {
    id: 'campus-classrooms',
    floor: 'all',
    label: 'Gate Classroom',
    position: [-14.0, 5.4, 305.0],
    target: [-33.0, 2.0, 305.0],
  },
  {
    id: 'campus-annex',
    floor: 'all',
    label: 'Annex Building',
    position: [-14.0, 5.4, 281.5],
    target: [-33.0, 2.2, 281.5],
  },
  {
    id: 'campus-rice-field',
    floor: 'all',
    label: 'Rice Field & Classrooms',
    position: [6.0, 16.5, 256.0],
    target: [-22.0, 1.4, 256.0],
  },
  {
    id: 'campus-student-center',
    floor: 'all',
    label: 'Student Center',
    position: [-14.0, 6.2, 256.0],
    target: [-33.0, 2.2, 256.0],
  },
  {
    id: 'campus-bridge',
    floor: 'all',
    label: 'River, Bridge & Dam',
    position: [22.0, 12.0, 215.0],
    target: [0.0, 0.8, 194.0],
  },
  {
    id: 'campus-road',
    floor: 'all',
    label: 'Entrance Ave -> Roundabout',
    position: [0.0, 10.5, 180.0],
    target: [0.0, 2.5, 34.0],
  },
  {
    id: 'campus-sciencelab',
    floor: 'all',
    label: 'Science Lab (2F)',
    position: [0.0, 6.8, 152.0],
    target: [-19.5, 3.4, 150.0],
  },
  {
    id: 'campus-abe',
    floor: 'all',
    label: 'ABE Building (2F)',
    position: [0.0, 6.8, 158.0],
    target: [19.5, 3.4, 156.0],
  },
  {
    id: 'campus-ccit',
    floor: 'all',
    label: 'CCIT Building (2F)',
    position: [-1.0, 6.6, 127.0],
    target: [-19.5, 3.4, 126.0],
  },
  {
    id: 'campus-yellow-bldg',
    floor: 'all',
    label: 'Yellow Building (2F)',
    position: [0.0, 6.8, 114.0],
    target: [19.5, 3.4, 113.0],
  },
  {
    id: 'campus-courtyard',
    floor: 'all',
    label: 'Trees, Table & Chairs',
    position: [3.5, 6.2, 116.0],
    target: [-11.5, 1.5, 96.0],
  },
  {
    id: 'campus-blue-bldg',
    floor: 'all',
    label: 'Blue Building (2F)',
    position: [0.0, 6.6, 96.0],
    target: [-19.5, 3.4, 95.0],
  },
  {
    id: 'campus-function-hall',
    floor: 'all',
    label: 'Function Hall (2F)',
    position: [0.0, 6.6, 68.0],
    target: [-19.5, 3.4, 67.5],
  },
  {
    id: 'campus-old-library',
    floor: 'all',
    label: 'Old Library (2F)',
    position: [0.0, 6.6, 70.0],
    target: [19.5, 3.4, 70.0],
  },
  {
    id: 'campus-house',
    floor: 'all',
    label: '3F Haunted House (Woods)',
    position: [52.0, 6.2, 72.0],
    target: [52.0, 3.6, 91.0],
  },
  {
    id: 'campus-plaza',
    floor: 'all',
    label: '2F Plaza & 6 Stands',
    position: [-1.0, 6.0, 22.0],
    target: [0.0, 2.8, -2.0],
  },
  {
    id: 'campus-library',
    floor: 'all',
    label: 'General Library',
    position: [-26.5, 6.0, -14.0],
    target: [-26.5, 2.4, -31.5],
  },
  {
    id: 'campus-registrar',
    floor: 'all',
    label: 'Registration Office',
    position: [0.0, 6.0, -14.0],
    target: [0.0, 2.4, -31.5],
  },
  {
    id: 'campus-cit',
    floor: 'all',
    label: 'CIT Building (2F)',
    position: [24.5, 6.8, -14.0],
    target: [24.5, 3.4, -31.5],
  },
  {
    id: 'campus-bcourt',
    floor: 'all',
    label: 'Bleachers & B-Court',
    position: [-18.0, 10.5, -40.0],
    target: [0.0, 1.5, -53.0],
  },
  {
    id: 'campus-field',
    floor: 'all',
    label: 'Athletic Field',
    position: [-24.0, 13.0, -64.0],
    target: [0.0, 0.5, -75.0],
  },
  {
    id: 'campus-gymnasium',
    floor: 'all',
    label: 'Gymnasium',
    position: [0.0, 8.8, -78.0],
    target: [0.0, 3.6, -97.0],
  },
  {
    id: 'campus-nstp',
    floor: 'all',
    label: 'NSTP Building',
    position: [-56.0, 5.2, -58.0],
    target: [-41.0, 2.0, -58.0],
  },
  {
    id: 'campus-osas',
    floor: 'all',
    label: 'OSAS Building',
    position: [-56.0, 5.2, -85.0],
    target: [-41.0, 2.2, -85.0],
  },
  {
    id: 'campus-hostel',
    floor: 'all',
    label: 'Campus Hostel (2F)',
    position: [-53.0, 6.4, -22.0],
    target: [-70.0, 3.2, -22.0],
  },
  {
    id: 'campus-clinic',
    floor: 'all',
    label: 'Campus Clinic',
    position: [-53.0, 5.2, -68.0],
    target: [-70.0, 2.2, -68.0],
  },
  {
    id: 'campus-computer-lab',
    floor: 'all',
    label: 'Computer Lab',
    position: [57.5, 5.8, -57.5],
    target: [40.5, 2.2, -57.5],
  },
  {
    id: 'campus-foodtech',
    floor: 'all',
    label: 'Foodtech Building',
    position: [57.5, 5.4, -87.0],
    target: [40.5, 2.2, -87.0],
  },
  {
    id: 'campus-engineering',
    floor: 'all',
    label: 'Engineering',
    position: [54.0, 5.4, -48.0],
    target: [70.0, 2.2, -54.0],
  },
  {
    id: 'campus-graduate-school',
    floor: 'all',
    label: 'Graduate School (2F)',
    position: [54.0, 6.6, -90.0],
    target: [70.0, 3.4, -90.0],
  },
  {
    id: 'campus-educ',
    floor: 'all',
    label: 'Education & Classroom',
    position: [3.5, 9.2, -102.0],
    target: [4.5, 2.4, -126.5],
  },
];

function translateCollider(col: BoxCollider, dx: number, dz: number, prefix: string): BoxCollider {
  return {
    ...col,
    id: `${prefix}-${col.id}`,
    minX: col.minX + dx,
    maxX: col.maxX + dx,
    minZ: col.minZ + dz,
    maxZ: col.maxZ + dz,
  };
}

function rotateNegY90Collider(col: BoxCollider, cx: number, cz: number, prefix: string): BoxCollider {
  return {
    ...col,
    id: `${prefix}-${col.id}`,
    minX: cx - col.maxZ,
    maxX: cx - col.minZ,
    minZ: cz + col.minX,
    maxZ: cz + col.maxX,
  };
}

function rotate180Collider(col: BoxCollider, cx: number, cz: number, prefix: string): BoxCollider {
  return {
    ...col,
    id: `${prefix}-${col.id}`,
    minX: cx - col.maxX,
    maxX: cx - col.minX,
    minZ: cz - col.maxZ,
    maxZ: cz - col.minZ,
  };
}

export function buildCampusColliders(): BoxCollider[] {
  const colliders: BoxCollider[] = [];

  // 1. 2F Campus Plaza
  for (const c of buildPlazaColliders()) {
    colliders.push(
      translateCollider(c, CAMPUS_LOT_TRANSFORMS.plaza.x, CAMPUS_LOT_TRANSFORMS.plaza.z, 'campus-plaza')
    );
  }

  // 2. College of Education (Top North Apex)
  for (const c of buildCoeColliders()) {
    colliders.push(
      translateCollider(c, CAMPUS_LOT_TRANSFORMS.coe.x, CAMPUS_LOT_TRANSFORMS.coe.z, 'campus-coe')
    );
  }

  // 3. OSAS Student Services (West Inner Wing, rotated -PI/2 facing West -X toward West Loop Road)
  for (const c of buildOsasColliders()) {
    colliders.push(
      rotateNegY90Collider(c, CAMPUS_LOT_TRANSFORMS.osas.x, CAMPUS_LOT_TRANSFORMS.osas.z, 'campus-osas')
    );
  }

  // 4. 3F House in East Woods (rotated 180 deg)
  for (const c of buildHouseColliders()) {
    colliders.push(
      rotate180Collider(
        c,
        CAMPUS_LOT_TRANSFORMS.house.x,
        CAMPUS_LOT_TRANSFORMS.house.z,
        'campus-house'
      )
    );
  }

  // 5. Main Gate Pier Colliders, Physical Main Gate Lock & South Perimeter Fence (Z = 324)
  for (const dir of [-1, 1] as const) {
    colliders.push({
      id: `campus-gate-pier-${dir < 0 ? 'w' : 'e'}`,
      floor: 0,
      minX: dir * 5.2 - 0.8,
      maxX: dir * 5.2 + 0.8,
      minZ: CAMPUS_ROAD_BOUNDS.gateZ - 0.9,
      maxZ: CAMPUS_ROAD_BOUNDS.gateZ + 0.9,
    });
    colliders.push({
      id: `campus-south-fence-${dir < 0 ? 'w' : 'e'}`,
      floor: 0,
      minX: dir < 0 ? -92.0 : 5.2,
      maxX: dir < 0 ? -5.2 : 92.0,
      minZ: CAMPUS_ROAD_BOUNDS.gateZ - 0.32,
      maxZ: CAMPUS_ROAD_BOUNDS.gateZ + 0.32,
    });
  }

  colliders.push({
    id: 'campus-main-gate-lock',
    floor: 0,
    minX: -4.85,
    maxX: 4.85,
    minZ: CAMPUS_ROAD_BOUNDS.gateZ - 0.25,
    maxZ: CAMPUS_ROAD_BOUNDS.gateZ + 0.25,
    isMainGateLock: true,
  });

  for (const door of CAMPUS_LOCKED_DOOR_SPECS) {
    colliders.push(door.collider);
  }

  // 6. All Additional Campus Buildings, Classrooms, Courts, NSTP & Gymnasium
  colliders.push(...buildExtraBuildingColliders());

  // 7. Parked & Overturned Haunted Tricycle Colliders
  for (const tri of TRICYCLE_PLACEMENTS) {
    const absCos = Math.abs(Math.cos(tri.yaw));
    const absSin = Math.abs(Math.sin(tri.yaw));
    const localHalfW = tri.pose === 'parked' ? 0.78 : 0.85;
    const localHalfD = 1.02;
    const hw = absCos * localHalfW + absSin * localHalfD;
    const hd = absSin * localHalfW + absCos * localHalfD;
    colliders.push({
      id: `campus-tricycle-${tri.id}`,
      floor: 0,
      minX: tri.x - hw,
      maxX: tri.x + hw,
      minZ: tri.z - hd,
      maxZ: tri.z + hd,
    });
  }

  // 8. River Banks, Bridge Guardrails, River Dam Unit, North Wall, Guard House, Courtyard Furniture, Plaza Stands
  colliders.push(
    // River North & South bank barriers outside Bridge (Bridge gap X: -6.4..+6.4 is open!)
    { id: 'river-bank-w-s', floor: 0, minX: -92.0, maxX: -6.4, minZ: 198.7, maxZ: 199.4 },
    { id: 'river-bank-w-n', floor: 0, minX: -92.0, maxX: -6.4, minZ: 188.6, maxZ: 189.3 },
    { id: 'river-bank-e-s', floor: 0, minX: 6.4, maxX: 92.0, minZ: 198.7, maxZ: 199.4 },
    { id: 'river-bank-e-n', floor: 0, minX: 6.4, maxX: 92.0, minZ: 188.6, maxZ: 189.3 },
    // Bridge side railings keeping player on the bridge
    { id: 'bridge-rail-w', floor: 0, minX: -6.55, maxX: -6.15, minZ: 188.5, maxZ: 199.5 },
    { id: 'bridge-rail-e', floor: 0, minX: 6.15, maxX: 6.55, minZ: 188.5, maxZ: 199.5 },
    // Page 2 Stone Wall North of River (-15, 186) & East River Dam Unit (+14.5, 194)
    { id: 'landmark-river-wall', floor: 0, minX: -18.4, maxX: -11.6, minZ: 185.55, maxZ: 186.45 },
    { id: 'landmark-river-dam', floor: 0, minX: 11.5, maxX: 17.5, minZ: 190.5, maxZ: 197.5 },
    // Page 1 Guard House / Tent East beside Main Gate
    { id: 'landmark-guardhouse', floor: 0, minX: 9.8, maxX: 13.2, minZ: 315.5, maxZ: 318.5 },
    // Page 1 Rice Field & Roadside Tree Enclosures (X: -18.5..-6.5)
    { id: 'ricefield-wall-e', floor: 0, minX: -6.8, maxX: -6.4, minZ: 248.0, maxZ: 274.0 },
    { id: 'ricefield-wall-w', floor: 0, minX: -18.7, maxX: -18.3, minZ: 248.0, maxZ: 274.0 },
    // Page 1 Fenced Enclosure #1 (South near Gate, X: -18.5..-6.5, Z: 294..310)
    { id: 'p1-enc1-n', floor: 0, minX: -18.6, maxX: -6.4, minZ: 293.85, maxZ: 294.15 },
    { id: 'p1-enc1-s', floor: 0, minX: -18.6, maxX: -6.4, minZ: 309.85, maxZ: 310.15 },
    { id: 'p1-enc1-e', floor: 0, minX: -6.65, maxX: -6.35, minZ: 294.0, maxZ: 310.0 },
    { id: 'p1-enc1-w', floor: 0, minX: -18.65, maxX: -18.35, minZ: 294.0, maxZ: 310.0 },
    // Page 1 Fenced Enclosure #2 (South of Rice Field, X: -18.5..-6.5, Z: 276..290)
    { id: 'p1-enc2-n', floor: 0, minX: -18.6, maxX: -6.4, minZ: 275.85, maxZ: 276.15 },
    { id: 'p1-enc2-s', floor: 0, minX: -18.6, maxX: -6.4, minZ: 289.85, maxZ: 290.15 },
    { id: 'p1-enc2-e', floor: 0, minX: -6.65, maxX: -6.35, minZ: 276.0, maxZ: 290.0 },
    { id: 'p1-enc2-w', floor: 0, minX: -18.65, maxX: -18.35, minZ: 276.0, maxZ: 290.0 },
    // Page 1-3 Roadside Fence segments with open doorway gaps along Entrance Avenue
    { id: 'fence-w-p2-south', floor: 0, minX: -12.8, maxX: -12.5, minZ: 175.0, maxZ: 182.0 },
    { id: 'fence-w-p2-mid', floor: 0, minX: -12.8, maxX: -12.5, minZ: 152.5, maxZ: 170.5 },
    { id: 'fence-w-p3-ccit', floor: 0, minX: -12.8, maxX: -12.5, minZ: 130.5, maxZ: 147.0 },
    { id: 'fence-w-p3-blue', floor: 0, minX: -12.8, maxX: -12.5, minZ: 97.5, maxZ: 105.0 },
    { id: 'fence-w-p3-func', floor: 0, minX: -12.8, maxX: -12.5, minZ: 70.0, maxZ: 77.0 },
    // Page 3 Courtyard Table & Benches
    { id: 'landmark-west-table', floor: 0, minX: -11.1, maxX: -9.3, minZ: 109.8, maxZ: 111.2 },
    { id: 'landmark-west-chair', floor: 0, minX: -11.3, maxX: -9.1, minZ: 80.1, maxZ: 80.9 },
    { id: 'landmark-east-chair', floor: 0, minX: 8.1, maxX: 10.3, minZ: 122.6, maxZ: 123.4 },
    // Page 4 Plaza 6 Pedestal Stands & West Circular Pond (-16, 11)
    ...[-10, -6, -2, 2, 6, 10].map((px, idx) => ({
      id: `plaza-stand-${idx}`,
      floor: 0 as FloorIndex,
      minX: px - 0.45,
      maxX: px + 0.45,
      minZ: 11.05,
      maxZ: 11.95,
    })),
    { id: 'plaza-pond', floor: 0, minX: -18.2, maxX: -13.8, minZ: 8.8, maxZ: 13.2 },
    // Grounded Outdoor Starter Pickup Furniture (Guard Desk, Crates, Bench, Roundabout Map Table)
    { id: 'outdoor-guard-desk', floor: 0, minX: -5.08, maxX: -4.22, minZ: 317.22, maxZ: 317.78 },
    { id: 'outdoor-tri-crate', floor: 0, minX: 4.21, maxX: 4.89, minZ: 314.53, maxZ: 315.07 },
    { id: 'outdoor-west-bench', floor: 0, minX: -8.8, maxX: -7.6, minZ: 245.23, maxZ: 245.77 },
    { id: 'outdoor-east-crate', floor: 0, minX: 10.79, maxX: 11.61, minZ: 134.69, maxZ: 135.31 },
    { id: 'outdoor-roundabout-table', floor: 0, minX: -0.48, maxX: 0.48, minZ: 29.18, maxZ: 29.82 },
    { id: 'outdoor-eastwoods-crate', floor: 0, minX: 29.16, maxX: 29.84, minZ: 86.23, maxZ: 86.77 }
  );

  return colliders;
}

function isInHouseLotBounds(wx: number, wz: number): boolean {
  const hx = CAMPUS_LOT_TRANSFORMS.house.x;
  const hz = CAMPUS_LOT_TRANSFORMS.house.z;
  return Math.abs(wx - hx) <= 6.2 && Math.abs(wz - hz) <= 8.2;
}

function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

export function isOnCampusRoadSurface(wx: number, wz: number): boolean {
  const r = CAMPUS_ROAD_BOUNDS;

  // 1. Long Straight Entrance Road across Pages 1-3 (X: -4..+4, Z: 46.5..336)
  if (
    wx >= r.entranceRoadMinX &&
    wx <= r.entranceRoadMaxX &&
    wz >= r.entranceRoadMinZ &&
    wz <= r.entranceRoadMaxZ
  ) {
    return true;
  }

  // 1B. Page 1 Curved DEBESMSCAT Park Branch Road
  for (let i = 0; i < PARK_ROAD_PTS.length - 1; i++) {
    if (
      distToSegment(wx, wz, PARK_ROAD_PTS[i][0], PARK_ROAD_PTS[i][1], PARK_ROAD_PTS[i + 1][0], PARK_ROAD_PTS[i + 1][1]) <=
      r.parkRoadHalfWidth
    ) {
      return true;
    }
  }

  // 1C. Page 1 Inner Access Road (Classroom / Annex / Student Center) + Student Center Spur + Classroom Row T-Driveway
  if (
    (wx >= r.page1InnerRoadMinX &&
      wx <= r.page1InnerRoadMaxX &&
      wz >= r.page1InnerRoadMinZ &&
      wz <= r.page1InnerRoadMaxZ) ||
    (wx >= r.studentCenterSpurMinX &&
      wx <= r.studentCenterSpurMaxX &&
      wz >= r.studentCenterSpurMinZ &&
      wz <= r.studentCenterSpurMaxZ) ||
    (wx >= r.classroomDriveMinX &&
      wx <= r.classroomDriveMaxX &&
      wz >= r.classroomDriveMinZ &&
      wz <= r.classroomDriveMaxZ)
  ) {
    return true;
  }

  // 1D. Page 3 East Woods Paved Branch Road (Old Library / Yellow Bldg -> 3F House woods)
  if (
    wx >= r.eastBranchRoadMinX &&
    wx <= r.eastBranchRoadMaxX &&
    wz >= r.eastBranchRoadMinZ &&
    wz <= r.eastBranchRoadMaxZ
  ) {
    return true;
  }

  // 2. Roundabout Traffic Circle at (0, 34)
  const roundDist = Math.hypot(wx - r.roundaboutCenterX, wz - r.roundaboutCenterZ);
  if (roundDist >= r.roundaboutInnerR && roundDist <= r.roundaboutOuterR) {
    return true;
  }

  // 3. Sweeping West & East Lower Loop Arms
  for (const pts of [LOOP_ARM_WEST_PTS, LOOP_ARM_EAST_PTS]) {
    for (let i = 0; i < pts.length - 1; i++) {
      if (distToSegment(wx, wz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) <= r.loopHalfWidth) {
        return true;
      }
    }
  }

  // 4. West & East Vertical Straight Loop Roads
  if (
    wz >= r.loopStraightMinZ &&
    wz <= r.loopStraightMaxZ &&
    ((wx >= r.westLoopMinX && wx <= r.westLoopMaxX) ||
      (wx >= r.eastLoopMinX && wx <= r.eastLoopMaxX))
  ) {
    return true;
  }

  // 5. Top Horizontal Loop Road & COE Entry Driveway
  if (
    (wx >= -r.topLoopStraightHalfX &&
      wx <= r.topLoopStraightHalfX &&
      wz >= r.topLoopMinZ &&
      wz <= r.topLoopMaxZ) ||
    (wx >= r.coeDriveMinX &&
      wx <= r.coeDriveMaxX &&
      wz >= r.coeDriveMinZ &&
      wz <= r.coeDriveMaxZ)
  ) {
    return true;
  }

  // 6. Top-Left & Top-Right Rounded Loop Corner Quarter-Arcs
  if (wz < r.loopStraightMinZ) {
    for (const dir of [-1, 1] as const) {
      const cx = dir * r.topLoopStraightHalfX;
      const cz = r.loopStraightMinZ;
      if ((dir < 0 && wx <= cx) || (dir > 0 && wx >= cx)) {
        const d = Math.hypot(wx - cx, wz - cz);
        if (d >= r.topCornerInnerR && d <= r.topCornerOuterR) {
          return true;
        }
      }
    }
  }

  // 7. Inner Cross Road directly behind Plaza
  if (
    wx >= r.crossRoadMinX &&
    wx <= r.crossRoadMaxX &&
    wz >= r.crossRoadMinZ &&
    wz <= r.crossRoadMaxZ
  ) {
    return true;
  }

  return false;
}

export function stepCampusWalkMovement(
  currX: number,
  currZ: number,
  currFloor: FloorIndex,
  nextX: number,
  nextZ: number,
  radius: number,
  colliders: BoxCollider[],
  lockState?: CampusLockState
): { x: number; z: number; floor: FloorIndex; floorY: number; onStairs: boolean } {
  const clampedX = Math.max(-92.0, Math.min(92.0, nextX));
  const clampedZ = Math.max(-140.0, Math.min(336.0, nextZ));

  const plazaOrigin = CAMPUS_LOT_TRANSFORMS.plaza;
  const currPlazaLocalX = currX - plazaOrigin.x;
  const currPlazaLocalZ = currZ - plazaOrigin.z;
  const nextPlazaLocalX = clampedX - plazaOrigin.x;
  const nextPlazaLocalZ = clampedZ - plazaOrigin.z;

  const inPlazaStairChannel =
    currPlazaLocalX >= PLAZA_CONSTANTS.stairMinX - 0.45 &&
    currPlazaLocalX <= PLAZA_CONSTANTS.stairMaxX + 0.45 &&
    currPlazaLocalZ >= PLAZA_CONSTANTS.stairMinZ &&
    currPlazaLocalZ <= PLAZA_CONSTANTS.stairMaxZ;

  let inTwoStoryExtraLot = false;
  for (const lot of EXTRA_CAMPUS_LOTS) {
    if (lot.floors !== 2 || lot.openAir) continue;
    const [clx, clz] = worldToLocalPoint(lot, currX, currZ);
    const [nlx, nlz] = worldToLocalPoint(lot, clampedX, clampedZ);
    const hw = lot.width * 0.5 + 0.35;
    const hd = lot.depth * 0.5 + 0.35;
    if (
      (Math.abs(clx) <= hw && Math.abs(clz) <= hd) ||
      (Math.abs(nlx) <= hw && Math.abs(nlz) <= hd)
    ) {
      inTwoStoryExtraLot = true;
      break;
    }
  }

  const houseCenter = CAMPUS_LOT_TRANSFORMS.house;
  const inHouseZone = isInHouseLotBounds(currX, currZ) || isInHouseLotBounds(clampedX, clampedZ);
  let activeFloor: FloorIndex = currFloor;
  let houseOnStairs = false;

  if (inHouseZone) {
    const localNextX = houseCenter.x - clampedX;
    const localNextZ = houseCenter.z - clampedZ;
    const preV = resolvePlayerVerticalState(localNextX, localNextZ, currFloor);
    activeFloor = preV.activeFloor;
    houseOnStairs = preV.onStairs;
  } else if (
    !inTwoStoryExtraLot &&
    (Math.abs(nextPlazaLocalX) > 18.2 || nextPlazaLocalZ > 3.2 || nextPlazaLocalZ < -8.2)
  ) {
    activeFloor = 0;
  }

  const activeColliders = colliders.filter((col) => {
    if (col.floor !== activeFloor) return false;
    if (col.isExitDoor) return false;
    if (col.isMainGateLock && (!lockState || lockState.gateUnlocked)) return false;
    if (col.lockedDoorId && (!lockState || lockState.unlockedDoors.has(col.lockedDoorId))) {
      return false;
    }
    if (inPlazaStairChannel && col.id.startsWith('campus-plaza-p') && col.id.includes('stair')) {
      return false;
    }
    if (houseOnStairs && col.id.includes('-block-')) return false;
    return true;
  });

  const resolved = resolveCircleCollision(
    clampedX,
    clampedZ,
    activeFloor,
    radius,
    activeColliders,
    true,
    houseOnStairs
  );

  let rx = resolved.x;
  let rz = resolved.z;

  if (inHouseZone && houseOnStairs) {
    const localRx = houseCenter.x - rx;
    const localRz = houseCenter.z - rz;
    const activeStair = HOUSE_STAIRS.find(
      (s) =>
        (currFloor === s.fromFloor || currFloor === s.toFloor) &&
        localRx >= s.minX - 0.35 &&
        localRx <= s.maxX + 0.35
    );
    if (activeStair) {
      const zMin = Math.min(activeStair.topZ, activeStair.bottomZ);
      const zMax = Math.max(activeStair.topZ, activeStair.bottomZ);
      if (localRz > zMin + 0.15 && localRz < zMax - 0.15) {
        const clampedLocalX = Math.max(
          activeStair.minX + 0.2,
          Math.min(activeStair.maxX - 0.2, localRx)
        );
        rx = houseCenter.x - clampedLocalX;
      }
    }
  }

  // 1. Inside 3F House in East Woods
  if (isInHouseLotBounds(rx, rz)) {
    const lx = houseCenter.x - rx;
    const lz = houseCenter.z - rz;
    if (lz <= 5.65 && Math.abs(lx) <= 6.1) {
      const postV = resolvePlayerVerticalState(lx, lz, activeFloor);
      return {
        x: rx,
        z: rz,
        floor: postV.activeFloor,
        floorY: postV.floorY + houseCenter.y,
        onStairs: postV.onStairs,
      };
    }
    let porchY = 0.0;
    if (lz <= 8.05 && Math.abs(lx) <= 2.3) porchY = 0.1;
    else if (lz <= 8.45 && Math.abs(lx) <= 1.2) porchY = 0.05;
    return { x: rx, z: rz, floor: 0, floorY: porchY, onStairs: false };
  }

  // 2. Inside 2F Campus Plaza
  const rxPlazaLocal = rx - plazaOrigin.x;
  const rzPlazaLocal = rz - plazaOrigin.z;
  if (Math.abs(rxPlazaLocal) <= 17.95 && rzPlazaLocal >= -7.95 && rzPlazaLocal <= 2.95) {
    const onStairsNow =
      rxPlazaLocal >= PLAZA_CONSTANTS.stairMinX - 0.1 &&
      rxPlazaLocal <= PLAZA_CONSTANTS.stairMaxX + 0.1 &&
      rzPlazaLocal >= PLAZA_CONSTANTS.stairMinZ + 0.1 &&
      rzPlazaLocal <= PLAZA_CONSTANTS.stairMaxZ - 0.1;

    if (onStairsNow) {
      const t = Math.max(
        0,
        Math.min(
          1,
          (PLAZA_CONSTANTS.stairMaxX - rxPlazaLocal) /
            (PLAZA_CONSTANTS.stairMaxX - PLAZA_CONSTANTS.stairMinX)
        )
      );
      return {
        x: rx,
        z: rz,
        floor: t >= 0.5 ? 1 : 0,
        floorY: PLAZA_CONSTANTS.slab1Y + t * (PLAZA_CONSTANTS.floor2Y - PLAZA_CONSTANTS.slab1Y),
        onStairs: true,
      };
    }
    const nextFloor: FloorIndex = activeFloor >= 1 ? 1 : 0;
    return {
      x: rx,
      z: rz,
      floor: nextFloor,
      floorY: nextFloor === 1 ? PLAZA_CONSTANTS.floor2Y : PLAZA_CONSTANTS.slab1Y,
      onStairs: false,
    };
  }

  // 3. College of Education (Top Apex East of Classroom Annex)
  const coeLocalX = rx - CAMPUS_LOT_TRANSFORMS.coe.x;
  const coeLocalZ = rz - CAMPUS_LOT_TRANSFORMS.coe.z;
  if (coeLocalX >= -12.55 && coeLocalX <= 12.6 && coeLocalZ >= -5.1 && coeLocalZ <= 3.55) {
    let floorY: number = COE_CONSTANTS.groundY;
    if (coeLocalZ <= 3.15) floorY = COE_CONSTANTS.porchY;
    else if (Math.abs(coeLocalX) <= 2.9) floorY = COE_CONSTANTS.stepY;
    return { x: rx, z: rz, floor: 0, floorY, onStairs: false };
  }

  // 4. OSAS Student Services (West Inner Wing rotated -PI/2 facing West Loop Road)
  const [osasLocalX, osasLocalZ] = worldToLocalPoint(CAMPUS_LOT_TRANSFORMS.osas, rx, rz);
  if (Math.abs(osasLocalX) <= 10.9 && osasLocalZ >= -4.5 && osasLocalZ <= 2.65) {
    return { x: rx, z: rz, floor: 0, floorY: OSAS_CONSTANTS.porchY, onStairs: false };
  }

  // 5. All Additional Campus Buildings, Classrooms, NSTP, Gymnasium & Open-Air Courts
  for (const lot of EXTRA_CAMPUS_LOTS) {
    const [lx, lz] = worldToLocalPoint(lot, rx, rz);
    if (Math.abs(lx) <= lot.width * 0.5 + 0.25 && Math.abs(lz) <= lot.depth * 0.5 + 0.25) {
      const stairSpec = getTwoStoryStairSpec(lot);
      if (stairSpec) {
        const onStairsNow =
          lx >= stairSpec.stairMinX - 0.1 &&
          lx <= stairSpec.stairMaxX + 0.1 &&
          lz >= stairSpec.stairMinZ - 0.05 &&
          lz <= stairSpec.stairMaxZ + 0.05;
        if (onStairsNow) {
          const t = Math.max(
            0,
            Math.min(
              1,
              (lx - stairSpec.stairMinX) / (stairSpec.stairMaxX - stairSpec.stairMinX)
            )
          );
          return {
            x: rx,
            z: rz,
            floor: t >= 0.5 ? 1 : 0,
            floorY: stairSpec.cyBase1 + t * (stairSpec.cyBase2 - stairSpec.cyBase1),
            onStairs: true,
          };
        }
        const nextFloor: FloorIndex = activeFloor >= 1 ? 1 : 0;
        return {
          x: rx,
          z: rz,
          floor: nextFloor,
          floorY: nextFloor === 1 ? stairSpec.cyBase2 : stairSpec.cyBase1,
          onStairs: false,
        };
      }
      return {
        x: rx,
        z: rz,
        floor: 0,
        floorY: lot.openAir ? 0.14 : 0.22,
        onStairs: false,
      };
    }
  }

  // 6. Bridge deck, Roads, Entrance Sidewalks & Grounds
  let groundY: number = CAMPUS_CONSTANTS.groundY;
  if (
    Math.abs(rx) <= CAMPUS_ROAD_BOUNDS.bridgeHalfWidth &&
    rz >= CAMPUS_ROAD_BOUNDS.bridgeMinZ &&
    rz <= CAMPUS_ROAD_BOUNDS.bridgeMaxZ
  ) {
    groundY = 0.04;
  } else if (isOnCampusRoadSurface(rx, rz)) {
    groundY = CAMPUS_CONSTANTS.roadY;
  } else if (
    rz >= 46.5 &&
    rz <= 336.0 &&
    ((rx >= CAMPUS_ROAD_BOUNDS.westSidewalkMinX && rx <= CAMPUS_ROAD_BOUNDS.westSidewalkMaxX) ||
      (rx >= CAMPUS_ROAD_BOUNDS.eastSidewalkMinX && rx <= CAMPUS_ROAD_BOUNDS.eastSidewalkMaxX))
  ) {
    groundY = CAMPUS_CONSTANTS.sidewalkY;
  }

  return { x: rx, z: rz, floor: 0, floorY: groundY, onStairs: false };
}

export function getCampusRoomLabelAt(
  x: number,
  z: number,
  floor: FloorIndex,
  onStairs: boolean
): string {
  const hx = CAMPUS_LOT_TRANSFORMS.house.x;
  const hz = CAMPUS_LOT_TRANSFORMS.house.z;
  if (Math.abs(x - hx) <= 6.2 && Math.abs(z - hz) <= 8.2) {
    const lx = hx - x;
    const lz = hz - z;
    if (lz > 5.65) return '3F House Porch & East Woods';
    return `3F House · ${getRoomLabelAt(lx, lz, floor, onStairs)}`;
  }

  if (Math.abs(z - CAMPUS_ROAD_BOUNDS.gateZ) <= 2.2 && Math.abs(x) <= 6.5) {
    return 'DEBESMSCAT Main Gate';
  }

  if (x >= 9.0 && x <= 14.0 && z >= 314.5 && z <= 320.0) {
    return 'Guard House & Tent';
  }

  if (
    Math.hypot(x - CAMPUS_ROAD_BOUNDS.parkCenterX, z - CAMPUS_ROAD_BOUNDS.parkCenterZ) <= 13.0
  ) {
    return 'DEBESMSCAT Park';
  }

  if (
    Math.abs(x) <= CAMPUS_ROAD_BOUNDS.bridgeHalfWidth &&
    z >= CAMPUS_ROAD_BOUNDS.bridgeMinZ &&
    z <= CAMPUS_ROAD_BOUNDS.bridgeMaxZ
  ) {
    return 'Campus River Bridge';
  }

  if (z >= CAMPUS_ROAD_BOUNDS.riverMinZ && z <= CAMPUS_ROAD_BOUNDS.riverMaxZ) {
    return x > 9 ? 'River Dam Unit' : 'DEBESMSCAT River';
  }

  if (isOnCampusRoadSurface(x, z)) {
    if (Math.hypot(x, z - CAMPUS_ROAD_BOUNDS.roundaboutCenterZ) <= CAMPUS_ROAD_BOUNDS.roundaboutOuterR + 0.5) {
      return 'Plaza Roundabout';
    }
    if (
      x >= CAMPUS_ROAD_BOUNDS.eastBranchRoadMinX &&
      x <= CAMPUS_ROAD_BOUNDS.eastBranchRoadMaxX &&
      z >= CAMPUS_ROAD_BOUNDS.eastBranchRoadMinZ &&
      z <= CAMPUS_ROAD_BOUNDS.eastBranchRoadMaxZ
    ) {
      return 'East Woods Branch Road';
    }
    if (
      x >= CAMPUS_ROAD_BOUNDS.classroomDriveMinX &&
      x <= CAMPUS_ROAD_BOUNDS.classroomDriveMaxX &&
      z >= CAMPUS_ROAD_BOUNDS.classroomDriveMinZ &&
      z <= CAMPUS_ROAD_BOUNDS.classroomDriveMaxZ
    ) {
      return 'Classroom West Driveway';
    }
    if (
      x <= -18.0 &&
      z >= 253.0 &&
      z <= 318.0 &&
      z <= 312.5
    ) {
      return 'West Annex Access Road';
    }
    if (z >= 294 && x < -6.5) {
      return 'DEBESMSCAT Park Road';
    }
    if (z >= 46.5) {
      return 'Main Entrance Avenue';
    }
    if (z >= CAMPUS_ROAD_BOUNDS.crossRoadMinZ && z <= CAMPUS_ROAD_BOUNDS.crossRoadMaxZ && Math.abs(x) <= 52.5) {
      return 'Plaza Inner Cross Road';
    }
    if (z <= CAMPUS_ROAD_BOUNDS.topLoopMaxZ) {
      return 'North Loop Road (Educ / Gym)';
    }
    return x < 0 ? 'West Campus Loop Road' : 'East Campus Loop Road';
  }

  if (x >= -18.5 && x <= -6.5 && z >= 248.0 && z <= 274.0) {
    return 'Campus Rice Field';
  }

  if (x >= -21.0 && x <= -8.0 && z >= 203.0 && z <= 216.0) {
    return 'West Campus Garden';
  }

  // College of Education (Top Center North Apex)
  if (
    z <= -118.0 &&
    x >= CAMPUS_LOT_TRANSFORMS.coe.x - 12.6 &&
    x <= CAMPUS_LOT_TRANSFORMS.coe.x + 13.0
  ) {
    const label = getCoeRoomLabelAt(
      x - CAMPUS_LOT_TRANSFORMS.coe.x,
      z - CAMPUS_LOT_TRANSFORMS.coe.z
    );
    return label === 'COE Campus Lawn' ? 'College of Education Grounds' : label;
  }

  // OSAS Student Services (West Inner Wing rotated -PI/2 facing West Loop Road)
  const [osasLx, osasLz] = worldToLocalPoint(CAMPUS_LOT_TRANSFORMS.osas, x, z);
  if (Math.abs(osasLx) <= 11.8 && osasLz >= -5.2 && osasLz <= 4.5) {
    const label = getOsasRoomLabelAt(osasLx, osasLz);
    return label === 'OSAS Lawn & Stepping Path' ? 'OSAS Grounds' : label;
  }

  // 2F Campus Plaza Zone
  if (Math.abs(x) <= 20.0 && z >= -14.0 && z <= 10.5) {
    return getPlazaRoomLabelAt(
      x - CAMPUS_LOT_TRANSFORMS.plaza.x,
      z - CAMPUS_LOT_TRANSFORMS.plaza.z,
      floor,
      onStairs
    );
  }

  const extraLabel = getExtraBuildingLabelAt(x, z, floor);
  if (extraLabel) {
    return onStairs ? `${extraLabel} (Stairs)` : extraLabel;
  }

  // Athletic Field between B-Court & Gymnasium
  if (Math.abs(x) <= 18.0 && z >= -86.0 && z <= -64.0) {
    return 'DEBESMSCAT Athletic Field';
  }

  return 'DEBESMSCAT Campus Grounds';
}
