import { createSeededRng } from '../character/dna';

export type FloorIndex = 0 | 1 | 2; // 0 = 1F Ground, 1 = 2F Middle, 2 = 3F Top
export type FloorFilterId = 'all' | '2' | '1' | '0';

export type RoomId =
  | 'overview'
  | 'exterior'
  | '3f-bedroom'
  | '3f-study'
  | '3f-storage'
  | '3f-stairs'
  | '2f-master'
  | '2f-library'
  | '2f-bath'
  | '2f-archive'
  | '1f-foyer'
  | '1f-kitchen'
  | '1f-parlor'
  | '1f-quarters';

export interface BoxCollider {
  id: string;
  floor: FloorIndex;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  isExitDoor?: boolean;
  isMainGateLock?: boolean;
  lockedDoorId?: string;
}

export interface RoomCameraView {
  id: RoomId;
  floor: FloorFilterId;
  floorNum?: FloorIndex;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  bounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface WallSegmentSpec {
  id: string;
  floor: FloorIndex;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  solidCollision: boolean;
}

export interface DoorFrameSpec {
  id: string;
  floor: FloorIndex;
  x: number;
  z: number;
  rotY: number;
  openAngle: number;
  width: number;
  height: number;
  isExitDoor?: boolean;
}

export interface StairSpec {
  id: string;
  fromFloor: FloorIndex;
  toFloor: FloorIndex;
  minX: number;
  maxX: number;
  topZ: number; // Z where y = fromFloor * FH
  bottomZ: number; // Z where y = toFloor * FH
  steps: number;
}

export type InteractableKind = 'wardrobe' | 'locker' | 'bed-hide' | 'cabinet' | 'crt' | 'keypad';

export interface InteractableSpec {
  id: string;
  kind: InteractableKind;
  floor: FloorIndex;
  label: string;
  roomLabel: string;
  position: [number, number, number];
  canHide: boolean;
  hidePosition?: [number, number, number];
  hideLookTarget?: [number, number, number];
  exitHidePosition?: [number, number, number];
  interiorBounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
  hideMode?: 'wardrobe' | 'underbed';
  clueIndex?: number; // 0..3 -> maps to 4-digit escape code
}

export interface EscapeClue {
  index: number;
  interactableId: string;
  floorLabel: string;
  roomLabel: string;
  digit: string;
  noteText: string;
}

export interface EscapePuzzle {
  code: string;
  clues: EscapeClue[];
}

export const HOUSE_CONSTANTS = {
  minX: -6.0,
  maxX: 6.0,
  minZ: -5.6,
  maxZ: 5.6,
  floorHeight: 3.0,
  wallThickness: 0.16,
  doorWidth: 1.2,
  doorHeight: 2.22,
  playerHeight: 1.62,
  playerRadius: 0.28,
  // Spawn on 3rd Floor Upper Bedroom facing East (+X) through open doorway
  spawnFloor: 2 as FloorIndex,
  spawnPosition: [-3.5, 6.0 + 1.62, -0.78] as [number, number, number],
  spawnYaw: -Math.PI * 0.5,
} as const;

export const HOUSE_STAIRS: StairSpec[] = [
  {
    id: 'stairs-3f-to-2f',
    fromFloor: 2,
    toFloor: 1,
    minX: -1.25,
    maxX: -0.06,
    topZ: -1.5, // Y = 6.0m
    bottomZ: -4.3, // Y = 3.0m
    steps: 12,
  },
  {
    id: 'stairs-2f-to-1f',
    fromFloor: 1,
    toFloor: 0,
    minX: 0.06,
    maxX: 1.25,
    topZ: 1.2, // Y = 3.0m
    bottomZ: 4.0, // Y = 0.0m
    steps: 12,
  },
];

export const FLOOR_CUTOUTS: Record<
  FloorIndex,
  { minX: number; maxX: number; minZ: number; maxZ: number } | null
> = {
  0: null, // 1F ground floor is solid everywhere
  1: { minX: 0.0, maxX: 1.32, minZ: 1.15, maxZ: 4.15 }, // Opening for 2F->1F stairs
  2: { minX: -1.32, maxX: 0.0, minZ: -5.6, maxZ: -1.45 }, // Opening for 3F->2F stairs
};

export const ROOM_VIEWS: RoomCameraView[] = [
  {
    id: 'overview',
    floor: 'all',
    label: 'Full 3-Story',
    position: [12.4, 13.0, 15.2],
    target: [0.0, 3.8, 1.2],
  },
  {
    id: 'exterior',
    floor: 'all',
    label: 'Exterior Woods',
    position: [-2.8, 4.6, 18.8],
    target: [0.2, 3.8, 2.2],
  },
  {
    id: '3f-bedroom',
    floor: '2',
    floorNum: 2,
    label: '3F Bedroom',
    position: [-2.35, 6.0 + 1.62, -1.75],
    target: [-5.35, 6.0 + 1.04, -2.05],
    bounds: { minX: -6.0, maxX: -1.35, minZ: -5.6, maxZ: 0.0 },
  },
  {
    id: '3f-study',
    floor: '2',
    floorNum: 2,
    label: '3F Attic Study',
    position: [1.8, 6.0 + 1.56, -0.8],
    target: [4.6, 6.0 + 1.0, -3.6],
    bounds: { minX: 1.35, maxX: 6.0, minZ: -5.6, maxZ: 0.0 },
  },
  {
    id: '3f-storage',
    floor: '2',
    floorNum: 2,
    label: '3F Storage',
    position: [1.8, 6.0 + 1.56, 1.4],
    target: [4.5, 6.0 + 1.0, 3.8],
    bounds: { minX: 1.35, maxX: 6.0, minZ: 0.0, maxZ: 5.6 },
  },
  {
    id: '3f-stairs',
    floor: '2',
    floorNum: 2,
    label: '3F Stairs Down',
    position: [0.18, 6.0 + 1.65, -0.65],
    target: [-0.65, 4.4, -3.5],
    bounds: { minX: -1.35, maxX: 1.35, minZ: -5.6, maxZ: 5.6 },
  },
  {
    id: '2f-master',
    floor: '1',
    floorNum: 1,
    label: '2F Master Bed',
    position: [-1.8, 3.0 + 1.56, -3.5],
    target: [-4.8, 3.0 + 0.95, -2.1],
    bounds: { minX: -6.0, maxX: -1.35, minZ: -5.6, maxZ: 0.0 },
  },
  {
    id: '2f-library',
    floor: '1',
    floorNum: 1,
    label: '2F Library',
    position: [1.8, 3.0 + 1.56, -4.2],
    target: [4.6, 3.0 + 1.1, -2.1],
    bounds: { minX: 1.35, maxX: 6.0, minZ: -5.6, maxZ: 0.0 },
  },
  {
    id: '2f-bath',
    floor: '1',
    floorNum: 1,
    label: '2F Bath & Locker',
    position: [-1.8, 3.0 + 1.56, 1.6],
    target: [-4.7, 3.0 + 0.95, 3.5],
    bounds: { minX: -6.0, maxX: -1.35, minZ: 0.0, maxZ: 5.6 },
  },
  {
    id: '2f-archive',
    floor: '1',
    floorNum: 1,
    label: '2F Archive',
    position: [1.8, 3.0 + 1.56, 4.4],
    target: [4.6, 3.0 + 0.95, 2.3],
    bounds: { minX: 1.35, maxX: 6.0, minZ: 0.0, maxZ: 5.6 },
  },
  {
    id: '1f-foyer',
    floor: '0',
    floorNum: 0,
    label: '1F Foyer & Exit',
    position: [-0.2, 1.56, 1.5],
    target: [0.0, 1.35, 5.5],
    bounds: { minX: -1.35, maxX: 1.35, minZ: 1.0, maxZ: 5.6 },
  },
  {
    id: '1f-kitchen',
    floor: '0',
    floorNum: 0,
    label: '1F Kitchen',
    position: [-1.8, 1.56, 4.4],
    target: [-4.4, 0.95, 2.5],
    bounds: { minX: -6.0, maxX: -1.35, minZ: 0.0, maxZ: 5.6 },
  },
  {
    id: '1f-parlor',
    floor: '0',
    floorNum: 0,
    label: '1F Parlor',
    position: [1.8, 1.56, 4.4],
    target: [4.5, 1.0, 2.3],
    bounds: { minX: 1.35, maxX: 6.0, minZ: 0.0, maxZ: 5.6 },
  },
  {
    id: '1f-quarters',
    floor: '0',
    floorNum: 0,
    label: '1F Quarters',
    position: [-1.8, 1.56, -4.3],
    target: [-4.6, 0.9, -2.4],
    bounds: { minX: -6.0, maxX: -1.35, minZ: -5.6, maxZ: 0.0 },
  },
];

function spanWallAlongZ(
  prefix: string,
  floor: FloorIndex,
  x: number,
  zStart: number,
  zEnd: number,
  openings: [number, number][]
): WallSegmentSpec[] {
  const { floorHeight: H, wallThickness: T, doorHeight: DH } = HOUSE_CONSTANTS;
  const baseY = floor * H;
  const sorted = [...openings].sort((a, b) => a[0] - b[0]);
  const segments: WallSegmentSpec[] = [];
  let cursor = zStart;

  for (let i = 0; i < sorted.length; i++) {
    const [oStart, oEnd] = sorted[i];
    if (oStart > cursor + 0.01) {
      const len = oStart - cursor;
      segments.push({
        id: `${prefix}-f${floor}-seg-${i}`,
        floor,
        x,
        y: baseY + H * 0.5,
        z: cursor + len * 0.5,
        w: T,
        h: H,
        d: len,
        solidCollision: true,
      });
    }
    const oLen = oEnd - oStart;
    segments.push({
      id: `${prefix}-f${floor}-lintel-${i}`,
      floor,
      x,
      y: baseY + DH + (H - DH) * 0.5,
      z: oStart + oLen * 0.5,
      w: T,
      h: H - DH,
      d: oLen,
      solidCollision: false,
    });
    cursor = oEnd;
  }

  if (zEnd > cursor + 0.01) {
    const len = zEnd - cursor;
    segments.push({
      id: `${prefix}-f${floor}-tail`,
      floor,
      x,
      y: baseY + H * 0.5,
      z: cursor + len * 0.5,
      w: T,
      h: H,
      d: len,
      solidCollision: true,
    });
  }

  return segments;
}

function spanWallAlongX(
  prefix: string,
  floor: FloorIndex,
  z: number,
  xStart: number,
  xEnd: number,
  openings: [number, number][]
): WallSegmentSpec[] {
  const { floorHeight: H, wallThickness: T, doorHeight: DH } = HOUSE_CONSTANTS;
  const baseY = floor * H;
  const sorted = [...openings].sort((a, b) => a[0] - b[0]);
  const segments: WallSegmentSpec[] = [];
  let cursor = xStart;

  for (let i = 0; i < sorted.length; i++) {
    const [oStart, oEnd] = sorted[i];
    if (oStart > cursor + 0.01) {
      const len = oStart - cursor;
      segments.push({
        id: `${prefix}-f${floor}-seg-${i}`,
        floor,
        x: cursor + len * 0.5,
        y: baseY + H * 0.5,
        z,
        w: len,
        h: H,
        d: T,
        solidCollision: true,
      });
    }
    const oLen = oEnd - oStart;
    segments.push({
      id: `${prefix}-f${floor}-lintel-${i}`,
      floor,
      x: oStart + oLen * 0.5,
      y: baseY + DH + (H - DH) * 0.5,
      z,
      w: oLen,
      h: H - DH,
      d: T,
      solidCollision: false,
    });
    cursor = oEnd;
  }

  if (xEnd > cursor + 0.01) {
    const len = xEnd - cursor;
    segments.push({
      id: `${prefix}-f${floor}-tail`,
      floor,
      x: cursor + len * 0.5,
      y: baseY + H * 0.5,
      z,
      w: len,
      h: H,
      d: T,
      solidCollision: true,
    });
  }

  return segments;
}

export function getHouseWallSegments(): WallSegmentSpec[] {
  const T = HOUSE_CONSTANTS.wallThickness;
  const all: WallSegmentSpec[] = [];

  for (const floor of [0, 1, 2] as FloorIndex[]) {
    // Exterior Perimeter Walls
    all.push(...spanWallAlongX('north', floor, -5.6, -6.0 - T * 0.5, 6.0 + T * 0.5, []));
    // Main Exit Door ONLY on 1F (floor 0) South Wall
    all.push(
      ...spanWallAlongX(
        'south',
        floor,
        5.6,
        -6.0 - T * 0.5,
        6.0 + T * 0.5,
        floor === 0 ? [[-0.6, 0.6]] : []
      )
    );
    all.push(...spanWallAlongZ('west', floor, -6.0, -5.6, 5.6, []));
    all.push(...spanWallAlongZ('east', floor, 6.0, -5.6, 5.6, []));

    // Corridor Partition Walls tailored per floor so doors open onto valid landings (never stairwell drops)
    const westOpenings: [number, number][] =
      floor === 2
        ? [
            [-1.38, -0.18], // 3F NW Bedroom door (right before stairs)
            [1.6, 2.8], // 3F SW Nursery door
          ]
        : floor === 1
          ? [
              [-5.48, -4.28], // 2F NW Master Bed door on North Landing
              [1.6, 2.8], // 2F SW Bathroom door
            ]
          : [
              [-5.48, -4.28], // 1F NW Quarters door
              [4.28, 5.48], // 1F SW Kitchen door into Foyer
            ];

    const eastOpenings: [number, number][] =
      floor === 2
        ? [
            [-4.8, -3.6], // 3F NE Attic Study door (East walkway alongside stairs is solid on 3F!)
            [1.6, 2.8], // 3F SE Storage door
          ]
        : floor === 1
          ? [
              [-5.48, -4.28], // 2F NE Library door on North Landing
              [4.28, 5.48], // 2F SE Archive door on South Landing
            ]
          : [
              [-5.48, -4.28], // 1F NE Utility door
              [4.28, 5.48], // 1F SE Parlor door into Foyer
            ];

    all.push(...spanWallAlongZ('west-corr', floor, -1.35, -5.6, 5.6, westOpenings));
    all.push(...spanWallAlongZ('east-corr', floor, 1.35, -5.6, 5.6, eastOpenings));

    // Wing Cross-Walls at Z = 0.0 (connecting doorways allow looping NW <-> SW and NE <-> SE on every floor!)
    all.push(...spanWallAlongX('west-cross', floor, 0.0, -5.92, -1.43, [[-4.2, -3.0]]));
    all.push(...spanWallAlongX('east-cross', floor, 0.0, 1.43, 5.92, [[3.0, 4.2]]));
  }

  return all;
}

export const HOUSE_DOORS: DoorFrameSpec[] = [
  // 3rd Floor
  { id: 'door-3f-bed', floor: 2, x: -1.35, z: -0.78, rotY: Math.PI * 0.5, openAngle: -1.32, width: 1.2, height: 2.22 },
  { id: 'door-3f-nursery', floor: 2, x: -1.35, z: 2.2, rotY: Math.PI * 0.5, openAngle: 1.28, width: 1.2, height: 2.22 },
  { id: 'door-3f-study', floor: 2, x: 1.35, z: -4.2, rotY: -Math.PI * 0.5, openAngle: 1.3, width: 1.2, height: 2.22 },
  { id: 'door-3f-storage', floor: 2, x: 1.35, z: 2.2, rotY: -Math.PI * 0.5, openAngle: -1.28, width: 1.2, height: 2.22 },
  { id: 'door-3f-wcross', floor: 2, x: -3.6, z: 0.0, rotY: 0, openAngle: 1.25, width: 1.2, height: 2.22 },
  { id: 'door-3f-ecross', floor: 2, x: 3.6, z: 0.0, rotY: 0, openAngle: -1.25, width: 1.2, height: 2.22 },
  // 2nd Floor
  { id: 'door-2f-master', floor: 1, x: -1.35, z: -4.88, rotY: Math.PI * 0.5, openAngle: -1.28, width: 1.2, height: 2.22 },
  { id: 'door-2f-bath', floor: 1, x: -1.35, z: 2.2, rotY: Math.PI * 0.5, openAngle: 1.28, width: 1.2, height: 2.22 },
  { id: 'door-2f-library', floor: 1, x: 1.35, z: -4.88, rotY: -Math.PI * 0.5, openAngle: 1.28, width: 1.2, height: 2.22 },
  { id: 'door-2f-archive', floor: 1, x: 1.35, z: 4.88, rotY: -Math.PI * 0.5, openAngle: -1.28, width: 1.2, height: 2.22 },
  { id: 'door-2f-wcross', floor: 1, x: -3.6, z: 0.0, rotY: 0, openAngle: 1.25, width: 1.2, height: 2.22 },
  { id: 'door-2f-ecross', floor: 1, x: 3.6, z: 0.0, rotY: 0, openAngle: -1.25, width: 1.2, height: 2.22 },
  // 1st Floor
  { id: 'door-1f-quarters', floor: 0, x: -1.35, z: -4.88, rotY: Math.PI * 0.5, openAngle: -1.28, width: 1.2, height: 2.22 },
  { id: 'door-1f-kitchen', floor: 0, x: -1.35, z: 4.88, rotY: Math.PI * 0.5, openAngle: -1.28, width: 1.2, height: 2.22 },
  { id: 'door-1f-utility', floor: 0, x: 1.35, z: -4.88, rotY: -Math.PI * 0.5, openAngle: 1.28, width: 1.2, height: 2.22 },
  { id: 'door-1f-parlor', floor: 0, x: 1.35, z: 4.88, rotY: -Math.PI * 0.5, openAngle: -1.28, width: 1.2, height: 2.22 },
  { id: 'door-1f-wcross', floor: 0, x: -3.6, z: 0.0, rotY: 0, openAngle: 1.25, width: 1.2, height: 2.22 },
  { id: 'door-1f-ecross', floor: 0, x: 3.6, z: 0.0, rotY: 0, openAngle: -1.25, width: 1.2, height: 2.22 },
  { id: 'door-main-exit', floor: 0, x: 0.0, z: 5.6, rotY: 0, openAngle: 0, width: 1.2, height: 2.22, isExitDoor: true },
];

export const HOUSE_INTERACTABLES: InteractableSpec[] = [
  // --- 3RD FLOOR (Y = 6.0) ---
  {
    id: '3f-wardrobe-bed',
    kind: 'wardrobe',
    floor: 2,
    label: '3F Bedroom Wardrobe',
    roomLabel: '3F Bedroom',
    position: [-5.48, 6.0 + 1.05, -1.6],
    canHide: true,
    hidePosition: [-5.48, 6.0 + 1.48, -1.6],
    hideLookTarget: [-2.8, 6.0 + 1.42, -1.6],
    exitHidePosition: [-4.45, 6.0 + 1.62, -1.6],
    interiorBounds: { minX: -5.85, maxX: -5.08, minZ: -2.18, maxZ: -1.02 },
    hideMode: 'wardrobe',
  },
  {
    id: '3f-bed-hide',
    kind: 'bed-hide',
    floor: 2,
    label: 'Under 3F Iron Bed',
    roomLabel: '3F Bedroom',
    position: [-4.85, 6.0 + 0.45, -3.7],
    canHide: true,
    hidePosition: [-4.85, 6.0 + 0.34, -3.7],
    hideLookTarget: [-2.4, 6.0 + 0.36, -3.7],
    exitHidePosition: [-3.75, 6.0 + 1.62, -3.7],
    hideMode: 'underbed',
  },
  {
    id: '3f-wardrobe-nursery',
    kind: 'wardrobe',
    floor: 2,
    label: '3F Nursery Wardrobe',
    roomLabel: '3F Nursery',
    position: [-5.48, 6.0 + 1.05, 3.6],
    canHide: true,
    hidePosition: [-5.48, 6.0 + 1.48, 3.6],
    hideLookTarget: [-2.8, 6.0 + 1.42, 3.6],
    exitHidePosition: [-4.45, 6.0 + 1.62, 3.6],
    interiorBounds: { minX: -5.85, maxX: -5.08, minZ: 3.02, maxZ: 4.18 },
    hideMode: 'wardrobe',
    clueIndex: 0,
  },
  {
    id: '3f-crt-study',
    kind: 'crt',
    floor: 2,
    label: '3F Attic CRT Terminal',
    roomLabel: '3F Attic Study',
    position: [4.6, 6.0 + 1.0, -4.1],
    canHide: false,
    clueIndex: 1,
  },
  {
    id: '3f-locker-storage',
    kind: 'locker',
    floor: 2,
    label: '3F Storage Hiding Locker',
    roomLabel: '3F Storage Loft',
    position: [5.48, 6.0 + 1.05, 3.9],
    canHide: true,
    hidePosition: [5.48, 6.0 + 1.48, 3.9],
    hideLookTarget: [2.8, 6.0 + 1.42, 3.9],
    exitHidePosition: [4.45, 6.0 + 1.62, 3.9],
    interiorBounds: { minX: 5.08, maxX: 5.85, minZ: 3.32, maxZ: 4.48 },
    hideMode: 'wardrobe',
  },

  // --- 2ND FLOOR (Y = 3.0) ---
  {
    id: '2f-bed-hide',
    kind: 'bed-hide',
    floor: 1,
    label: 'Under 2F Master Bed',
    roomLabel: '2F Master Bed',
    position: [-4.85, 3.0 + 0.45, -3.4],
    canHide: true,
    hidePosition: [-4.85, 3.0 + 0.34, -3.4],
    hideLookTarget: [-2.4, 3.0 + 0.36, -3.4],
    exitHidePosition: [-3.75, 3.0 + 1.62, -3.4],
    hideMode: 'underbed',
  },
  {
    id: '2f-wardrobe-library',
    kind: 'wardrobe',
    floor: 1,
    label: '2F Library Armoire',
    roomLabel: '2F Library',
    position: [5.48, 3.0 + 1.05, -2.1],
    canHide: true,
    hidePosition: [5.48, 3.0 + 1.48, -2.1],
    hideLookTarget: [2.8, 3.0 + 1.42, -2.1],
    exitHidePosition: [4.45, 3.0 + 1.62, -2.1],
    interiorBounds: { minX: 5.08, maxX: 5.85, minZ: -2.68, maxZ: -1.52 },
    hideMode: 'wardrobe',
    clueIndex: 2,
  },
  {
    id: '2f-locker-bath',
    kind: 'locker',
    floor: 1,
    label: '2F Linen Hiding Cabinet',
    roomLabel: '2F Bathroom',
    position: [-2.5, 3.0 + 1.05, 5.1],
    canHide: true,
    hidePosition: [-2.5, 3.0 + 1.48, 5.1],
    hideLookTarget: [-2.5, 3.0 + 1.42, 2.5],
    exitHidePosition: [-2.5, 3.0 + 1.62, 4.1],
    interiorBounds: { minX: -3.08, maxX: -1.92, minZ: 4.7, maxZ: 5.45 },
    hideMode: 'wardrobe',
  },
  {
    id: '2f-cabinet-archive',
    kind: 'cabinet',
    floor: 1,
    label: '2F Archive Filing Cabinet',
    roomLabel: '2F Archive',
    position: [5.45, 3.0 + 0.85, 2.2],
    canHide: false,
  },

  // --- 1ST FLOOR (Y = 0.0) ---
  {
    id: '1f-wardrobe-pantry',
    kind: 'wardrobe',
    floor: 0,
    label: '1F Pantry Wardrobe',
    roomLabel: '1F Kitchen',
    position: [-2.5, 1.05, 5.1],
    canHide: true,
    hidePosition: [-2.5, 1.48, 5.1],
    hideLookTarget: [-2.5, 1.42, 2.5],
    exitHidePosition: [-2.5, 1.62, 4.1],
    interiorBounds: { minX: -3.08, maxX: -1.92, minZ: 4.7, maxZ: 5.45 },
    hideMode: 'wardrobe',
    clueIndex: 3,
  },
  {
    id: '1f-wardrobe-parlor',
    kind: 'wardrobe',
    floor: 0,
    label: '1F Parlor Antique Armoire',
    roomLabel: '1F Parlor',
    position: [2.5, 1.1, 5.1],
    canHide: true,
    hidePosition: [2.5, 1.48, 5.1],
    hideLookTarget: [2.5, 1.42, 2.5],
    exitHidePosition: [2.5, 1.62, 4.1],
    interiorBounds: { minX: 1.92, maxX: 3.08, minZ: 4.7, maxZ: 5.45 },
    hideMode: 'wardrobe',
  },
  {
    id: '1f-locker-utility',
    kind: 'locker',
    floor: 0,
    label: '1F Utility Hiding Locker',
    roomLabel: '1F Quarters',
    position: [-5.48, 1.05, -2.0],
    canHide: true,
    hidePosition: [-5.48, 1.48, -2.0],
    hideLookTarget: [-2.8, 1.42, -2.0],
    exitHidePosition: [-4.45, 1.62, -2.0],
    interiorBounds: { minX: -5.85, maxX: -5.08, minZ: -2.58, maxZ: -1.42 },
    hideMode: 'wardrobe',
  },
  {
    id: 'exit-keypad',
    kind: 'keypad',
    floor: 0,
    label: '1F Exit Door Keypad',
    roomLabel: '1F Foyer',
    position: [0.78, 1.34, 5.45],
    canHide: false,
  },
];

export function buildHouseColliders(): BoxCollider[] {
  const colliders: BoxCollider[] = [];
  for (const seg of getHouseWallSegments()) {
    if (!seg.solidCollision) continue;
    colliders.push({
      id: seg.id,
      floor: seg.floor,
      minX: seg.x - seg.w * 0.5,
      maxX: seg.x + seg.w * 0.5,
      minZ: seg.z - seg.d * 0.5,
      maxZ: seg.z + seg.d * 0.5,
    });
  }

  // Exit door lock on 1F (disabled once unlocked)
  colliders.push({
    id: 'exit-door-lock',
    floor: 0,
    minX: -0.65,
    maxX: 0.65,
    minZ: 5.48,
    maxZ: 5.72,
    isExitDoor: true,
  });

  // Stairwell guardrails so player doesn't fall off open cutouts sideways
  colliders.push(
    // 3F guardrail east of Stairs 3F->2F
    { id: 'rail-3f-stairs', floor: 2, minX: -0.06, maxX: 0.06, minZ: -5.55, maxZ: -1.45 },
    // 2F guardrail west of Stairs 2F->1F
    { id: 'rail-2f-stairs', floor: 1, minX: -0.06, maxX: 0.06, minZ: 1.15, maxZ: 4.15 },
    // 2F block against walking under 3F->2F stair underside on West half
    { id: 'stair-3f-block-2f', floor: 1, minX: -1.32, maxX: -0.04, minZ: -4.1, maxZ: -1.45 },
    // 1F block against walking under low underside of 2F->1F stair on East half
    { id: 'stair-2f-block-1f', floor: 0, minX: 0.04, maxX: 1.32, minZ: 1.2, maxZ: 3.7 }
  );

  const addHollowWardrobe = (
    id: string,
    floor: FloorIndex,
    cx: number,
    cz: number,
    facing: '+x' | '-x' | '-z'
  ): BoxCollider[] => {
    const hw = 0.68; // 1.36m wide total
    const hd = 0.42; // 0.84m deep total
    const wallT = 0.08;
    if (facing === '+x') {
      return [
        { id: `${id}-back`, floor, minX: cx - hd, maxX: cx - hd + wallT, minZ: cz - hw, maxZ: cz + hw },
        { id: `${id}-left`, floor, minX: cx - hd, maxX: cx + hd, minZ: cz - hw, maxZ: cz - hw + wallT },
        { id: `${id}-right`, floor, minX: cx - hd, maxX: cx + hd, minZ: cz + hw - wallT, maxZ: cz + hw },
      ];
    }
    if (facing === '-x') {
      return [
        { id: `${id}-back`, floor, minX: cx + hd - wallT, maxX: cx + hd, minZ: cz - hw, maxZ: cz + hw },
        { id: `${id}-left`, floor, minX: cx - hd, maxX: cx + hd, minZ: cz - hw, maxZ: cz - hw + wallT },
        { id: `${id}-right`, floor, minX: cx - hd, maxX: cx + hd, minZ: cz + hw - wallT, maxZ: cz + hw },
      ];
    }
    // facing '-z' (back against South wall)
    return [
      { id: `${id}-back`, floor, minX: cx - hw, maxX: cx + hw, minZ: cz + hd - wallT, maxZ: cz + hd },
      { id: `${id}-left`, floor, minX: cx - hw, maxX: cx - hw + wallT, minZ: cz - hd, maxZ: cz + hd },
      { id: `${id}-right`, floor, minX: cx + hw - wallT, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd },
    ];
  };

  // Per-floor Furniture Colliders (wardrobes/lockers are hollow U-shapes so player can walk straight inside!)
  const furniture: BoxCollider[] = [
    // 3F
    { id: '3f-bed', floor: 2, minX: -5.5, maxX: -4.2, minZ: -4.8, maxZ: -2.65 },
    ...addHollowWardrobe('3f-wardrobe-bed', 2, -5.48, -1.6, '+x'),
    ...addHollowWardrobe('3f-wardrobe-nursery', 2, -5.48, 3.6, '+x'),
    { id: '3f-crib-nursery', floor: 2, minX: -5.2, maxX: -3.8, minZ: 0.9, maxZ: 2.1 },
    { id: '3f-desk-study', floor: 2, minX: 3.9, maxX: 5.3, minZ: -4.85, maxZ: -3.35 },
    { id: '3f-bookcase-study', floor: 2, minX: 1.8, maxX: 3.1, minZ: -5.45, maxZ: -4.75 },
    ...addHollowWardrobe('3f-locker-storage', 2, 5.48, 3.9, '-x'),
    { id: '3f-crates-storage', floor: 2, minX: 3.4, maxX: 4.8, minZ: 1.85, maxZ: 2.95 },
    // 2F
    { id: '2f-bed', floor: 1, minX: -5.5, maxX: -4.2, minZ: -4.5, maxZ: -2.3 },
    { id: '2f-vanity', floor: 1, minX: -5.8, maxX: -5.0, minZ: -1.6, maxZ: -0.5 },
    { id: '2f-library-table', floor: 1, minX: 2.65, maxX: 3.85, minZ: -3.4, maxZ: -2.1 },
    ...addHollowWardrobe('2f-wardrobe-library', 1, 5.48, -2.1, '-x'),
    { id: '2f-bath-tub', floor: 1, minX: -5.75, maxX: -4.75, minZ: 1.8, maxZ: 3.8 },
    ...addHollowWardrobe('2f-locker-bath', 1, -2.5, 5.1, '-z'),
    { id: '2f-archive-cab', floor: 1, minX: 5.05, maxX: 5.85, minZ: 1.75, maxZ: 2.65 },
    { id: '2f-archive-desk', floor: 1, minX: 3.4, maxX: 4.8, minZ: 1.2, maxZ: 2.3 },
    // 1F
    { id: '1f-quarters-bed', floor: 0, minX: -5.4, maxX: -4.2, minZ: -4.9, maxZ: -2.9 },
    ...addHollowWardrobe('1f-locker-utility', 0, -5.48, -2.0, '+x'),
    { id: '1f-utility-table', floor: 0, minX: 3.3, maxX: 4.8, minZ: -3.4, maxZ: -2.2 },
    { id: '1f-kitchen-counter', floor: 0, minX: -5.85, maxX: -4.95, minZ: 1.2, maxZ: 3.9 },
    { id: '1f-kitchen-table', floor: 0, minX: -4.2, maxX: -2.9, minZ: 1.9, maxZ: 3.0 },
    ...addHollowWardrobe('1f-wardrobe-pantry', 0, -2.5, 5.1, '-z'),
    { id: '1f-parlor-sofa', floor: 0, minX: 4.45, maxX: 5.65, minZ: 1.4, maxZ: 3.5 },
    { id: '1f-parlor-coffee', floor: 0, minX: 3.3, maxX: 4.1, minZ: 1.9, maxZ: 3.0 },
    ...addHollowWardrobe('1f-wardrobe-parlor', 0, 2.5, 5.1, '-z'),
    { id: '1f-parlor-clock', floor: 0, minX: 5.05, maxX: 5.85, minZ: 4.3, maxZ: 5.15 },
  ];

  colliders.push(...furniture);
  return colliders;
}

export function getWalkedInHidingSpot(
  x: number,
  z: number,
  floor: FloorIndex
): InteractableSpec | null {
  for (const item of HOUSE_INTERACTABLES) {
    if (item.floor !== floor || !item.canHide || !item.interiorBounds) continue;
    const b = item.interiorBounds;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      return item;
    }
  }
  return null;
}

