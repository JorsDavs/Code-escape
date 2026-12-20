import { BoxCollider, FloorIndex, InteractableSpec } from '../house/layout';

export type ExtraCampusBuildingKey =
  | 'library'
  | 'old-library'
  | 'registrar'
  | 'ccit'
  | 'engineering'
  | 'cit'
  | 'sciencelab'
  | 'foodtech'
  | 'function-hall'
  | 'yellow-bldg'
  | 'blue-bldg'
  | 'annex'
  | 'student-center'
  | 'abe'
  | 'computer-lab'
  | 'hostel'
  | 'clinic'
  | 'graduate-school'
  | 'nstp'
  | 'gymnasium'
  | 'bcourt-bleacher'
  | 'classroom-south'
  | 'classroom-row'
  | 'classroom-2f'
  | 'classroom-east'
  | 'classroom-educ';

export interface ExtraCampusLotSpec {
  key: ExtraCampusBuildingKey;
  label: string;
  x: number;
  z: number;
  rotY: number;
  width: number;
  depth: number;
  floors: 1 | 2;
  doorX: number;
  /** True for open-air courts, bleachers, and fields without enclosed exterior walls */
  openAir?: boolean;
  /** True for unlocked ambient classrooms, NSTP, and Gymnasium you can walk straight into */
  openDoor?: boolean;
}

/**
 * Complete 4-Page Stitched DEBESMSCAT Campus Map Layout:
 * - Page 1 (South Gate -> Rice Field):
 *   - Haunted South Gate (Z = +324) + Guard House/Tent (East +11.5, Z = +317) + Curved Road to DEBESMSCAT Park (West -46, Z = +296)
 *   - West Wing (facing East +X): Classroom South (309), Annex (286), Rice Field (Z=248..268) + Student Center behind it (-33.5, 258), Classroom Row (229)
 * - Page 2 (Waterway, River Dam & Science/ABE):
 *   - West Garden (209) -> River & Bridge (Z = 194) + North Bank Stone Wall (-15, 186) + East River Dam Unit (+14.5, 194)
 *   - North of Bridge West: Classroom 2F (173), Science Lab 2F (150)
 *   - North of Bridge East: ABE Building 2F (+19.5, 156)
 * - Page 3 (CCIT -> Blue -> Function Hall / Yellow -> Old Lib & 3F House):
 *   - West: CCIT 2F (126) -> Tree Courtyard & Table (110.5) -> Blue Building 2F (95) -> Chair Bench (80.5) -> Function Hall 2F (67.5)
 *   - East: Yellow Building 2F (+19.5, 113) + Chair (123) -> East Woods Trail (Z=91) to 3F Haunted House (+52, 91) -> Old Library 2F (+19.5, 70)
 * - Page 4 (Roundabout -> Upper Academic Hub -> North Education Apex):
 *   - Roundabout (0, +34) -> 6 Flag/Pedestal Stands & Trees -> 2F Campus Plaza (0, -2) -> Inner Cross Road (Z = -18.5)
 *   - North of Cross Road (Z = -31.5): Gen Lib (-26.5), Registration Office (0), CIT Building (+24.5) + Wavy Garden Path East of CIT
 *   - Center Spine (X = 0): Bleacher & B-Court (-53), Field (-75), Gymnasium (-97)
 *   - West Inner (X = -41): NSTP (-58), OSAS (-85) | West Outer (X = -70): Hostel (-22), Clinic (-68)
 *   - East Inner (X = +40.5): Com Lab (-57.5), Foodtech (-87) | East Outer (X = +70): Classroom East (-20), Engineering (-54), Grad School (-90)
 *   - Top Loop Road (Z = -114) -> North Apex (Z = -126.5): Classroom (-15.6) beside College of Education (+5.0)
 */
export const EXTRA_CAMPUS_LOTS: readonly ExtraCampusLotSpec[] = [
  // --- PAGE 1: WEST MAIN ROAD & INNER ACCESS ROAD (facing East +X, rotY = +PI/2) ---
  {
    key: 'classroom-south',
    label: 'Classroom (Gate West)',
    x: -33.0,
    z: 305.0,
    rotY: Math.PI * 0.5,
    width: 13.0,
    depth: 7.6,
    floors: 1,
    doorX: 0,
    openDoor: true,
  },
  {
    key: 'annex',
    label: 'Annex Building',
    x: -33.0,
    z: 281.5,
    rotY: Math.PI * 0.5,
    width: 22,
    depth: 8.6,
    floors: 1,
    doorX: 2.05,
  },
  {
    key: 'student-center',
    label: 'Student Center',
    x: -33.0,
    z: 256.0,
    rotY: Math.PI * 0.5,
    width: 18,
    depth: 8.2,
    floors: 1,
    doorX: 0,
  },
  {
    key: 'classroom-row',
    label: 'Classroom (Rice Field North)',
    x: -31.5,
    z: 229.0,
    rotY: Math.PI * 0.5,
    width: 22,
    depth: 8.2,
    floors: 1,
    doorX: 0,
    openDoor: true,
  },

  // --- PAGE 2: NORTH OF RIVER & BRIDGE ---
  {
    key: 'classroom-2f',
    label: 'Classroom Building (2F)',
    x: -19.5,
    z: 173.0,
    rotY: Math.PI * 0.5,
    width: 17,
    depth: 8.2,
    floors: 2,
    doorX: 0,
    openDoor: true,
  },
  {
    key: 'sciencelab',
    label: 'Science Lab Building',
    x: -19.5,
    z: 150.0,
    rotY: Math.PI * 0.5,
    width: 20,
    depth: 8.8,
    floors: 2,
    doorX: 0,
  },
  {
    key: 'abe',
    label: 'ABE Building',
    x: 19.5,
    z: 156.0,
    rotY: -Math.PI * 0.5,
    width: 19,
    depth: 8.6,
    floors: 2,
    doorX: 0,
  },

  // --- PAGE 3: ACADEMIC CORRIDOR SOUTH OF ROUNDABOUT ---
  {
    key: 'ccit',
    label: 'CCIT Building',
    x: -19.5,
    z: 126.0,
    rotY: Math.PI * 0.5,
    width: 19,
    depth: 9.2,
    floors: 2,
    doorX: -2.5,
  },
  {
    key: 'blue-bldg',
    label: 'Blue Building',
    x: -19.5,
    z: 95.0,
    rotY: Math.PI * 0.5,
    width: 21,
    depth: 8.8,
    floors: 2,
    doorX: 0,
  },
  {
    key: 'function-hall',
    label: 'Function Hall',
    x: -19.5,
    z: 67.5,
    rotY: Math.PI * 0.5,
    width: 18,
    depth: 8.6,
    floors: 2,
    doorX: 0,
  },
  {
    key: 'yellow-bldg',
    label: 'Yellow Building',
    x: 19.5,
    z: 113.0,
    rotY: -Math.PI * 0.5,
    width: 21,
    depth: 8.4,
    floors: 2,
    doorX: 1.25,
  },
  {
    key: 'old-library',
    label: 'Old Library',
    x: 19.5,
    z: 70.0,
    rotY: -Math.PI * 0.5,
    width: 19,
    depth: 8.5,
    floors: 2,
    doorX: 0,
  },

  // --- PAGE 4: ROW ACROSS INNER CROSS ROAD (Z = -31.5, facing South +Z, rotY = 0) ---
  {
    key: 'library',
    label: 'General Library',
    x: -26.5,
    z: -31.5,
    rotY: 0,
    width: 23,
    depth: 9.2,
    floors: 1,
    doorX: 0,
  },
  {
    key: 'registrar',
    label: 'Registration Office',
    x: 0.0,
    z: -31.5,
    rotY: 0,
    width: 24,
    depth: 9.0,
    floors: 1,
    doorX: 0,
  },
  {
    key: 'cit',
    label: 'CIT Building',
    x: 24.5,
    z: -31.5,
    rotY: 0,
    width: 20,
    depth: 8.8,
    floors: 2,
    doorX: 0,
  },

  // --- PAGE 4: CENTER ATHLETIC SPINE (Bleacher & B-Court -> Field -> Gymnasium) ---
  {
    key: 'bcourt-bleacher',
    label: 'B-Court & Bleachers',
    x: 0,
    z: -53.0,
    rotY: 0,
    width: 24,
    depth: 20,
    floors: 1,
    doorX: 0,
    openAir: true,
  },
  {
    key: 'gymnasium',
    label: 'DEBESMSCAT Gymnasium',
    x: 0,
    z: -97.0,
    rotY: 0,
    width: 28,
    depth: 13.5,
    floors: 1,
    doorX: 0,
    openDoor: true,
  },

  // --- PAGE 4: WEST INNER WING (facing West -X toward West Loop Road, rotY = -PI/2) ---
  {
    key: 'nstp',
    label: 'NSTP Building',
    x: -41.0,
    z: -58.0,
    rotY: -Math.PI * 0.5,
    width: 16,
    depth: 8.0,
    floors: 1,
    doorX: 0,
    openDoor: true,
  },
  {
    key: 'hostel',
    label: 'Campus Hostel',
    x: -70.0,
    z: -22.0,
    rotY: Math.PI * 0.5,
    width: 17,
    depth: 8.6,
    floors: 2,
    doorX: 0,
  },
  {
    key: 'clinic',
    label: 'Campus Clinic',
    x: -70.0,
    z: -68.0,
    rotY: Math.PI * 0.5,
    width: 15,
    depth: 8.2,
    floors: 1,
    doorX: 0,
  },

  // --- PAGE 4: EAST INNER WING (facing East +X toward East Loop Road, rotY = +PI/2) ---
  {
    key: 'computer-lab',
    label: 'Computer Lab',
    x: 40.5,
    z: -57.5,
    rotY: Math.PI * 0.5,
    width: 28,
    depth: 13.8,
    floors: 1,
    doorX: 0,
  },
  {
    key: 'foodtech',
    label: 'Foodtech Building',
    x: 40.5,
    z: -87.0,
    rotY: Math.PI * 0.5,
    width: 21,
    depth: 8.8,
    floors: 1,
    doorX: 7.65,
  },
  {
    key: 'classroom-east',
    label: 'Classroom (East Wing)',
    x: 70.0,
    z: -20.0,
    rotY: -Math.PI * 0.5,
    width: 15,
    depth: 8.0,
    floors: 1,
    doorX: 0,
    openDoor: true,
  },
  {
    key: 'engineering',
    label: 'College of Engineering',
    x: 70.0,
    z: -54.0,
    rotY: -Math.PI * 0.5,
    width: 22,
    depth: 8.8,
    floors: 1,
    doorX: 6.2,
  },
  {
    key: 'graduate-school',
    label: 'Graduate School',
    x: 70.0,
    z: -90.0,
    rotY: -Math.PI * 0.5,
    width: 19,
    depth: 8.8,
    floors: 2,
    doorX: 0,
  },

  // --- PAGE 4: NORTH APEX (East beside Education COE, matching Fourth Page) ---
  {
    key: 'classroom-educ',
    label: 'Classroom (North Apex)',
    x: 15.6,
    z: -126.5,
    rotY: 0,
    width: 16,
    depth: 8.4,
    floors: 1,
    doorX: 0,
    openDoor: true,
  },
] as const;

