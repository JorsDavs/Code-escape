import { BoxCollider, RoomCameraView, resolveCircleCollision } from '../house/layout';

export type OsasCameraId =
  | 'osas-front'
  | 'osas-arch-left'
  | 'osas-arch-right'
  | 'osas-lobby'
  | 'osas-wings'
  | 'osas-aerial';

export const OSAS_CONSTANTS = {
  playerHeight: 1.62,
  playerRadius: 0.28,
  porchY: 0.14,
  groundY: 0.0,
  // Spawn right on the front stepping-stone lawn facing the STUDENT SERVICES entrance
  spawnPosition: [-2.5, 1.62, 6.2] as [number, number, number],
  spawnYaw: 0, // Looking -Z straight toward Left Glass Entrance Door
} as const;

export const OSAS_CAMERA_VIEWS: (Omit<RoomCameraView, 'id'> & { id: OsasCameraId })[] = [
  {
    id: 'osas-front',
    floor: 'all',
    label: 'Front Hero',
    position: [0.0, 2.35, 14.8],
    target: [0.0, 2.0, 1.2],
  },
  {
    id: 'osas-arch-left',
    floor: 'all',
    label: 'Left Arch & Sign',
    position: [-6.8, 2.15, 8.8],
    target: [-1.2, 2.0, 1.6],
  },
  {
    id: 'osas-arch-right',
    floor: 'all',
    label: 'Right Arch & AC',
    position: [6.8, 2.15, 8.8],
    target: [1.2, 2.0, 1.6],
  },
  {
    id: 'osas-lobby',
    floor: '0',
    label: 'Inside Lobby',
    position: [-2.2, 1.72, 0.25],
    target: [0.4, 1.35, -2.6],
  },
  {
    id: 'osas-wings',
    floor: '0',
    label: 'Side Offices',
    position: [0.0, 1.75, -0.6],
    target: [-6.8, 1.25, -1.8],
  },
  {
    id: 'osas-aerial',
    floor: 'all',
    label: 'Aerial Campus',
    position: [11.8, 9.6, 13.8],
    target: [0.0, 1.8, -0.4],
  },
];

export function buildOsasColliders(): BoxCollider[] {
  const c: BoxCollider[] = [];
  const add = (id: string, minX: number, maxX: number, minZ: number, maxZ: number) => {
    c.push({ id, floor: 0, minX, maxX, minZ, maxZ });
  };

  // Back perimeter wall (Z = -4.3)
  add('osas-back-wall', -10.9, 10.9, -4.42, -4.18);
  // Outer West & East wing walls
  add('osas-west-wall', -10.95, -10.7, -4.3, 1.0);
  add('osas-east-wall', 10.7, 10.95, -4.3, 1.0);

  // Wing front walls (Z = 0.9)
  add('osas-wing-front-w', -10.85, -4.9, 0.8, 1.02);
  add('osas-wing-front-e', 4.9, 10.85, 0.8, 1.02);

  // Central Pavilion front storefront segments (Z = 0.9) leaving TWO open double-doorways:
  // Left doorway: X in [-3.4, -1.65]  |  Right doorway: X in [1.65, 3.4]
  add('osas-front-far-l', -4.95, -3.4, 0.8, 1.04);
  add('osas-front-center', -1.65, 1.65, 0.8, 1.04);
  add('osas-front-far-r', 3.4, 4.95, 0.8, 1.04);

  // Interior partition walls splitting OSAS into 5 walkable offices (open doorways at Z in [-1.9, -0.5])
  add('osas-part-w2-n', -7.95, -7.75, -4.25, -1.9);
  add('osas-part-w2-s', -7.95, -7.75, -0.5, 0.92);
  add('osas-part-w-n', -5.0, -4.8, -4.25, -1.9);
  add('osas-part-w-s', -5.0, -4.8, -0.5, 0.92);
  add('osas-part-e-n', 4.8, 5.0, -4.25, -1.9);
  add('osas-part-e-s', 4.8, 5.0, -0.5, 0.92);
  add('osas-part-e2-n', 7.75, 7.95, -4.25, -1.9);
  add('osas-part-e2-s', 7.75, 7.95, -0.5, 0.92);

  // Canopy columns (X = -4.65, -1.35, 1.35, 4.65 at Z = 2.45)
  for (const px of [-4.65, -1.35, 1.35, 4.65]) {
    add(`osas-col-${px}`, px - 0.14, px + 0.14, 2.31, 2.59);
  }

  // Porch pedestal urns flanking center windows
  add('osas-urn-l', -1.55, -1.25, 2.05, 2.35);
  add('osas-urn-r', 1.25, 1.55, 2.05, 2.35);

  // Sweeping arch base piers + garden beds keeping front walkway X in [-4.5, 4.5] wide open
  add('osas-arch-bed-l', -9.4, -4.85, 1.05, 2.75);
  add('osas-arch-bed-r', 4.85, 9.4, 1.05, 2.75);

  // Interior Student Services service desk & 4 side office desks (keeping Z in [-1.9..-0.5] aisle open!)
  add('osas-reception-desk', -2.5, 2.5, -2.15, -1.45);
  add('osas-bench-w', -4.6, -4.05, -3.5, -2.1);
  add('osas-bench-e', 4.05, 4.6, -3.5, -2.1);
  add('osas-wing-desk-w1', -10.05, -8.55, -3.35, -2.45);
  add('osas-wing-desk-w2', -7.15, -5.65, -3.35, -2.45);
  add('osas-wing-desk-e1', 5.65, 7.15, -3.35, -2.45);
  add('osas-wing-desk-e2', 8.55, 10.05, -3.35, -2.45);

  return c;
}

export function stepOsasWalkMovement(
  currX: number,
  currZ: number,
  nextX: number,
  nextZ: number,
  radius: number,
  colliders: BoxCollider[]
): { x: number; z: number; floorY: number } {
  const clampedX = Math.max(-18, Math.min(18, nextX));
  const clampedZ = Math.max(-6, Math.min(16, nextZ));
  const resolved = resolveCircleCollision(clampedX, clampedZ, 0, radius, colliders, true, false);
  // Smooth step onto porch / interior slab when Z <= 2.65 and |X| <= 10.9
  const onBuildingSlab = resolved.z <= 2.65 && Math.abs(resolved.x) <= 10.9;
  return {
    x: resolved.x,
    z: resolved.z,
    floorY: onBuildingSlab ? OSAS_CONSTANTS.porchY : OSAS_CONSTANTS.groundY,
  };
}

export function getOsasRoomLabelAt(x: number, z: number): string {
  if (z > 2.65) return 'OSAS Lawn & Stepping Path';
  if (z > 0.95 && Math.abs(x) <= 4.9) return 'Student Services Porch';
  if (x < -7.85) return 'Scholarship & Grants';
  if (x < -4.9) return 'Guidance & Counseling';
  if (x > 7.85) return 'Student Welfare & Discipline';
  if (x > 4.9) return 'Student Orgs & Council';
  return 'OSAS Student Services Lobby';
}