/**
 * Computes player floor elevation Y and active floor index smoothly across stairs and landings.
 */
export function resolvePlayerVerticalState(
  x: number,
  z: number,
  currentFloor: FloorIndex
): { floorY: number; activeFloor: FloorIndex; onStairs: boolean } {
  const FH = HOUSE_CONSTANTS.floorHeight;

  // Check Stairs 3F <-> 2F (active when player is on floor 2 or floor 1)
  const s32 = HOUSE_STAIRS[0];
  if (
    (currentFloor === 2 || currentFloor === 1) &&
    x >= s32.minX - 0.15 &&
    x <= s32.maxX + 0.15 &&
    z <= s32.topZ + 0.12 &&
    z >= s32.bottomZ - 0.12
  ) {
    const t = Math.max(0, Math.min(1, (s32.topZ - z) / (s32.topZ - s32.bottomZ)));
    const y = 6.0 - 3.0 * t;
    const floorNow: FloorIndex = t > 0.5 ? 1 : 2;
    return { floorY: y, activeFloor: floorNow, onStairs: true };
  }

  // Check Stairs 2F <-> 1F (active when player is on floor 1 or floor 0)
  const s21 = HOUSE_STAIRS[1];
  if (
    (currentFloor === 1 || currentFloor === 0) &&
    x >= s21.minX - 0.15 &&
    x <= s21.maxX + 0.15 &&
    z >= s21.topZ - 0.12 &&
    z <= s21.bottomZ + 0.12
  ) {
    const t = Math.max(0, Math.min(1, (z - s21.topZ) / (s21.bottomZ - s21.topZ)));
    const y = 3.0 - 3.0 * t;
    const floorNow: FloorIndex = t > 0.5 ? 0 : 1;
    return { floorY: y, activeFloor: floorNow, onStairs: true };
  }

  return { floorY: currentFloor * FH, activeFloor: currentFloor, onStairs: false };
}