export function localToWorldPoint(
  lot: { x: number; z: number; rotY: number },
  lx: number,
  lz: number
): [number, number] {
  const c = Math.cos(lot.rotY);
  const s = Math.sin(lot.rotY);
  return [lot.x + lx * c + lz * s, lot.z - lx * s + lz * c];
}

export function worldToLocalPoint(
  lot: { x: number; z: number; rotY: number },
  wx: number,
  wz: number
): [number, number] {
  const dx = wx - lot.x;
  const dz = wz - lot.z;
  const c = Math.cos(lot.rotY);
  const s = Math.sin(lot.rotY);
  return [dx * c - dz * s, dx * s + dz * c];
}

export function getLotWorldBoundingBox(lot: {
  x: number;
  z: number;
  rotY: number;
  width: number;
  depth: number;
}): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const hw = lot.width * 0.5;
  const hd = lot.depth * 0.5;
  const corners: [number, number][] = [
    localToWorldPoint(lot, -hw, -hd),
    localToWorldPoint(lot, hw, -hd),
    localToWorldPoint(lot, -hw, hd),
    localToWorldPoint(lot, hw, hd),
  ];
  return {
    minX: Math.min(...corners.map(([cx]) => cx)),
    maxX: Math.max(...corners.map(([cx]) => cx)),
    minZ: Math.min(...corners.map(([, cz]) => cz)),
    maxZ: Math.max(...corners.map(([, cz]) => cz)),
  };
}

function addLocalBoxCollider(
  out: BoxCollider[],
  lot: ExtraCampusLotSpec,
  suffix: string,
  minLx: number,
  maxLx: number,
  minLz: number,
  maxLz: number,
  floor: FloorIndex = 0
) {
  const [ax, az] = localToWorldPoint(lot, minLx, minLz);
  const [bx, bz] = localToWorldPoint(lot, maxLx, maxLz);
  out.push({
    id: `extra-${lot.key}-${suffix}`,
    floor,
    minX: Math.min(ax, bx),
    maxX: Math.max(ax, bx),
    minZ: Math.min(az, bz),
    maxZ: Math.max(az, bz),
  });
}

export type RoomFurnishingKind =
  | 'office'
  | 'classroom'
  | 'lab'
  | 'library'
  | 'clinic'
  | 'dorm'
  | 'kitchen'
  | 'stage'
  | 'storage';

export interface RoomZoneSpec {
  id: string;
  label: string;
  plaqueTitle: string;
  plaqueSub: string;
  kind: RoomFurnishingKind;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  doorX: number;
  doorW: number;
  wallEdge: 'front-entry' | 'front-to-hall' | 'hall-to-back';
}

export interface FiveRoomBuildingPlan {
  minX: number;
  maxX: number;
  backZ: number;
  frontZ: number;
  hallBackZ: number;
  hallFrontZ: number;
  frontDividersX: [number, number];
  backDividerX: number;
  rooms: [RoomZoneSpec, RoomZoneSpec, RoomZoneSpec, RoomZoneSpec, RoomZoneSpec];
}

export type FiveRoomExtraKey = Exclude<
  ExtraCampusBuildingKey,
  'computer-lab' | 'bcourt-bleacher' | 'gymnasium'
>;

function makeFiveRoomPlan(cfg: {
  minX: number;
  maxX: number;
  backZ: number;
  frontZ: number;
  hallBackZ: number;
  hallFrontZ: number;
  frontDividersX: [number, number];
  backDividerX: number;
  entryPos: 'center' | 'right';
  entryDoorX: number;
  frontLeft: { id: string; label: string; title: string; sub: string; kind: RoomFurnishingKind };
  frontCenter: { id: string; label: string; title: string; sub: string; kind: RoomFurnishingKind };
  frontRight: { id: string; label: string; title: string; sub: string; kind: RoomFurnishingKind };
  backLeft: { id: string; label: string; title: string; sub: string; kind: RoomFurnishingKind };
  backRight: { id: string; label: string; title: string; sub: string; kind: RoomFurnishingKind };
}): FiveRoomBuildingPlan {
  const [d0, d1] = cfg.frontDividersX;
  const bd = cfg.backDividerX;
  return {
    minX: cfg.minX,
    maxX: cfg.maxX,
    backZ: cfg.backZ,
    frontZ: cfg.frontZ,
    hallBackZ: cfg.hallBackZ,
    hallFrontZ: cfg.hallFrontZ,
    frontDividersX: [d0, d1],
    backDividerX: bd,
    rooms: [
      {
        id: cfg.frontLeft.id,
        label: cfg.frontLeft.label,
        plaqueTitle: cfg.frontLeft.title,
        plaqueSub: cfg.frontLeft.sub,
        kind: cfg.frontLeft.kind,
        minX: cfg.minX,
        maxX: d0,
        minZ: cfg.hallFrontZ,
        maxZ: cfg.frontZ,
        doorX: (cfg.minX + d0) * 0.5,
        doorW: 1.65,
        wallEdge: 'front-to-hall',
      },
      {
        id: cfg.frontCenter.id,
        label: cfg.frontCenter.label,
        plaqueTitle: cfg.frontCenter.title,
        plaqueSub: cfg.frontCenter.sub,
        kind: cfg.frontCenter.kind,
        minX: d0,
        maxX: d1,
        minZ: cfg.hallFrontZ,
        maxZ: cfg.frontZ,
        doorX: cfg.entryPos === 'center' ? cfg.entryDoorX : (d0 + d1) * 0.5,
        doorW: cfg.entryPos === 'center' ? 1.85 : 1.65,
        wallEdge: cfg.entryPos === 'center' ? 'front-entry' : 'front-to-hall',
      },
      {
        id: cfg.frontRight.id,
        label: cfg.frontRight.label,
        plaqueTitle: cfg.frontRight.title,
        plaqueSub: cfg.frontRight.sub,
        kind: cfg.frontRight.kind,
        minX: d1,
        maxX: cfg.maxX,
        minZ: cfg.hallFrontZ,
        maxZ: cfg.frontZ,
        doorX: cfg.entryPos === 'right' ? cfg.entryDoorX : (d1 + cfg.maxX) * 0.5,
        doorW: cfg.entryPos === 'right' ? 1.85 : 1.65,
        wallEdge: cfg.entryPos === 'right' ? 'front-entry' : 'front-to-hall',
      },
      {
        id: cfg.backLeft.id,
        label: cfg.backLeft.label,
        plaqueTitle: cfg.backLeft.title,
        plaqueSub: cfg.backLeft.sub,
        kind: cfg.backLeft.kind,
        minX: cfg.minX,
        maxX: bd,
        minZ: cfg.backZ,
        maxZ: cfg.hallBackZ,
        doorX: (cfg.minX + bd) * 0.5,
        doorW: 1.75,
        wallEdge: 'hall-to-back',
      },
      {
        id: cfg.backRight.id,
        label: cfg.backRight.label,
        plaqueTitle: cfg.backRight.title,
        plaqueSub: cfg.backRight.sub,
        kind: cfg.backRight.kind,
        minX: bd,
        maxX: cfg.maxX,
        minZ: cfg.backZ,
        maxZ: cfg.hallBackZ,
        doorX: (bd + cfg.maxX) * 0.5,
        doorW: 1.75,
        wallEdge: 'hall-to-back',
      },
    ],
  };
}

