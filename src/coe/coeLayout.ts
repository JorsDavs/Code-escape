import { BoxCollider, RoomCameraView, resolveCircleCollision } from '../house/layout';

export type CoeCameraId =
  | 'coe-front'
  | 'coe-portico'
  | 'coe-west'
  | 'coe-east'
  | 'coe-interior'
  | 'coe-aerial';

export const COE_CONSTANTS = {
  playerHeight: 1.62,
  playerRadius: 0.28,
  porchY: 0.34,
  stepY: 0.17,
  groundY: 0.0,
  // Spawn on the front lawn facing straight toward the COLLEGE OF EDUCATION canopy & open double door
  spawnPosition: [-0.2, 1.62, 6.8] as [number, number, number],
  spawnYaw: 0,
} as const;

export const COE_CAMERA_VIEWS: (Omit<RoomCameraView, 'id'> & { id: CoeCameraId })[] = [
  {
    id: 'coe-front',
    floor: 'all',
    label: 'Front Hero',
    position: [-1.8, 2.35, 16.5],
    target: [0.0, 2.1, 0.8],
  },
  {
    id: 'coe-portico',
    floor: 'all',
    label: 'Portico & Sign',
    position: [1.9, 2.25, 8.6],
    target: [-0.1, 2.15, 2.1],
  },
  {
    id: 'coe-west',
    floor: 'all',
    label: 'West Wing',
    position: [-8.6, 2.1, 9.2],
    target: [-7.2, 1.8, 1.2],
  },
  {
    id: 'coe-east',
    floor: 'all',
    label: 'East Topiary',
    position: [7.8, 2.1, 9.2],
    target: [6.4, 1.7, 1.2],
  },
  {
    id: 'coe-interior',
    floor: '0',
    label: 'Inside Hall & Room',
    position: [-4.8, 2.0, -0.8],
    target: [-8.8, 1.3, -4.4],
  },
  {
    id: 'coe-aerial',
    floor: 'all',
    label: 'Aerial Campus',
    position: [13.5, 10.2, 15.0],
    target: [0.0, 1.6, -0.4],
  },
];

export function buildCoeColliders(): BoxCollider[] {
  const c: BoxCollider[] = [];
  const add = (id: string, minX: number, maxX: number, minZ: number, maxZ: number) => {
    c.push({ id, floor: 0, minX, maxX, minZ, maxZ });
  };

  // Perimeter back & side walls
  add('coe-back-wall', -13.0, 13.0, -5.05, -4.78);
  add('coe-west-wall', -13.05, -12.78, -4.9, 1.15);
  add('coe-east-wall', 12.78, 13.05, -4.9, 1.15);

  // West Wing front wall (X: -12.9 .. -3.4) & East Wing front wall (X: +3.2 .. +12.9)
  add('coe-front-west', -12.9, -3.35, 0.95, 1.22);
  add('coe-front-east', 3.25, 12.9, 0.95, 1.22);

  // Center Pavilion front wall leaving central entrance doorway open at X in [-0.95, +0.55]
  add('coe-front-center-l', -3.35, -0.95, 0.95, 1.22);
  add('coe-front-center-r', 0.55, 3.25, 0.95, 1.22);

  // Interior room partitions with wide open classroom doorways at Z in [-2.6, -1.1] (5 rooms total!)
  add('coe-part-w2-n', -8.62, -8.38, -4.85, -2.6);
  add('coe-part-w2-s', -8.62, -8.38, -1.1, 1.05);
  add('coe-part-w-n', -4.25, -4.02, -4.85, -2.6);
  add('coe-part-w-s', -4.25, -4.02, -1.1, 1.05);
  add('coe-part-e-n', 3.45, 3.68, -4.85, -2.6);
  add('coe-part-e-s', 3.45, 3.68, -1.1, 1.05);
  add('coe-part-e2-n', 8.08, 8.32, -4.85, -2.6);
  add('coe-part-e2-s', 8.08, 8.32, -1.1, 1.05);

  // Portico columns (cream + brick paired piers at Z = 2.85)
  for (const px of [-2.4, -1.15, 1.15, 2.4]) {
    add(`coe-col-${px}`, px - 0.28, px + 0.28, 2.55, 3.15);
  }

  // Front raised stone planter beds with topiary shrubs (leaving center entry walkway X in [-1.6, 1.6] wide open)
  add('coe-planter-west', -12.6, -3.1, 1.25, 2.35);
  add('coe-planter-east', 2.8, 12.6, 1.25, 2.35);

  // Interior furniture colliders across all 5 rooms
  add('coe-lobby-desk', -2.6, -1.35, -3.5, -2.65);
  add('coe-lobby-cab', 1.45, 2.7, -4.7, -4.1);
  add('coe-west-podium-1', -11.4, -9.9, -4.1, -3.4);
  add('coe-west-podium-2', -7.1, -5.5, -4.1, -3.4);
  add('coe-east-office-desk', 5.05, 6.75, -4.1, -3.4);
  add('coe-east-podium-2', 9.75, 11.35, -4.1, -3.4);

  return c;
}

export function stepCoeWalkMovement(
  currX: number,
  currZ: number,
  nextX: number,
  nextZ: number,
  radius: number,
  colliders: BoxCollider[]
): { x: number; z: number; floorY: number } {
  const clampedX = Math.max(-20, Math.min(20, nextX));
  const clampedZ = Math.max(-7, Math.min(18, nextZ));
  const resolved = resolveCircleCollision(clampedX, clampedZ, 0, radius, colliders, true, false);

  let floorY: number = COE_CONSTANTS.groundY;
  if (resolved.z <= 3.15 && Math.abs(resolved.x) <= 13.0) {
    floorY = COE_CONSTANTS.porchY;
  } else if (resolved.z <= 3.55 && Math.abs(resolved.x) <= 2.9) {
    floorY = COE_CONSTANTS.stepY;
  }

  return {
    x: resolved.x,
    z: resolved.z,
    floorY,
  };
}

export function getCoeRoomLabelAt(x: number, z: number): string {
  if (z > 3.25) return 'COE Campus Lawn';
  if (z > 1.1 && Math.abs(x) <= 3.6) return 'College of Education Portico';
  if (x < -8.5) return 'EdTech & Microteaching Lab';
  if (x < -4.15) return 'West Lecture Room 1';
  if (x > 8.2) return 'East Lecture Room 2';
  if (x > 3.55) return 'COE Faculty Office';
  return 'COE Dean Lobby & Hallway';
}