export function resolveCircleCollision(
  x: number,
  z: number,
  floor: FloorIndex,
  radius: number,
  colliders: BoxCollider[],
  exitUnlocked: boolean,
  onStairs = false
): { x: number; z: number } {
  let px = x;
  let pz = z;

  for (let pass = 0; pass < 3; pass++) {
    for (const box of colliders) {
      if (box.floor !== floor) continue;
      if (box.isExitDoor && exitUnlocked) continue;
      if (onStairs && box.id.includes('-block-')) continue;
      const closestX = Math.max(box.minX, Math.min(px, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(pz, box.maxZ));
      const dx = px - closestX;
      const dz = pz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          px += (dx / dist) * overlap;
          pz += (dz / dist) * overlap;
        } else {
          const leftPen = Math.abs(px - box.minX);
          const rightPen = Math.abs(box.maxX - px);
          const topPen = Math.abs(pz - box.minZ);
          const bottomPen = Math.abs(box.maxZ - pz);
          const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
          if (minPen === leftPen) px = box.minX - radius;
          else if (minPen === rightPen) px = box.maxX + radius;
          else if (minPen === topPen) pz = box.minZ - radius;
          else pz = box.maxZ + radius;
        }
      }
    }
  }

  return { x: px, z: pz };
}

export function stepWalkMovement(
  currX: number,
  currZ: number,
  currFloor: FloorIndex,
  nextX: number,
  nextZ: number,
  radius: number,
  colliders: BoxCollider[],
  exitUnlocked: boolean
): { x: number; z: number; floor: FloorIndex; floorY: number; onStairs: boolean } {
  const preV = resolvePlayerVerticalState(nextX, nextZ, currFloor);
  let resolved = resolveCircleCollision(
    nextX,
    nextZ,
    preV.activeFloor,
    radius,
    colliders,
    exitUnlocked,
    preV.onStairs
  );

  // Keep player safely inside stair handrails while mid-flight
  if (preV.onStairs) {
    const activeStair = HOUSE_STAIRS.find(
      (s) =>
        (currFloor === s.fromFloor || currFloor === s.toFloor) &&
        resolved.x >= s.minX - 0.35 &&
        resolved.x <= s.maxX + 0.35
    );
    if (activeStair) {
      const zMin = Math.min(activeStair.topZ, activeStair.bottomZ);
      const zMax = Math.max(activeStair.topZ, activeStair.bottomZ);
      if (resolved.z > zMin + 0.15 && resolved.z < zMax - 0.15) {
        resolved = {
          x: Math.max(activeStair.minX + 0.2, Math.min(activeStair.maxX - 0.2, resolved.x)),
          z: resolved.z,
        };
      }
    }
  }

  const postV = resolvePlayerVerticalState(resolved.x, resolved.z, preV.activeFloor);
  return {
    x: resolved.x,
    z: resolved.z,
    floor: postV.activeFloor,
    floorY: postV.floorY,
    onStairs: postV.onStairs,
  };
}