export const FIVE_ROOM_BUILDING_PLANS: Record<FiveRoomExtraKey, FiveRoomBuildingPlan> = {
  ccit: makeFiveRoomPlan({
    minX: -9.2,
    maxX: 4.2,
    backZ: -4.2,
    frontZ: 3.4,
    hallBackZ: -1.3,
    hallFrontZ: 0.25,
    frontDividersX: [-4.8, -0.2],
    backDividerX: -2.5,
    entryPos: 'center',
    entryDoorX: -2.5,
    frontLeft: { id: 'r1', label: 'IT Faculty Office', title: 'IT FACULTY', sub: 'FACULTY OFFICE', kind: 'office' },
    frontCenter: { id: 'r2', label: 'CCIT Lobby', title: 'CCIT LOBBY', sub: 'DEAN & INFO DESK', kind: 'office' },
    frontRight: { id: 'r3', label: 'Multimedia Studio', title: 'MULTIMEDIA', sub: 'EDITING & GRAPHICS', kind: 'lab' },
    backLeft: { id: 'r4', label: 'Networking Lab', title: 'NETWORK LAB', sub: 'CISCO & SERVERS', kind: 'lab' },
    backRight: { id: 'r5', label: 'Capstone Dev Room', title: 'CAPSTONE RM', sub: 'SOFTWARE DEV', kind: 'lab' },
  }),
  cit: makeFiveRoomPlan({
    minX: -9.8,
    maxX: 9.8,
    backZ: -4.05,
    frontZ: 3.15,
    hallBackZ: -1.3,
    hallFrontZ: 0.2,
    frontDividersX: [-2.6, 2.6],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Electronics Lab', title: 'ELECTRONICS', sub: 'CIRCUIT WORKBENCH', kind: 'lab' },
    frontCenter: { id: 'r2', label: 'CIT Admin Lobby', title: 'CIT OFFICE', sub: 'DEAN & RECORDS', kind: 'office' },
    frontRight: { id: 'r3', label: 'CAD & Drafting Room', title: 'CAD ROOM', sub: 'TECH DRAWING', kind: 'lab' },
    backLeft: { id: 'r4', label: 'Industrial Tech Shop', title: 'TECH SHOP', sub: 'WORKSHOP TOOLS', kind: 'lab' },
    backRight: { id: 'r5', label: 'Mechatronics Room', title: 'MECHATRONICS', sub: 'AUTOMATION LECTURE', kind: 'classroom' },
  }),
  foodtech: makeFiveRoomPlan({
    minX: -5.5,
    maxX: 10.3,
    backZ: -4.2,
    frontZ: 3.4,
    hallBackZ: -1.3,
    hallFrontZ: 0.25,
    frontDividersX: [-0.2, 5.2],
    backDividerX: 2.4,
    entryPos: 'right',
    entryDoorX: 7.65,
    frontLeft: { id: 'r1', label: 'Bakery & Pastry Lab', title: 'BAKERY LAB', sub: 'PASTRY & OVENS', kind: 'kitchen' },
    frontCenter: { id: 'r2', label: 'Sensory & Dining Hall', title: 'DINING HALL', sub: 'FOOD SERVICE', kind: 'kitchen' },
    frontRight: { id: 'r3', label: 'Foodtech Reception', title: 'RECEPTION', sub: 'FOOD SERVICE OFFICE', kind: 'office' },
    backLeft: { id: 'r4', label: 'Culinary Kitchen', title: 'CULINARY LAB', sub: 'HOT KITCHEN PREP', kind: 'kitchen' },
    backRight: { id: 'r5', label: 'Pantry & Cold Storage', title: 'PANTRY ROOM', sub: 'DRY & COLD STORAGE', kind: 'storage' },
  }),
  'function-hall': makeFiveRoomPlan({
    minX: -8.7,
    maxX: 8.7,
    backZ: -3.95,
    frontZ: 3.25,
    hallBackZ: -1.3,
    hallFrontZ: 0.25,
    frontDividersX: [-2.5, 2.5],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'VIP & Speaker Lounge', title: 'VIP LOUNGE', sub: 'GUEST WAITING', kind: 'office' },
    frontCenter: { id: 'r2', label: 'Function Hall Foyer', title: 'MAIN FOYER', sub: 'EVENTS REGISTRATION', kind: 'office' },
    frontRight: { id: 'r3', label: 'AV & Sound Control', title: 'AV CONTROL', sub: 'AUDIO & LIGHTING', kind: 'lab' },
    backLeft: { id: 'r4', label: 'Main Banquet & Stage', title: 'STAGE HALL', sub: 'ASSEMBLY PAVILION', kind: 'stage' },
    backRight: { id: 'r5', label: 'Events Prep & Catering', title: 'PREP ROOM', sub: 'BANQUET & STORAGE', kind: 'storage' },
  }),
  engineering: makeFiveRoomPlan({
    minX: -10.8,
    maxX: 10.8,
    backZ: -4.15,
    frontZ: 3.45,
    hallBackZ: -1.3,
    hallFrontZ: 0.25,
    frontDividersX: [-3.4, 3.8],
    backDividerX: 0,
    entryPos: 'right',
    entryDoorX: 6.2,
    frontLeft: { id: 'r1', label: "Dean's Office", title: 'DEAN OFFICE', sub: 'ENGINEERING ADMIN', kind: 'office' },
    frontCenter: { id: 'r2', label: 'Drafting Studio', title: 'DRAFTING RM', sub: 'BLUEPRINTS & PLATES', kind: 'lab' },
    frontRight: { id: 'r3', label: 'Engineering Lobby', title: 'COE LOBBY', sub: 'STUDENT COUNTER', kind: 'office' },
    backLeft: { id: 'r4', label: 'Civil & Surveying Lab', title: 'SURVEYING', sub: 'CIVIL ENGINEERING', kind: 'lab' },
    backRight: { id: 'r5', label: 'AutoCAD & Materials Lab', title: 'AUTOCAD LAB', sub: 'MATERIALS TESTING', kind: 'lab' },
  }),
  library: makeFiveRoomPlan({
    minX: -11.2,
    maxX: 11.2,
    backZ: -4.35,
    frontZ: 3.45,
    hallBackZ: -1.35,
    hallFrontZ: 0.25,
    frontDividersX: [-2.8, 2.8],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Periodicals & Serials', title: 'PERIODICALS', sub: 'JOURNALS & MAGAZINES', kind: 'library' },
    frontCenter: { id: 'r2', label: 'Circulation Desk', title: 'CIRCULATION', sub: 'CHECK-IN & BAGGAGE', kind: 'office' },
    frontRight: { id: 'r3', label: 'E-Library & OPAC', title: 'E-LIBRARY', sub: 'DIGITAL CATALOG', kind: 'lab' },
    backLeft: { id: 'r4', label: 'General Book Stacks', title: 'BOOK STACKS', sub: 'READING COLLECTION', kind: 'library' },
    backRight: { id: 'r5', label: 'Reference & Archives', title: 'REFERENCE', sub: 'THESES & ARCHIVES', kind: 'library' },
  }),
  'old-library': makeFiveRoomPlan({
    minX: -9.3,
    maxX: 9.3,
    backZ: -4.05,
    frontZ: 3.15,
    hallBackZ: -1.3,
    hallFrontZ: 0.2,
    frontDividersX: [-2.5, 2.5],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Filipiniana Section', title: 'FILIPINIANA', sub: 'HERITAGE BOOKS', kind: 'library' },
    frontCenter: { id: 'r2', label: 'Heritage Lobby', title: 'ARCHIVE DESK', sub: 'OLD LIBRARY HALL', kind: 'office' },
    frontRight: { id: 'r3', label: 'Capstone & Theses Rm', title: 'THESIS ROOM', sub: 'BOUND RESEARCH', kind: 'library' },
    backLeft: { id: 'r4', label: 'Quiet Study Room A', title: 'STUDY RM A', sub: 'READING TABLES', kind: 'classroom' },
    backRight: { id: 'r5', label: 'Quiet Study Room B', title: 'STUDY RM B', sub: 'GROUP STUDY', kind: 'classroom' },
  }),
  'yellow-bldg': makeFiveRoomPlan({
    minX: -10.3,
    maxX: 10.3,
    backZ: -3.9,
    frontZ: 2.9,
    hallBackZ: -1.35,
    hallFrontZ: 0.1,
    frontDividersX: [-1.3, 3.8],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 1.25,
    frontLeft: { id: 'r1', label: 'Classroom 101', title: 'ROOM 101', sub: 'LECTURE ROOM', kind: 'classroom' },
    frontCenter: { id: 'r2', label: 'Yellow Bldg Lobby', title: 'MAIN ENTRY', sub: 'YELLOW BUILDING', kind: 'office' },
    frontRight: { id: 'r3', label: 'Classroom 102', title: 'ROOM 102', sub: 'LECTURE ROOM', kind: 'classroom' },
    backLeft: { id: 'r4', label: 'Classroom 103', title: 'ROOM 103', sub: 'SEMINAR CLASS', kind: 'classroom' },
    backRight: { id: 'r5', label: 'Faculty Workroom', title: 'FACULTY RM', sub: 'INSTRUCTOR DESKS', kind: 'office' },
  }),
  'student-center': makeFiveRoomPlan({
    minX: -8.6,
    maxX: 8.6,
    backZ: -3.8,
    frontZ: 2.9,
    hallBackZ: -1.3,
    hallFrontZ: 0.15,
    frontDividersX: [-2.6, 2.6],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Student Council Office', title: 'SSC OFFICE', sub: 'STUDENT GOVT', kind: 'office' },
    frontCenter: { id: 'r2', label: 'Student Lounge', title: 'MAIN LOUNGE', sub: 'STUDENT CENTER', kind: 'office' },
    frontRight: { id: 'r3', label: 'Clubs & Orgs Room', title: 'ORGS ROOM', sub: 'CAMPUS CLUBS', kind: 'classroom' },
    backLeft: { id: 'r4', label: 'Activity & Study Hall', title: 'STUDY HALL', sub: 'GROUP WORK', kind: 'classroom' },
    backRight: { id: 'r5', label: 'Supply & Locker Room', title: 'SUPPLY RM', sub: 'EVENTS GEAR', kind: 'storage' },
  }),
  sciencelab: makeFiveRoomPlan({
    minX: -8.2,
    maxX: 8.2,
    backZ: -4.05,
    frontZ: 3.15,
    hallBackZ: -1.3,
    hallFrontZ: 0.2,
    frontDividersX: [-2.4, 2.4],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Chemistry Lab', title: 'CHEMISTRY', sub: 'WET LAB BENCHES', kind: 'lab' },
    frontCenter: { id: 'r2', label: 'Science Lab Reception', title: 'LAB OFFICE', sub: 'SAFETY & LOGBOOK', kind: 'office' },
    frontRight: { id: 'r3', label: 'Biology Lab', title: 'BIOLOGY LAB', sub: 'MICROSCOPY', kind: 'lab' },
    backLeft: { id: 'r4', label: 'Physics Lab', title: 'PHYSICS LAB', sub: 'OPTICS & MECHANICS', kind: 'lab' },
    backRight: { id: 'r5', label: 'Apparatus & Stockroom', title: 'STOCKROOM', sub: 'REAGENTS & GLASSWARE', kind: 'storage' },
  }),
  registrar: makeFiveRoomPlan({
    minX: -11.8,
    maxX: 11.8,
    backZ: -4.0,
    frontZ: 3.0,
    hallBackZ: -1.3,
    hallFrontZ: 0.2,
    frontDividersX: [-2.8, 2.8],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Admissions & Enrollment', title: 'ADMISSIONS', sub: 'ENROLLMENT COUNTER', kind: 'office' },
    frontCenter: { id: 'r2', label: 'Transactions Lobby', title: 'TRANSACTIONS', sub: 'STUDENT QUEUE', kind: 'office' },
    frontRight: { id: 'r3', label: 'Assessment & Windows', title: 'ASSESSMENT', sub: 'CLEARANCE & FEES', kind: 'office' },
    backLeft: { id: 'r4', label: 'Student Records Vault', title: 'RECORDS VAULT', sub: 'TRANSCRIPTS & FILES', kind: 'storage' },
    backRight: { id: 'r5', label: 'University Registrar', title: 'REGISTRAR', sub: 'CHIEF REGISTRAR', kind: 'office' },
  }),
  'blue-bldg': makeFiveRoomPlan({
    minX: -10.3,
    maxX: 10.3,
    backZ: -4.05,
    frontZ: 3.15,
    hallBackZ: -1.3,
    hallFrontZ: 0.2,
    frontDividersX: [-2.6, 2.6],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Lecture Room A', title: 'ROOM A', sub: 'GEN-ED LECTURE', kind: 'classroom' },
    frontCenter: { id: 'r2', label: 'Blue Bldg Lobby', title: 'MAIN LOBBY', sub: 'BLUE BUILDING', kind: 'office' },
    frontRight: { id: 'r3', label: 'Lecture Room B', title: 'ROOM B', sub: 'GEN-ED LECTURE', kind: 'classroom' },
    backLeft: { id: 'r4', label: 'Seminar Hall', title: 'SEMINAR RM', sub: 'AUDIO-VISUAL CLASS', kind: 'classroom' },
    backRight: { id: 'r5', label: 'Department Office', title: 'DEPT OFFICE', sub: 'FACULTY & ADMIN', kind: 'office' },
  }),
  annex: makeFiveRoomPlan({
    minX: -11.3,
    maxX: 11.1,
    backZ: -4.1,
    frontZ: 2.5,
    hallBackZ: -1.5,
    hallFrontZ: -0.05,
    frontDividersX: [-0.4, 4.6],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 2.05,
    frontLeft: { id: 'r1', label: 'Lecture Room 1', title: 'LECTURE RM 1', sub: 'ANNEX WEST WING', kind: 'classroom' },
    frontCenter: { id: 'r2', label: 'Annex Lobby (Rm 2)', title: 'ANNEX LOBBY', sub: 'LECTURE RM 2 ENTRY', kind: 'office' },
    frontRight: { id: 'r3', label: 'Lecture Room 3', title: 'LECTURE RM 3', sub: 'ANNEX EAST WING', kind: 'classroom' },
    backLeft: { id: 'r4', label: 'Tutorial & Study Hall', title: 'STUDY HALL', sub: 'GROUP LEARNING', kind: 'classroom' },
    backRight: { id: 'r5', label: 'Annex Faculty Office', title: 'FACULTY RM', sub: 'INSTRUCTOR OFFICE', kind: 'office' },
  }),
  abe: makeFiveRoomPlan({
    minX: -9.3,
    maxX: 9.3,
    backZ: -3.95,
    frontZ: 3.05,
    hallBackZ: -1.3,
    hallFrontZ: 0.15,
    frontDividersX: [-2.5, 2.5],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Hydraulics Lab', title: 'HYDRAULICS', sub: 'IRRIGATION SYSTEMS', kind: 'lab' },
    frontCenter: { id: 'r2', label: 'ABE Main Lobby', title: 'ABE LOBBY', sub: 'BIOSYSTEMS ENG.', kind: 'office' },
    frontRight: { id: 'r3', label: 'Farm Machinery Lab', title: 'FARM POWER', sub: 'AGRI MACHINERY', kind: 'lab' },
    backLeft: { id: 'r4', label: 'Surveying & CAD Room', title: 'ABE CAD RM', sub: 'FARM STRUCTURES', kind: 'classroom' },
    backRight: { id: 'r5', label: 'ABE Faculty Office', title: 'ABE FACULTY', sub: 'DEPARTMENT HEAD', kind: 'office' },
  }),
  hostel: makeFiveRoomPlan({
    minX: -8.3,
    maxX: 8.3,
    backZ: -4.0,
    frontZ: 3.2,
    hallBackZ: -1.3,
    hallFrontZ: 0.2,
    frontDividersX: [-2.4, 2.4],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Guest Suite 101', title: 'SUITE 101', sub: 'DOUBLE BEDROOM', kind: 'dorm' },
    frontCenter: { id: 'r2', label: 'Hostel Front Desk', title: 'FRONT DESK', sub: 'CHECK-IN & LOUNGE', kind: 'office' },
    frontRight: { id: 'r3', label: 'Guest Suite 102', title: 'SUITE 102', sub: 'DOUBLE BEDROOM', kind: 'dorm' },
    backLeft: { id: 'r4', label: 'Guest Dorm 103', title: 'DORM 103', sub: 'VISITOR QUARTERS', kind: 'dorm' },
    backRight: { id: 'r5', label: 'Hostel Dining & Pantry', title: 'DINING RM', sub: 'BREAKFAST NOOK', kind: 'kitchen' },
  }),
  clinic: makeFiveRoomPlan({
    minX: -7.3,
    maxX: 7.3,
    backZ: -3.8,
    frontZ: 3.0,
    hallBackZ: -1.3,
    hallFrontZ: 0.15,
    frontDividersX: [-2.2, 2.2],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Consultation Room', title: 'DOCTOR RM', sub: 'MEDICAL CHECKUP', kind: 'clinic' },
    frontCenter: { id: 'r2', label: 'Triage & Nurse Desk', title: 'TRIAGE DESK', sub: 'CLINIC RECEPTION', kind: 'office' },
    frontRight: { id: 'r3', label: 'Dental Clinic', title: 'DENTAL RM', sub: 'DENTAL CARE', kind: 'clinic' },
    backLeft: { id: 'r4', label: 'Treatment & Ward', title: 'PATIENT WARD', sub: 'OBSERVATION BEDS', kind: 'clinic' },
    backRight: { id: 'r5', label: 'Pharmacy & Records', title: 'PHARMACY', sub: 'MEDICINE DISPENSARY', kind: 'storage' },
  }),
  'graduate-school': makeFiveRoomPlan({
    minX: -9.3,
    maxX: 9.3,
    backZ: -4.0,
    frontZ: 3.2,
    hallBackZ: -1.3,
    hallFrontZ: 0.2,
    frontDividersX: [-2.5, 2.5],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Thesis Defense Room', title: 'DEFENSE RM', sub: 'PANEL CONFERENCE', kind: 'classroom' },
    frontCenter: { id: 'r2', label: 'Grad School Lobby', title: 'GRAD LOBBY', sub: 'ADVANCED STUDIES', kind: 'office' },
    frontRight: { id: 'r3', label: 'Grad Dean Office', title: 'DEAN OFFICE', sub: 'GRADUATE ADMIN', kind: 'office' },
    backLeft: { id: 'r4', label: 'Seminar Hall A', title: 'SEMINAR A', sub: 'MASTERS & PHD', kind: 'classroom' },
    backRight: { id: 'r5', label: 'Research Library', title: 'RESEARCH LIB', sub: 'THESES ARCHIVE', kind: 'library' },
  }),
  nstp: makeFiveRoomPlan({
    minX: -7.7,
    maxX: 7.7,
    backZ: -3.7,
    frontZ: 2.9,
    hallBackZ: -1.25,
    hallFrontZ: 0.15,
    frontDividersX: [-2.4, 2.4],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'ROTC HQ', title: 'ROTC HQ', sub: 'CADET TRAINING', kind: 'office' },
    frontCenter: { id: 'r2', label: 'NSTP Command Lobby', title: 'NSTP OFFICE', sub: 'CWTS & LTS DESK', kind: 'office' },
    frontRight: { id: 'r3', label: 'DRRM Training Room', title: 'DRRM ROOM', sub: 'FIRST AID & RESCUE', kind: 'clinic' },
    backLeft: { id: 'r4', label: 'Civic Lecture Room', title: 'CWTS HALL', sub: 'CIVIC WELFARE', kind: 'classroom' },
    backRight: { id: 'r5', label: 'Gear & Supply Room', title: 'ARMORY/GEAR', sub: 'DRILL EQUIPMENT', kind: 'storage' },
  }),
  'classroom-south': makeFiveRoomPlan({
    minX: -6.9,
    maxX: 6.9,
    backZ: -3.45,
    frontZ: 2.75,
    hallBackZ: -1.2,
    hallFrontZ: 0.1,
    frontDividersX: [-2.2, 2.2],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Room G-101', title: 'RM G-101', sub: 'FIRST YEAR CLASS', kind: 'classroom' },
    frontCenter: { id: 'r2', label: 'Classroom Hallway', title: 'ENTRY HALL', sub: 'GATE WEST WING', kind: 'office' },
    frontRight: { id: 'r3', label: 'Room G-102', title: 'RM G-102', sub: 'LECTURE ROOM', kind: 'classroom' },
    backLeft: { id: 'r4', label: 'Room G-103', title: 'RM G-103', sub: 'GEN-ED LECTURE', kind: 'classroom' },
    backRight: { id: 'r5', label: 'Faculty Nook', title: 'FACULTY RM', sub: 'CLASSROOM ANNEX', kind: 'office' },
  }),
  'classroom-row': makeFiveRoomPlan({
    minX: -10.6,
    maxX: 10.6,
    backZ: -3.8,
    frontZ: 2.9,
    hallBackZ: -1.3,
    hallFrontZ: 0.15,
    frontDividersX: [-3.4, 3.4],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Classroom A', title: 'CLASSROOM A', sub: 'LECTURE BLOCK', kind: 'classroom' },
    frontCenter: { id: 'r2', label: 'Center Corridor', title: 'CORRIDOR', sub: 'CLASSROOM ROW', kind: 'office' },
    frontRight: { id: 'r3', label: 'Classroom B', title: 'CLASSROOM B', sub: 'LECTURE BLOCK', kind: 'classroom' },
    backLeft: { id: 'r4', label: 'Classroom C', title: 'CLASSROOM C', sub: 'SEMINAR CLASS', kind: 'classroom' },
    backRight: { id: 'r5', label: 'Classroom D', title: 'CLASSROOM D', sub: 'SEMINAR CLASS', kind: 'classroom' },
  }),
  'classroom-2f': makeFiveRoomPlan({
    minX: -8.2,
    maxX: 8.2,
    backZ: -3.8,
    frontZ: 2.9,
    hallBackZ: -1.3,
    hallFrontZ: 0.15,
    frontDividersX: [-2.4, 2.4],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Room N-101', title: 'RM N-101', sub: 'BRIDGE LECTURE', kind: 'classroom' },
    frontCenter: { id: 'r2', label: 'Staircase Lobby', title: 'LOBBY', sub: '2F CLASSROOM BLDG', kind: 'office' },
    frontRight: { id: 'r3', label: 'Room N-102', title: 'RM N-102', sub: 'BRIDGE LECTURE', kind: 'classroom' },
    backLeft: { id: 'r4', label: 'Room N-103', title: 'RM N-103', sub: 'STUDY ROOM', kind: 'classroom' },
    backRight: { id: 'r5', label: 'Room N-104', title: 'RM N-104', sub: 'FACULTY OFFICE', kind: 'office' },
  }),
  'classroom-east': makeFiveRoomPlan({
    minX: -7.2,
    maxX: 7.2,
    backZ: -3.7,
    frontZ: 2.9,
    hallBackZ: -1.25,
    hallFrontZ: 0.15,
    frontDividersX: [-2.3, 2.3],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Room E-101', title: 'RM E-101', sub: 'EAST LECTURE', kind: 'classroom' },
    frontCenter: { id: 'r2', label: 'East Classroom Lobby', title: 'ENTRY HALL', sub: 'EAST WING', kind: 'office' },
    frontRight: { id: 'r3', label: 'Room E-102', title: 'RM E-102', sub: 'EAST LECTURE', kind: 'classroom' },
    backLeft: { id: 'r4', label: 'Room E-103', title: 'RM E-103', sub: 'WORKSHOP CLASS', kind: 'classroom' },
    backRight: { id: 'r5', label: 'Room E-104', title: 'RM E-104', sub: 'FACULTY ROOM', kind: 'office' },
  }),
  'classroom-educ': makeFiveRoomPlan({
    minX: -7.7,
    maxX: 7.7,
    backZ: -3.9,
    frontZ: 3.0,
    hallBackZ: -1.3,
    hallFrontZ: 0.15,
    frontDividersX: [-2.4, 2.4],
    backDividerX: 0,
    entryPos: 'center',
    entryDoorX: 0,
    frontLeft: { id: 'r1', label: 'Educ Room 1', title: 'EDUC RM 1', sub: 'PEDAGOGY LAB', kind: 'classroom' },
    frontCenter: { id: 'r2', label: 'Educ Classroom Lobby', title: 'CLASSROOM HALL', sub: 'NORTH CLASSROOM', kind: 'office' },
    frontRight: { id: 'r3', label: 'Educ Room 2', title: 'EDUC RM 2', sub: 'DEMO TEACHING', kind: 'classroom' },
    backLeft: { id: 'r4', label: 'Educ Room 3', title: 'EDUC RM 3', sub: 'CURRICULUM LAB', kind: 'classroom' },
    backRight: { id: 'r5', label: 'Micro-Teaching Room', title: 'MICRO-TEACH', sub: 'OBSERVATION ROOM', kind: 'classroom' },
  }),
};

