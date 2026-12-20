import { BoxCollider, FloorFilterId, FloorIndex, resolveCircleCollision } from '../house/layout';

export type PlazaCameraId =
  | 'plaza-front'
  | 'plaza-monument'
  | 'plaza-2f-balcony'
  | 'plaza-west-atrium'
  | 'plaza-landbank-atm'
  | 'plaza-east-canopy'
  | 'plaza-interior-2f'
  | 'plaza-president'
  | 'plaza-rear'
  | 'plaza-aerial';

export interface PlazaCameraView {
  id: PlazaCameraId;
  floor: FloorFilterId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const PLAZA_CONSTANTS = {
  playerHeight: 1.62,
  playerRadius: 0.28,
  groundY: 0.0,
  slab1Y: 0.22,
  floor2Y: 3.65,
  stairMinX: -7.6,
  stairMaxX: -3.2,
  stairMinZ: -5.8,
  stairMaxZ: -3.8,
  // Spawn on front ceremonial terracotta walkway facing the monument & wide 2-story building
  spawnPosition: [0.4, 1.62, 16.5] as [number, number, number],
  spawnYaw: 0,
} as const;

export const PLAZA_FLAGPOLES: ReadonlyArray<{
  id: string;
  x: number;
  z: number;
  height: number;
  flagKind: number;
}> = [
  // 10-pole ceremonial row along central E-W cross-promenade (Z = 11.0, bisecting 4 quadrants)
  { id: 'mid-w5', x: -14.0, z: 11.0, height: 5.8, flagKind: 2 },
  { id: 'mid-w4', x: -11.4, z: 11.0, height: 5.8, flagKind: 3 },
  { id: 'mid-w3', x: -8.8, z: 11.0, height: 5.8, flagKind: 4 },
  { id: 'mid-w2', x: -6.2, z: 11.0, height: 5.8, flagKind: 5 },
  { id: 'mid-w1', x: -3.6, z: 11.0, height: 5.8, flagKind: 6 },
  { id: 'mid-e1', x: 3.6, z: 11.0, height: 5.8, flagKind: 2 },
  { id: 'mid-e2', x: 6.2, z: 11.0, height: 5.8, flagKind: 3 },
  { id: 'mid-e3', x: 8.8, z: 11.0, height: 5.8, flagKind: 4 },
  { id: 'mid-e4', x: 11.4, z: 11.0, height: 5.8, flagKind: 5 },
  { id: 'mid-e5', x: 14.0, z: 11.0, height: 5.8, flagKind: 6 },
  // 3 taller honor poles flanking the front curved shrine & main promenade
  { id: 'front-ph', x: -3.8, z: 18.0, height: 7.4, flagKind: 0 },
  { id: 'front-inst-w', x: 5.2, z: 18.2, height: 6.6, flagKind: 1 },
  { id: 'front-inst-e', x: 11.6, z: 18.2, height: 6.6, flagKind: 2 },
];

export const PLAZA_CAMERA_VIEWS: PlazaCameraView[] = [
  {
    id: 'plaza-front',
    floor: 'all',
    label: 'Front Plaza',
    position: [0.0, 3.1, 24.5],
    target: [0.0, 2.8, 1.0],
  },
  {
    id: 'plaza-monument',
    floor: 'all',
    label: 'Monument & Center',
    position: [5.4, 2.5, 16.2],
    target: [0.0, 2.6, 4.5],
  },
  {
    id: 'plaza-2f-balcony',
    floor: '1',
    label: '2F Balcony Gallery',
    position: [6.8, 5.1, 8.6],
    target: [-1.5, 4.4, 1.4],
  },
  {
    id: 'plaza-west-atrium',
    floor: 'all',
    label: 'West Green Wing',
    position: [-15.2, 2.6, 12.2],
    target: [-11.8, 2.8, 1.2],
  },
  {
    id: 'plaza-landbank-atm',
    floor: 'all',
    label: 'Landbank ATM',
    position: [-14.2, 2.0, 5.2],
    target: [-13.75, 1.35, 0.85],
  },
  {
    id: 'plaza-east-canopy',
    floor: 'all',
    label: 'East Entrance',
    position: [16.5, 2.5, 12.0],
    target: [13.2, 2.6, 1.6],
  },
  {
    id: 'plaza-interior-2f',
    floor: '1',
    label: '2F Spacious Hall',
    position: [-2.2, 5.15, -2.1],
    target: [7.2, 4.35, -5.3],
  },
  {
    id: 'plaza-president',
    floor: '1',
    label: "President's Office",
    position: [10.8, 5.15, -2.1],
    target: [14.2, 4.35, -5.4],
  },
  {
    id: 'plaza-rear',
    floor: 'all',
    label: 'Rear Windows',
    position: [-4.5, 3.8, -17.5],
    target: [1.0, 3.2, -7.8],
  },
  {
    id: 'plaza-aerial',
    floor: 'all',
    label: 'Aerial Campus',
    position: [22.0, 16.5, 28.0],
    target: [0.0, 1.8, 5.5],
  },
];

export function buildPlazaColliders(): BoxCollider[] {
  const c: BoxCollider[] = [];
  const add = (
    id: string,
    floor: FloorIndex,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number
  ) => {
    c.push({ id, floor, minX, maxX, minZ, maxZ });
  };

  // --- GROUND & 1F COLLIDERS (floor 0) ---
  // Outer back & side perimeter walls
  add('p1-back', 0, -17.9, 17.9, -7.95, -7.68);
  add('p1-west', 0, -17.95, -17.65, -7.8, 2.9);
  add('p1-east', 0, 17.65, 17.95, -7.8, 2.9);

  // 1F interior front storefront wall along Z = 0.25 with 3 wide open entrances:
  // West Green Portal [-12.2..-10.2], Center Atrium [-0.6..+1.6], East Canopy [+12.8..+15.0]
  add('p1-front-w1', 0, -17.7, -12.2, 0.12, 0.38);
  add('p1-front-w2', 0, -10.2, -0.6, 0.12, 0.38);
  add('p1-front-c', 0, 1.6, 12.8, 0.12, 0.38);
  add('p1-front-e', 0, 15.0, 17.7, 0.12, 0.38);

  // 6 Colonnade Sandstone Piers on front edge Z = 2.65
  for (const px of [-9.6, -5.6, -1.6, 2.4, 6.4, 10.4]) {
    add(`p1-pier-${px}`, 0, px - 0.36, px + 0.36, 2.28, 3.02);
  }

  // Central Monument Plinth & Sculpture Base (Z = 8.6, leaves wide walkways around it!)
  add('p0-monument', 0, -2.35, 2.35, 6.25, 10.95);

  // Left Side LANDBANK ATM Kiosk (beside West Green Portal at X = -13.85, Z = 0.82)
  add('p1-landbank-atm', 0, -14.35, -13.35, 0.35, 1.26);

  // Shrub planter borders right between piers (keep center & side paths clear!)
  add('p0-bed-w', 0, -9.2, -2.0, 2.45, 3.15);
  add('p0-bed-e', 0, 2.8, 10.0, 2.45, 3.15);

  // Ceremonial Flagpole Pedestals & Front Curved Memorial Stage
  for (const fp of PLAZA_FLAGPOLES) {
    add(`p0-flag-${fp.id}`, 0, fp.x - 0.24, fp.x + 0.24, fp.z - 0.24, fp.z + 0.24);
  }
  add('p0-memorial-stage', 0, 6.2, 10.6, 17.5, 19.3);

  // 1F Interior furniture & stairwell guardrails (open at east X=-3.2 for stair entry)
  add('p1-stair-n', 0, -7.8, -3.1, -6.05, -5.82);
  add('p1-stair-s', 0, -7.8, -3.1, -3.78, -3.55);
  add('p1-stair-back', 0, -7.9, -7.62, -5.9, -3.7);
  add('p1-desk-c', 0, -1.5, 2.5, -4.65, -3.75);
  add('p1-desk-w1', 0, -16.3, -13.1, -6.2, -5.3);
  add('p1-desk-w2', 0, -16.3, -13.1, -3.4, -2.5);
  add('p1-desk-m1', 0, 4.9, 7.1, -6.0, -5.1);
  add('p1-desk-m2', 0, 8.1, 10.3, -6.0, -5.1);
  add('p1-desk-e', 0, 11.8, 15.6, -4.85, -3.85);

  // --- SECOND FLOOR COLLIDERS (floor 1) ---
  add('p2-back', 1, -17.9, 17.9, -7.95, -7.68);
  add('p2-west', 1, -17.95, -17.65, -7.8, 2.8);
  add('p2-east', 1, 17.65, 17.95, -7.8, 2.8);

  // 2F Front Balcony Railing at Z = 2.65 (spans X: -17.7 .. +17.7)
  add('p2-balcony-rail', 1, -17.7, 17.7, 2.55, 2.85);

  // 2F Balcony-to-Interior Curtain Wall along Z = 0.25 with 3 wide balcony doorways:
  // West [-8.4..-6.6], Center [-0.6..+1.6], East [+7.2..+9.0]
  add('p2-wall-w1', 1, -17.7, -8.4, 0.12, 0.38);
  add('p2-wall-w2', 1, -6.6, -0.6, 0.12, 0.38);
  add('p2-wall-c', 1, 1.6, 7.2, 0.12, 0.38);
  add('p2-wall-e', 1, 9.0, 17.7, 0.12, 0.38);

  // 2F Stairwell cutout guardrails (open at west X=-7.6 so player exits stairs onto 2F hall)
  add('p2-stair-n', 1, -7.5, -2.9, -6.05, -5.82);
  add('p2-stair-s', 1, -7.5, -2.9, -3.78, -3.55);
  add('p2-stair-e', 1, -3.15, -2.9, -5.9, -3.7);

  // 2F Colonnade Piers on balcony edge
  for (const px of [-9.6, -5.6, -1.6, 2.4, 6.4, 10.4]) {
    add(`p2-pier-${px}`, 1, px - 0.36, px + 0.36, 2.28, 2.85);
  }

  // 2F Office of the President glass/wood partition at X = 9.8 with doorway Z: -2.6 .. -0.3
  add('p2-pres-part-n', 1, 9.7, 9.95, -7.75, -2.6);
  add('p2-pres-part-s', 1, 9.7, 9.95, -0.3, 0.2);

  // 2F Conference Room, Workers' Desks & President's Desk/Chairs
  add('p2-conf-table', 1, -15.6, -10.6, -4.9, -3.0);
  add('p2-worker-1', 1, -1.4, 0.8, -6.1, -5.1);
  add('p2-worker-2', 1, 2.1, 4.3, -6.1, -5.1);
  add('p2-worker-3', 1, 5.6, 7.8, -6.1, -5.1);
  add('p2-pres-desk', 1, 12.2, 15.6, -5.6, -4.45);
  add('p2-pres-cred', 1, 16.8, 17.65, -6.4, -3.4);

  return c;
}

export function stepPlazaWalkMovement(
  currX: number,
  currZ: number,
  currFloor: FloorIndex,
  nextX: number,
  nextZ: number,
  radius: number,
  colliders: BoxCollider[]
): { x: number; z: number; floor: FloorIndex; floorY: number; onStairs: boolean } {
  const clampedX = Math.max(-27, Math.min(27, nextX));
  const clampedZ = Math.max(-7.6, Math.min(26, nextZ));

  // Detect staircase footprint (1F east X=-3.2 ascending west to 2F X=-7.6)
  const inStairFootprint =
    currX >= PLAZA_CONSTANTS.stairMinX - 0.45 &&
    currX <= PLAZA_CONSTANTS.stairMaxX + 0.45 &&
    currZ >= PLAZA_CONSTANTS.stairMinZ &&
    currZ <= PLAZA_CONSTANTS.stairMaxZ;

  // Compute active colliders for current floor (skip stair rails inside stair channel)
  const activeColliders = colliders.filter((col) => {
    if (col.floor !== currFloor) return false;
    if (inStairFootprint && col.id.includes('stair')) return false;
    return true;
  });

  const resolved = resolveCircleCollision(
    clampedX,
    clampedZ,
    currFloor,
    radius,
    activeColliders,
    true,
    false
  );

  const rx = resolved.x;
  const rz = resolved.z;

  const onStairsNow =
    rx >= PLAZA_CONSTANTS.stairMinX - 0.1 &&
    rx <= PLAZA_CONSTANTS.stairMaxX + 0.1 &&
    rz >= PLAZA_CONSTANTS.stairMinZ + 0.1 &&
    rz <= PLAZA_CONSTANTS.stairMaxZ - 0.1;

  let floor: FloorIndex = currFloor;
  let floorY: number = currFloor === 1 ? PLAZA_CONSTANTS.floor2Y : PLAZA_CONSTANTS.slab1Y;

  if (onStairsNow) {
    const t = Math.max(
      0,
      Math.min(
        1,
        (PLAZA_CONSTANTS.stairMaxX - rx) /
          (PLAZA_CONSTANTS.stairMaxX - PLAZA_CONSTANTS.stairMinX)
      )
    );
    floorY = PLAZA_CONSTANTS.slab1Y + t * (PLAZA_CONSTANTS.floor2Y - PLAZA_CONSTANTS.slab1Y);
    floor = t >= 0.5 ? 1 : 0;
  } else if (floor === 0) {
    const onBuildingSlab = rz <= 2.95 && Math.abs(rx) <= 17.9;
    floorY = onBuildingSlab ? PLAZA_CONSTANTS.slab1Y : PLAZA_CONSTANTS.groundY;
  } else {
    floorY = PLAZA_CONSTANTS.floor2Y;
  }

  return {
    x: rx,
    z: rz,
    floor,
    floorY,
    onStairs: onStairsNow,
  };
}

export function getPlazaRoomLabelAt(
  x: number,
  z: number,
  floor: FloorIndex,
  onStairs: boolean
): string {
  if (onStairs) return 'Grand Atrium Staircase (1F <-> 2F)';
  if (floor === 1) {
    if (z > 0.3) return '2F Spacious Balcony Gallery';
    if (x < -9.5) return '2F West Conference Room';
    if (x >= 9.95) return '2F Office of the President';
    return '2F Staff Workstations & Hall';
  }
  if (z > 2.9) {
    if (Math.hypot(x, z - 8.6) < 4.5) return 'Monument Ceremonial Plaza';
    return 'Spacious Campus Front Lawn';
  }
  if (z > 0.3) return '1F Covered Colonnade Walkway';
  if (x < -9.5) return '1F West Green Atrium';
  if (x > 10.2) return '1F East Reception & Staff Office';
  return '1F Grand Service Hall';
}