export function getRoomLabelAt(x: number, z: number, floor: FloorIndex, onStairs: boolean): string {
  if (floor === 0 && z > 5.65) return 'Front Porch (Escaped)';
  if (onStairs) return floor >= 1 ? '3F -> 2F Staircase' : '2F -> 1F Staircase';
  const fPrefix = floor === 2 ? '3F' : floor === 1 ? '2F' : '1F';
  for (const room of ROOM_VIEWS) {
    if (room.floorNum !== floor || !room.bounds) continue;
    const b = room.bounds;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      return room.label;
    }
  }
  return `${fPrefix} Hallway`;
}

export function createEscapePuzzle(seed: number): EscapePuzzle {
  const rng = createSeededRng(seed);
  const digits = Array.from({ length: 4 }, () => String(Math.floor(rng() * 10)));
  const code = digits.join('');

  const clues: EscapeClue[] = [
    {
      index: 0,
      interactableId: '3f-wardrobe-nursery',
      floorLabel: '3F',
      roomLabel: '3F Nursery',
      digit: digits[0],
      noteText: `1st Digit scratched inside 3F Nursery Wardrobe: [ ${digits[0]} _ _ _ ]`,
    },
    {
      index: 1,
      interactableId: '3f-crt-study',
      floorLabel: '3F',
      roomLabel: '3F Attic Study',
      digit: digits[1],
      noteText: `2nd Digit on 3F Attic Study CRT Terminal: [ _ ${digits[1]} _ _ ]`,
    },
    {
      index: 2,
      interactableId: '2f-wardrobe-library',
      floorLabel: '2F',
      roomLabel: '2F Library',
      digit: digits[2],
      noteText: `3rd Digit hidden inside 2F Library Armoire: [ _ _ ${digits[2]} _ ]`,
    },
    {
      index: 3,
      interactableId: '1f-wardrobe-pantry',
      floorLabel: '1F',
      roomLabel: '1F Kitchen',
      digit: digits[3],
      noteText: `4th Digit taped inside 1F Pantry Wardrobe: [ _ _ _ ${digits[3]} ]`,
    },
  ];

  return { code, clues };
}

export function checkEscapeCode(entered: string, expected: string): boolean {
  return entered.trim() === expected.trim() && expected.length === 4;
}