export const COMPUTER_LAB_LAYOUT = {
  minX: -13.8,
  maxX: 13.8,
  backZ: -6.5,
  frontZ: 4.1,
  verandaZ: 6.2,
  hallBackZ: -1.2,
  hallFrontZ: 0.5,
  officeMinX: -4.6,
  officeMaxX: 4.6,
  backMidX: 0.0,
  doors: {
    mainX: 0.0,
    mainW: 2.5,
    officeRearX: 0.0,
    officeRearW: 2.2,
    lab1X: -9.2,
    lab2X: 9.2,
    frontLabW: 2.0,
    lab3X: -6.9,
    lab4X: 6.9,
    backLabW: 2.2,
  },
} as const;

export const GYMNASIUM_LAYOUT = {
  minX: -13.4,
  maxX: 13.4,
  backZ: -6.0,
  frontZ: 5.2,
  doorW: 3.4,
} as const;

export interface TwoStoryStairSpec {
  cyBase1: number;
  wallH1: number;
  cyBase2: number;
  wallH2: number;
  stairMinX: number;
  stairMaxX: number;
  stairMinZ: number;
  stairMaxZ: number;
}

const TWO_STORY_HEIGHTS: Partial<
  Record<ExtraCampusBuildingKey, { cyBase1: number; wallH1: number; wallH2: number }>
> = {
  ccit: { cyBase1: 0.22, wallH1: 2.95, wallH2: 2.85 },
  'yellow-bldg': { cyBase1: 0.22, wallH1: 3.0, wallH2: 3.0 },
  'function-hall': { cyBase1: 0.24, wallH1: 3.2, wallH2: 2.9 },
  cit: { cyBase1: 0.22, wallH1: 3.0, wallH2: 3.0 },
  sciencelab: { cyBase1: 0.22, wallH1: 3.0, wallH2: 3.0 },
  'blue-bldg': { cyBase1: 0.24, wallH1: 2.95, wallH2: 2.95 },
  abe: { cyBase1: 0.24, wallH1: 3.2, wallH2: 2.85 },
  'old-library': { cyBase1: 0.22, wallH1: 3.1, wallH2: 2.85 },
  'classroom-2f': { cyBase1: 0.22, wallH1: 3.0, wallH2: 2.85 },
  hostel: { cyBase1: 0.22, wallH1: 2.95, wallH2: 2.95 },
  'graduate-school': { cyBase1: 0.24, wallH1: 3.1, wallH2: 3.0 },
};

export function getTwoStoryStairSpec(lot: ExtraCampusLotSpec): TwoStoryStairSpec | null {
  if (lot.floors !== 2 || lot.openAir || lot.key === 'computer-lab' || lot.key === 'gymnasium') return null;
  const plan = FIVE_ROOM_BUILDING_PLANS[lot.key as FiveRoomExtraKey];
  const dims = TWO_STORY_HEIGHTS[lot.key];
  if (!plan || !dims) return null;
  const r5DoorX = plan.rooms[4]?.doorX ?? plan.backDividerX + 4.0;
  const stairMinX = plan.backDividerX + 0.9;
  const stairMaxX = Math.max(plan.backDividerX + 3.1, Math.min(plan.backDividerX + 3.55, r5DoorX - 0.48));
  return {
    cyBase1: dims.cyBase1,
    wallH1: dims.wallH1,
    cyBase2: Number((dims.cyBase1 + dims.wallH1).toFixed(3)),
    wallH2: dims.wallH2,
    stairMinX,
    stairMaxX,
    stairMinZ: plan.backZ + 0.2,
    stairMaxZ: plan.backZ + 1.1,
  };
}

export interface SchoolCabinetLocalSpec {
  id: string;
  floor: FloorIndex;
  yBase: number;
  roomLabel: string;
  label: string;
  lx: number;
  lz: number;
  faceDirX: 1 | -1;
  steel?: boolean;
}

export function getSchoolCabinetsForLot(lot: ExtraCampusLotSpec): SchoolCabinetLocalSpec[] {
  if (lot.openAir) return [];
  if (lot.key === 'computer-lab') {
    return [
      {
        id: 'comlab-office-cab',
        floor: 0,
        yBase: 0.22,
        roomLabel: 'Computer Lab · Front Office',
        label: 'Steel Server Cabinet',
        lx: 4.1,
        lz: 1.45,
        faceDirX: -1,
        steel: true,
      },
      {
        id: 'comlab-lab3-cab',
        floor: 0,
        yBase: 0.22,
        roomLabel: 'Computer Lab · Room 3 (Computers)',
        label: 'Lab Locker Cabinet',
        lx: -0.52,
        lz: -3.92,
        faceDirX: -1,
        steel: true,
      },
      {
        id: 'comlab-lab4-cab',
        floor: 0,
        yBase: 0.22,
        roomLabel: 'Computer Lab · Room 4 (Computers)',
        label: 'Lab Locker Cabinet',
        lx: 0.52,
        lz: -3.92,
        faceDirX: 1,
        steel: true,
      },
    ];
  }

  if (lot.key === 'gymnasium') {
    return [
      {
        id: 'gym-cab-w',
        floor: 0,
        yBase: 0.22,
        roomLabel: 'DEBESMSCAT Gymnasium · Main Court',
        label: 'Sports Gear Locker',
        lx: -12.6,
        lz: 2.6,
        faceDirX: 1,
        steel: true,
      },
      {
        id: 'gym-cab-e',
        floor: 0,
        yBase: 0.22,
        roomLabel: 'DEBESMSCAT Gymnasium · Main Court',
        label: 'Sports Gear Locker',
        lx: 12.6,
        lz: -2.6,
        faceDirX: -1,
        steel: true,
      },
      {
        id: 'gym-cab-nw',
        floor: 0,
        yBase: 0.22,
        roomLabel: 'DEBESMSCAT Gymnasium · Main Court',
        label: 'Sports Gear Locker',
        lx: -12.6,
        lz: -2.6,
        faceDirX: 1,
        steel: true,
      },
    ];
  }

  const plan = FIVE_ROOM_BUILDING_PLANS[lot.key as FiveRoomExtraKey];
  if (!plan) return [];
  const stairSpec = getTwoStoryStairSpec(lot);
  const y1 = stairSpec ? stairSpec.cyBase1 : 0.22;
  const cabs: SchoolCabinetLocalSpec[] = [];
  const r1 = plan.rooms[0];
  const r3 = plan.rooms[2];
  const r4 = plan.rooms[3];
  const r5 = plan.rooms[4];

  const pushCabinetsForFloor = (floor: FloorIndex, yBase: number) => {
    const tag = floor === 1 ? '2f-' : '';
    const roomPrefix = floor === 1 ? '2F ' : '';
    if (r4) {
      cabs.push({
        id: `${lot.key}-${tag}${r4.id}-cab`,
        floor,
        yBase,
        roomLabel: `${lot.label} · ${roomPrefix}${r4.label}`,
        label: 'School Locker Cabinet',
        lx: r4.minX + 0.5,
        lz: (r4.minZ + r4.maxZ) * 0.5 + 0.16,
        faceDirX: 1,
        steel: r4.kind === 'lab' || r4.kind === 'clinic' || r4.kind === 'storage',
      });
    }
    if (r5) {
      cabs.push({
        id: `${lot.key}-${tag}${r5.id}-cab`,
        floor,
        yBase,
        roomLabel: `${lot.label} · ${roomPrefix}${r5.label}`,
        label: 'School Locker Cabinet',
        lx: r5.maxX - 0.5,
        lz: stairSpec ? r5.maxZ - 0.62 : (r5.minZ + r5.maxZ) * 0.5 + 0.16,
        faceDirX: -1,
        steel: r5.kind === 'lab' || r5.kind === 'clinic' || r5.kind === 'storage',
      });
    }
    if (r1 && r1.wallEdge !== 'front-entry') {
      cabs.push({
        id: `${lot.key}-${tag}${r1.id}-cab`,
        floor,
        yBase,
        roomLabel: `${lot.label} · ${roomPrefix}${r1.label}`,
        label: 'Tall Storage Cabinet',
        lx: r1.minX + 0.5,
        lz: (r1.minZ + r1.maxZ) * 0.5 - 0.1,
        faceDirX: 1,
        steel: r1.kind === 'lab' || r1.kind === 'clinic' || r1.kind === 'kitchen',
      });
    } else if (r3 && r3.wallEdge !== 'front-entry') {
      cabs.push({
        id: `${lot.key}-${tag}${r3.id}-cab`,
        floor,
        yBase,
        roomLabel: `${lot.label} · ${roomPrefix}${r3.label}`,
        label: 'Tall Storage Cabinet',
        lx: r3.maxX - 0.5,
        lz: (r3.minZ + r3.maxZ) * 0.5 - 0.1,
        faceDirX: -1,
        steel: r3.kind === 'lab' || r3.kind === 'clinic' || r3.kind === 'kitchen',
      });
    }
  };

  pushCabinetsForFloor(0, y1);
  if (stairSpec) {
    pushCabinetsForFloor(1, stairSpec.cyBase2);
  }
  return cabs;
}

export const CAMPUS_HIDE_CABINETS: InteractableSpec[] = EXTRA_CAMPUS_LOTS.flatMap((lot) =>
  getSchoolCabinetsForLot(lot).map((cab) => {
    const [wx, wz] = localToWorldPoint(lot, cab.lx, cab.lz);
    const [lookX, lookZ] = localToWorldPoint(lot, cab.lx + cab.faceDirX * 2.6, cab.lz);
    const [exitX, exitZ] = localToWorldPoint(lot, cab.lx + cab.faceDirX * 0.92, cab.lz);
    return {
      id: cab.id,
      kind: 'cabinet' as const,
      floor: cab.floor,
      label: cab.label,
      roomLabel: cab.roomLabel,
      position: [wx, cab.yBase + 0.9, wz] as [number, number, number],
      canHide: true,
      hideMode: 'wardrobe' as const,
      hidePosition: [wx, cab.yBase + 1.38, wz] as [number, number, number],
      hideLookTarget: [lookX, cab.yBase + 1.38, lookZ] as [number, number, number],
      exitHidePosition: [exitX, cab.yBase, exitZ] as [number, number, number],
    };
  })
);

function addSegmentedPartitionWall(
  out: BoxCollider[],
  lot: ExtraCampusLotSpec,
  prefix: string,
  z: number,
  minX: number,
  maxX: number,
  openings: { cx: number; w: number }[],
  floor: FloorIndex = 0
) {
  const sorted = [...openings].sort((a, b) => a.cx - b.cx);
  let cursor = minX;
  let idx = 0;
  for (const op of sorted) {
    const gapMin = op.cx - op.w * 0.5;
    const gapMax = op.cx + op.w * 0.5;
    if (gapMin > cursor + 0.1) {
      addLocalBoxCollider(out, lot, `${prefix}-${idx++}`, cursor, gapMin, z - 0.14, z + 0.14, floor);
    }
    cursor = Math.max(cursor, gapMax);
  }
  if (maxX > cursor + 0.1) {
    addLocalBoxCollider(out, lot, `${prefix}-${idx++}`, cursor, maxX, z - 0.14, z + 0.14, floor);
  }
}

export function buildExtraBuildingColliders(): BoxCollider[] {
  const c: BoxCollider[] = [];
  for (const lot of EXTRA_CAMPUS_LOTS) {
    const hw = lot.width * 0.5;
    const hd = lot.depth * 0.5;

    if (lot.openAir) {
      if (lot.key === 'bcourt-bleacher') {
        addLocalBoxCollider(c, lot, 'bleacher-w', -8.0, -1.4, 7.2, 9.8);
        addLocalBoxCollider(c, lot, 'bleacher-e', 1.4, 8.0, 7.2, 9.8);
      }
      continue;
    }

    if (lot.key === 'gymnasium') {
      const gm = GYMNASIUM_LAYOUT;
      addSegmentedPartitionWall(c, lot, 'back', gm.backZ, gm.minX, gm.maxX, [{ cx: 0, w: gm.doorW }]);
      addSegmentedPartitionWall(c, lot, 'front', gm.frontZ, gm.minX, gm.maxX, [{ cx: 0, w: gm.doorW }]);
      addLocalBoxCollider(c, lot, 'west', gm.minX - 0.18, gm.minX + 0.18, gm.backZ, gm.frontZ);
      addLocalBoxCollider(c, lot, 'east', gm.maxX - 0.18, gm.maxX + 0.18, gm.backZ, gm.frontZ);
      addLocalBoxCollider(c, lot, 'bleacher-n', -8.2, 8.2, gm.backZ + 0.4, gm.backZ + 1.55);
      addLocalBoxCollider(c, lot, 'bleacher-s-w', -9.2, -3.2, gm.frontZ - 1.55, gm.frontZ - 0.4);
      addLocalBoxCollider(c, lot, 'bleacher-s-e', 3.2, 9.2, gm.frontZ - 1.55, gm.frontZ - 0.4);
      for (const cab of getSchoolCabinetsForLot(lot)) {
        addLocalBoxCollider(c, lot, cab.id, cab.lx - 0.27, cab.lx + 0.27, cab.lz - 0.44, cab.lz + 0.44);
      }
      continue;
    }

    if (lot.key === 'computer-lab') {
      const cl = COMPUTER_LAB_LAYOUT;
      addLocalBoxCollider(c, lot, 'back', cl.minX, cl.maxX, cl.backZ - 0.18, cl.backZ + 0.18);
      addLocalBoxCollider(c, lot, 'west', cl.minX - 0.18, cl.minX + 0.18, cl.backZ, cl.frontZ);
      addLocalBoxCollider(c, lot, 'east', cl.maxX - 0.18, cl.maxX + 0.18, cl.backZ, cl.frontZ);
      addSegmentedPartitionWall(c, lot, 'front', cl.frontZ, cl.minX, cl.maxX, [
        { cx: cl.doors.mainX, w: cl.doors.mainW },
      ]);

      addSegmentedPartitionWall(c, lot, 'hall-front', cl.hallFrontZ, cl.minX, cl.maxX, [
        { cx: cl.doors.lab1X, w: cl.doors.frontLabW },
        { cx: cl.doors.officeRearX, w: cl.doors.officeRearW },
        { cx: cl.doors.lab2X, w: cl.doors.frontLabW },
      ]);
      addSegmentedPartitionWall(c, lot, 'hall-back', cl.hallBackZ, cl.minX, cl.maxX, [
        { cx: cl.doors.lab3X, w: cl.doors.backLabW },
        { cx: cl.doors.lab4X, w: cl.doors.backLabW },
      ]);

      addLocalBoxCollider(c, lot, 'div-office-w', cl.officeMinX - 0.14, cl.officeMinX + 0.14, cl.hallFrontZ, cl.frontZ);
      addLocalBoxCollider(c, lot, 'div-office-e', cl.officeMaxX - 0.14, cl.officeMaxX + 0.14, cl.hallFrontZ, cl.frontZ);
      addLocalBoxCollider(c, lot, 'div-back-mid', cl.backMidX - 0.14, cl.backMidX + 0.14, cl.backZ, cl.hallBackZ);

      addLocalBoxCollider(c, lot, 'office-desk-w', -3.9, -1.8, 1.8, 2.8);
      addLocalBoxCollider(c, lot, 'office-desk-e', 1.8, 3.9, 1.8, 2.8);

      addLocalBoxCollider(c, lot, 'lab1-desk-w', -13.3, -12.1, 1.0, 3.6);
      addLocalBoxCollider(c, lot, 'lab1-desk-e', -6.3, -5.1, 1.0, 3.6);
      addLocalBoxCollider(c, lot, 'lab2-desk-w', 5.1, 6.3, 1.0, 3.6);
      addLocalBoxCollider(c, lot, 'lab2-desk-e', 12.1, 13.3, 1.0, 3.6);

      for (const zBank of [-2.9, -4.95]) {
        addLocalBoxCollider(c, lot, `lab3-w-${zBank}`, -12.9, -8.3, zBank - 0.38, zBank + 0.38);
        addLocalBoxCollider(c, lot, `lab3-e-${zBank}`, -5.5, -0.9, zBank - 0.38, zBank + 0.38);
        addLocalBoxCollider(c, lot, `lab4-w-${zBank}`, 0.9, 5.5, zBank - 0.38, zBank + 0.38);
        addLocalBoxCollider(c, lot, `lab4-e-${zBank}`, 8.3, 12.9, zBank - 0.38, zBank + 0.38);
      }
      for (const cab of getSchoolCabinetsForLot(lot)) {
        addLocalBoxCollider(c, lot, cab.id, cab.lx - 0.27, cab.lx + 0.27, cab.lz - 0.44, cab.lz + 0.44);
      }
      continue;
    }

    const plan = FIVE_ROOM_BUILDING_PLANS[lot.key as FiveRoomExtraKey];
    const stairSpec = getTwoStoryStairSpec(lot);
    const doorHalf = 1.15;

    const addFiveRoomLevelColliders = (floor: FloorIndex) => {
      const fTag = floor === 1 ? '2f-' : '';
      addLocalBoxCollider(c, lot, `${fTag}back`, plan.minX, plan.maxX, plan.backZ - 0.18, plan.backZ + 0.18, floor);
      addLocalBoxCollider(c, lot, `${fTag}west`, plan.minX - 0.18, plan.minX + 0.18, plan.backZ, plan.frontZ, floor);
      addLocalBoxCollider(c, lot, `${fTag}east`, plan.maxX - 0.18, plan.maxX + 0.18, plan.backZ, plan.frontZ, floor);
      if (floor === 0) {
        addSegmentedPartitionWall(
          c,
          lot,
          `${fTag}front`,
          plan.frontZ,
          plan.minX,
          plan.maxX,
          [{ cx: lot.doorX, w: doorHalf * 2 }],
          floor
        );
      } else {
        // 2F enclosed front wall with windows (prevents falling out onto front ground!)
        addLocalBoxCollider(c, lot, `${fTag}front`, plan.minX, plan.maxX, plan.frontZ - 0.18, plan.frontZ + 0.18, floor);
      }

      const frontOpenings = plan.rooms.slice(0, 3).map((r) => ({ cx: r.doorX, w: r.doorW }));
      const backOpenings = plan.rooms.slice(3, 5).map((r) => ({ cx: r.doorX, w: r.doorW }));
      addSegmentedPartitionWall(c, lot, `${fTag}hall-front`, plan.hallFrontZ, plan.minX, plan.maxX, frontOpenings, floor);
      addSegmentedPartitionWall(c, lot, `${fTag}hall-back`, plan.hallBackZ, plan.minX, plan.maxX, backOpenings, floor);

      addLocalBoxCollider(
        c,
        lot,
        `${fTag}div-front-0`,
        plan.frontDividersX[0] - 0.12,
        plan.frontDividersX[0] + 0.12,
        plan.hallFrontZ,
        plan.frontZ,
        floor
      );
      addLocalBoxCollider(
        c,
        lot,
        `${fTag}div-front-1`,
        plan.frontDividersX[1] - 0.12,
        plan.frontDividersX[1] + 0.12,
        plan.hallFrontZ,
        plan.frontZ,
        floor
      );
      addLocalBoxCollider(
        c,
        lot,
        `${fTag}div-back-0`,
        plan.backDividerX - 0.12,
        plan.backDividerX + 0.12,
        plan.backZ,
        plan.hallBackZ,
        floor
      );

      for (const r of plan.rooms) {
        const rw = r.maxX - r.minX;
        const rcx = (r.minX + r.maxX) * 0.5;
        if (r.wallEdge === 'front-entry') {
          const deskW = Math.min(1.4, Math.max(0.95, rw * 0.28));
          addLocalBoxCollider(c, lot, `${fTag}${r.id}-desk`, r.minX + 0.35, r.minX + 0.35 + deskW, r.minZ + 0.65, r.minZ + 1.35, floor);
        } else if (r.wallEdge === 'front-to-hall') {
          const itemW = Math.min(2.6, rw * 0.44);
          addLocalBoxCollider(c, lot, `${fTag}${r.id}-furn`, rcx - itemW * 0.5, rcx + itemW * 0.5, r.maxZ - 0.9, r.maxZ - 0.25, floor);
        } else {
          const wingW = Math.min(2.4, rw * 0.28);
          if (!(stairSpec && r.id === 'r5')) {
            addLocalBoxCollider(c, lot, `${fTag}${r.id}-furn-w`, r.minX + 0.45, r.minX + 0.45 + wingW, r.minZ + 0.25, r.minZ + 0.95, floor);
          }
          addLocalBoxCollider(c, lot, `${fTag}${r.id}-furn-e`, r.maxX - 0.45 - wingW, r.maxX - 0.45, r.minZ + 0.25, r.minZ + 0.95, floor);
        }
      }
    };

    addFiveRoomLevelColliders(0);
    if (stairSpec) {
      addFiveRoomLevelColliders(1);
      // 1F stair south handrail + east under-stair wall keep player entering cleanly from West stair foot
      addLocalBoxCollider(
        c,
        lot,
        'stair-rail-s',
        stairSpec.stairMinX,
        stairSpec.stairMaxX + 0.1,
        stairSpec.stairMaxZ - 0.04,
        stairSpec.stairMaxZ + 0.1,
        0
      );
      addLocalBoxCollider(
        c,
        lot,
        'stair-under-east',
        stairSpec.stairMaxX - 0.14,
        stairSpec.stairMaxX + 0.1,
        stairSpec.stairMinZ,
        stairSpec.stairMaxZ + 0.08,
        0
      );
      // 2F stairwell opening guardrails on South & West (East top landing at stairMaxX is open!)
      addLocalBoxCollider(
        c,
        lot,
        '2f-stair-rail-s',
        stairSpec.stairMinX - 0.1,
        stairSpec.stairMaxX + 0.08,
        stairSpec.stairMaxZ - 0.04,
        stairSpec.stairMaxZ + 0.1,
        1
      );
      addLocalBoxCollider(
        c,
        lot,
        '2f-stair-rail-w',
        stairSpec.stairMinX - 0.14,
        stairSpec.stairMinX + 0.02,
        stairSpec.stairMinZ,
        stairSpec.stairMaxZ + 0.08,
        1
      );
    }

    for (const cab of getSchoolCabinetsForLot(lot)) {
      addLocalBoxCollider(c, lot, cab.id, cab.lx - 0.27, cab.lx + 0.27, cab.lz - 0.44, cab.lz + 0.44, cab.floor);
    }
  }
  return c;
}

export function getExtraBuildingLabelAt(x: number, z: number, floor: FloorIndex = 0): string | null {
  for (const lot of EXTRA_CAMPUS_LOTS) {
    const [lx, lz] = worldToLocalPoint(lot, x, z);
    const hw = lot.width * 0.5 + 1.5;
    const hd = lot.depth * 0.5 + 2.5;
    if (Math.abs(lx) <= hw && Math.abs(lz) <= hd) {
      if (lot.key === 'computer-lab') {
        const cl = COMPUTER_LAB_LAYOUT;
        if (lx >= cl.minX && lx <= cl.maxX && lz >= cl.backZ && lz <= cl.frontZ) {
          if (lz >= cl.hallFrontZ) {
            if (lx < cl.officeMinX) return 'Computer Lab · Room 1 (Computers)';
            if (lx > cl.officeMaxX) return 'Computer Lab · Room 2 (Computers)';
            return 'Computer Lab · Front Office';
          }
          if (lz >= cl.hallBackZ) {
            return 'Computer Lab · Interior Hallway';
          }
          return lx < cl.backMidX
            ? 'Computer Lab · Room 3 (Computers)'
            : 'Computer Lab · Room 4 (Computers)';
        }
        if (Math.abs(lx) <= lot.width * 0.5 && lz > cl.frontZ && lz <= lot.depth * 0.5) {
          return 'Computer Lab · Front Veranda';
        }
        return 'Computer Lab · Approach';
      }
      if (lot.key === 'gymnasium') {
        const gm = GYMNASIUM_LAYOUT;
        if (lx >= gm.minX && lx <= gm.maxX && lz >= gm.backZ && lz <= gm.frontZ) {
          return 'DEBESMSCAT Gymnasium · Main Court';
        }
        return 'DEBESMSCAT Gymnasium · Entrance';
      }
      if (lot.openAir) {
        if (Math.abs(lx) <= lot.width * 0.5 && Math.abs(lz) <= lot.depth * 0.5) {
          return `${lot.label} · Grounds`;
        }
        return `${lot.label} · Approach`;
      }
      const plan = FIVE_ROOM_BUILDING_PLANS[lot.key as FiveRoomExtraKey];
      const floorPrefix = lot.floors === 2 && floor === 1 ? '2F ' : '';
      if (lx >= plan.minX && lx <= plan.maxX && lz >= plan.backZ && lz <= plan.frontZ) {
        if (lz > plan.hallBackZ && lz < plan.hallFrontZ) {
          return `${lot.label} · ${floorPrefix}Interior Hallway`;
        }
        const matched = plan.rooms.find(
          (r) => lx >= r.minX && lx <= r.maxX && lz >= r.minZ && lz <= r.maxZ
        );
        if (matched) {
          return `${lot.label} · ${floorPrefix}${matched.label}`;
        }
        return `${lot.label} · ${floorPrefix}Interior Hall`;
      }
      return `${lot.label} · Front Approach`;
    }
  }
  return null;
}

export type ExtraSurfaceTarget = 'side-table' | 'front-desk' | 'wing-counter';

export function getExtraBuildingSurfaceSpot(
  buildingKey: FiveRoomExtraKey,
  roomIndex: 0 | 1 | 2 | 3 | 4,
  floor: FloorIndex,
  target: ExtraSurfaceTarget = 'side-table',
  zBias = 0.22
): [number, number, number] {
  const lot = EXTRA_CAMPUS_LOTS.find((l) => l.key === buildingKey)!;
  const plan = FIVE_ROOM_BUILDING_PLANS[buildingKey];
  const room = plan.rooms[roomIndex];
  const stairSpec = getTwoStoryStairSpec(lot);
  const yBase = floor === 1 && stairSpec ? stairSpec.cyBase2 : stairSpec ? stairSpec.cyBase1 : 0.22;

  let lx = (room.minX + room.maxX) * 0.5;
  let lz = (room.minZ + room.maxZ) * 0.5;
  let surfaceOffset = 0.75;

  if (target === 'front-desk') {
    const rw = room.maxX - room.minX;
    const deskW = Math.min(1.4, Math.max(0.95, rw * 0.28));
    const dcx = room.minX + 0.35 + deskW * 0.5;
    const dcz = room.minZ + 1.0;
    lx = dcx + deskW * 0.3;
    lz = dcz + 0.16;
    surfaceOffset = 0.88;
  } else if (target === 'wing-counter') {
    const rw = room.maxX - room.minX;
    const wingW = Math.min(2.4, rw * 0.28);
    const cx = room.maxX - 0.45 - wingW * 0.5;
    const cz = room.minZ + 0.6;
    lx = room.kind === 'kitchen' ? cx : cx + wingW * 0.28;
    lz = cz + 0.16;
    surfaceOffset = room.kind === 'kitchen' ? 0.9 : room.kind === 'classroom' ? 0.75 : 0.775;
  } else {
    const rcz = (room.minZ + room.maxZ) * 0.5;
    if (room.wallEdge === 'front-to-hall') {
      const tableOnEast = room.id === 'r1';
      lx = tableOnEast ? room.maxX - 0.44 : room.minX + 0.44;
      lz = rcz - 0.15 + zBias;
    } else {
      const tableOnEast = room.id === 'r4';
      lx = tableOnEast ? room.maxX - 0.46 : room.minX + 0.46;
      lz = rcz + 0.22 + zBias;
    }
    surfaceOffset = 0.75;
  }

  const [wx, wz] = localToWorldPoint(lot, lx, lz);
  return [Number(wx.toFixed(2)), Number((yBase + surfaceOffset).toFixed(2)), Number(wz.toFixed(2))];
}

export function getComlabSurfaceSpot(
  lx: number,
  lz: number,
  surfaceY = 0.99
): [number, number, number] {
  const lot = EXTRA_CAMPUS_LOTS.find((l) => l.key === 'computer-lab')!;
  const [wx, wz] = localToWorldPoint(lot, lx, lz);
  return [Number(wx.toFixed(2)), Number(surfaceY.toFixed(2)), Number(wz.toFixed(2))];
}

