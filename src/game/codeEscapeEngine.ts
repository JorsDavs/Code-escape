import {
  CAMPUS_LOCKED_DOOR_SPECS,
  CAMPUS_LOT_TRANSFORMS,
  CAMPUS_ROAD_BOUNDS,
  CampusBuildingKey,
  LockedBuildingDoorSpec,
} from '../campus/campusLayout';
import {
  EXTRA_CAMPUS_LOTS,
  FIVE_ROOM_BUILDING_PLANS,
  FiveRoomExtraKey,
  getComlabSurfaceSpot,
  getExtraBuildingSurfaceSpot,
  getTwoStoryStairSpec,
  localToWorldPoint,
} from '../campusBuildings/campusBuildingLayout';
import { FloorIndex } from '../house/layout';
import { CodeTestCase, ProgrammingLanguage } from './codeEvaluator';
import { CAMPUS_PAPER_CLUES, CampusPaperClue } from './paperClues';
import {
  BatteryPackPickupSpec,
  CAMPUS_BATTERY_PACKS,
  CAMPUS_BREAKER_BOXES,
  CampusBreakerBoxSpec,
  getRequiredBreakerForChallenge,
} from './survivalRules';

export type BagItemKind = 'map' | 'flashlight';

export interface CampusBagItemPickup {
  id: string;
  itemKind: BagItemKind;
  name: string;
  description: string;
  requiresBagItem?: BagItemKind;
  locationHint: string;
  floor: FloorIndex;
  position: [number, number, number];
}

export interface CampusChallengeSpec {
  id: string;
  stageIndex: number; // 1..22
  buildingKey: CampusBuildingKey;
  buildingLabel: string;
  roomLabel: string;
  floor: FloorIndex;
  position: [number, number, number];
  isBoss?: boolean;
  requiresChallengeId?: string;
  title: string;
  difficulty: 'Standard' | 'Intermediate' | 'Advanced' | 'Final Boss';
  prompt: string;
  examples: readonly { input: string; output: string }[];
  hint: string;
  nextHintOnClear: string;
  spawnsKeyId?: string;
  starterCode: Record<ProgrammingLanguage, string>;
  sampleSolution: Record<ProgrammingLanguage, string>;
  tests: readonly CodeTestCase[];
}

export interface CampusKeyPickupSpec {
  id: string;
  name: string;
  targetBuildingKey: CampusBuildingKey | 'main-gate';
  targetBuildingLabel: string;
  requiredChallengeId?: string;
  requiredBagItem?: BagItemKind;
  floor: FloorIndex;
  position: [number, number, number];
  locationHint: string;
}

export interface CampusCampaignStage {
  stageNumber: number;
  buildingKey: CampusBuildingKey;
  buildingLabel: string;
  keyId: string;
  keyName: string;
  floorTag: string;
  hintToReach: string;
  challengeIds: readonly string[];
}

export type CampusInteractPrompt =
  | { kind: 'bag-item'; item: CampusBagItemPickup; distance: number }
  | { kind: 'paper-clue'; clue: CampusPaperClue; distance: number }
  | { kind: 'battery-pack'; batteryPack: BatteryPackPickupSpec; distance: number }
  | { kind: 'breaker-box'; breaker: CampusBreakerBoxSpec; flipped: boolean; distance: number }
  | { kind: 'key'; keyPickup: CampusKeyPickupSpec; distance: number }
  | { kind: 'locked-door'; door: LockedBuildingDoorSpec; hasKey: boolean; distance: number }
  | { kind: 'main-gate'; hasMasterKey: boolean; gateUnlocked: boolean; distance: number }
  | {
      kind: 'terminal';
      challenge: CampusChallengeSpec;
      solved: boolean;
      unlocked: boolean;
      breakerTripped?: boolean;
      requiredBreakerLabel?: string;
      distance: number;
    };

export const STARTER_BAG_PICKUPS: readonly CampusBagItemPickup[] = [
  {
    id: 'bag-flashlight',
    itemKind: 'flashlight',
    name: 'Tactical Flashlight',
    description: 'High-lumen handheld flashlight [F] for dark avenues, locked halls, and the 3F Haunted House.',
    locationHint: 'Resting on a wooden supply crate in the dark east alley between ABE Building and Yellow Building.',
    floor: 0,
    position: [11.2, 0.56, 135.0],
  },
  {
    id: 'bag-campus-map',
    itemKind: 'map',
    name: 'DEBESMSCAT Campus Map',
    description: 'Interactive blueprint showing all 22 locked buildings, cleared rooms, and your live position.',
    requiresBagItem: 'flashlight',
    locationHint: 'Spread flat on the wooden caretaker table at the south edge of the Central Plaza Roundabout.',
    floor: 0,
    position: [0.0, 0.74, 29.5],
  },
];

function extraRoomSpot(
  buildingKey: Exclude<FiveRoomExtraKey, never>,
  roomIndex: 0 | 1 | 2 | 3 | 4,
  floor: FloorIndex,
  offsetLocalX = 0,
  offsetLocalZ = 0
): [number, number, number] {
  const lot = EXTRA_CAMPUS_LOTS.find((l) => l.key === buildingKey)!;
  const plan = FIVE_ROOM_BUILDING_PLANS[buildingKey];
  const room = plan.rooms[roomIndex];
  const stairSpec = getTwoStoryStairSpec(lot);
  const yBase = floor === 1 && stairSpec ? stairSpec.cyBase2 : stairSpec ? stairSpec.cyBase1 : 0.22;
  const lx = (room.minX + room.maxX) * 0.5 + offsetLocalX;
  const lz = (room.minZ + room.maxZ) * 0.5 + offsetLocalZ;
  const [wx, wz] = localToWorldPoint(lot, lx, lz);
  return [Number(wx.toFixed(2)), Number(yBase.toFixed(2)), Number(wz.toFixed(2))];
}

function comlabSpot(lx: number, lz: number): [number, number, number] {
  const lot = EXTRA_CAMPUS_LOTS.find((l) => l.key === 'computer-lab')!;
  const [wx, wz] = localToWorldPoint(lot, lx, lz);
  return [Number(wx.toFixed(2)), 0.22, Number(wz.toFixed(2))];
}

function coeSpot(lx: number, lz: number, y: number): [number, number, number] {
  const c = CAMPUS_LOT_TRANSFORMS.coe;
  return [Number((c.x + lx).toFixed(2)), y, Number((c.z + lz).toFixed(2))];
}

function osasSpot(lx: number, lz: number, y: number): [number, number, number] {
  const [wx, wz] = localToWorldPoint(CAMPUS_LOT_TRANSFORMS.osas, lx, lz);
  return [Number(wx.toFixed(2)), y, Number(wz.toFixed(2))];
}

function houseSpot(lx: number, lz: number, floor: FloorIndex): [number, number, number] {
  const h = CAMPUS_LOT_TRANSFORMS.house;
  return [
    Number((h.x - lx).toFixed(2)),
    Number((h.y + floor * 3.0).toFixed(2)),
    Number((h.z - lz).toFixed(2)),
  ];
}

function houseSurfaceSpot(
  lx: number,
  lz: number,
  floor: FloorIndex,
  surfaceOffset: number
): [number, number, number] {
  const h = CAMPUS_LOT_TRANSFORMS.house;
  return [
    Number((h.x - lx).toFixed(2)),
    Number((h.y + floor * 3.0 + surfaceOffset).toFixed(2)),
    Number((h.z - lz).toFixed(2)),
  ];
}

export const CAMPUS_KEY_PICKUPS: readonly CampusKeyPickupSpec[] = [
  {
    id: 'key-student-center',
    name: 'Student Center Key',
    targetBuildingKey: 'student-center',
    targetBuildingLabel: 'Student Center',
    requiredBagItem: 'map',
    floor: 0,
    position: [29.5, 0.48, 86.5],
    locationHint: 'Resting on a wooden supply crate beside the East Woods Paved Branch Road (Z=86.5) east of Blue Building.',
  },
  {
    id: 'key-annex',
    name: 'Annex Building Key',
    targetBuildingKey: 'annex',
    targetBuildingLabel: 'Annex Building',
    requiredChallengeId: 'ch-student-center',
    floor: 0,
    position: getExtraBuildingSurfaceSpot('student-center', 4, 0, 'side-table'),
    locationHint: 'Resting on the supply table in Student Center · Supply & Locker Room after clearing Stage 1.',
  },
  {
    id: 'key-abe',
    name: 'ABE Building Key',
    targetBuildingKey: 'abe',
    targetBuildingLabel: 'ABE Building',
    requiredChallengeId: 'ch-annex',
    floor: 0,
    position: getExtraBuildingSurfaceSpot('annex', 4, 0, 'side-table'),
    locationHint: 'Resting on the office desk in Annex Building · Faculty Office after clearing Stage 2.',
  },
  {
    id: 'key-yellow-bldg',
    name: 'Yellow Building Key',
    targetBuildingKey: 'yellow-bldg',
    targetBuildingLabel: 'Yellow Building',
    requiredChallengeId: 'ch-abe',
    floor: 0,
    position: getExtraBuildingSurfaceSpot('abe', 0, 0, 'side-table'),
    locationHint: 'Resting on the lab side table in ABE Building · Hydraulics Lab after clearing Stage 3.',
  },
  {
    id: 'key-sciencelab',
    name: 'Science Lab Key',
    targetBuildingKey: 'sciencelab',
    targetBuildingLabel: 'Science Lab Building',
    requiredChallengeId: 'ch-yellow-bldg',
    floor: 1,
    position: getExtraBuildingSurfaceSpot('yellow-bldg', 0, 1, 'side-table'),
    locationHint: 'Resting on the classroom desk on 2F of Yellow Building · Classroom 101 after clearing Stage 4.',
  },
  {
    id: 'key-blue-bldg',
    name: 'Blue Building Key',
    targetBuildingKey: 'blue-bldg',
    targetBuildingLabel: 'Blue Building',
    requiredChallengeId: 'ch-sciencelab',
    floor: 1,
    position: getExtraBuildingSurfaceSpot('sciencelab', 3, 1, 'side-table'),
    locationHint: 'Resting on the lab table on 2F of Science Lab · Physics Lab after clearing Stage 5.',
  },
  {
    id: 'key-ccit',
    name: 'CCIT Building Key',
    targetBuildingKey: 'ccit',
    targetBuildingLabel: 'CCIT Building',
    requiredChallengeId: 'ch-blue-bldg',
    floor: 1,
    position: getExtraBuildingSurfaceSpot('blue-bldg', 4, 1, 'wing-counter'),
    locationHint: 'Resting on the faculty desk on 2F of Blue Building · Dept Office after clearing Stage 6.',
  },
  {
    id: 'key-old-library',
    name: 'Old Library Key',
    targetBuildingKey: 'old-library',
    targetBuildingLabel: 'Old Library',
    requiredChallengeId: 'ch-ccit',
    floor: 1,
    position: getExtraBuildingSurfaceSpot('ccit', 3, 1, 'side-table'),
    locationHint: 'Resting on the side workbench on 2F of CCIT · Networking Lab after clearing Stage 7.',
  },
  {
    id: 'key-plaza',
    name: '2F Campus Plaza Key',
    targetBuildingKey: 'plaza',
    targetBuildingLabel: '2F Campus Plaza',
    requiredChallengeId: 'ch-old-library',
    floor: 0,
    position: getExtraBuildingSurfaceSpot('old-library', 3, 0, 'side-table'),
    locationHint: 'Resting on the reading table in Old Library · Study Room A after clearing Stage 8.',
  },
  {
    id: 'key-library',
    name: 'General Library Key',
    targetBuildingKey: 'library',
    targetBuildingLabel: 'General Library',
    requiredChallengeId: 'ch-plaza',
    floor: 1,
    position: [-12.2, 4.44, -5.6],
    locationHint: 'Resting on the long conference table inside 2F Campus Plaza · West Conference Room after clearing Stage 9.',
  },
  {
    id: 'key-registrar',
    name: 'Registration Office Key',
    targetBuildingKey: 'registrar',
    targetBuildingLabel: 'Registration Office',
    requiredChallengeId: 'ch-library',
    floor: 0,
    position: getExtraBuildingSurfaceSpot('library', 3, 0, 'side-table'),
    locationHint: 'Resting on the reading desk in General Library · Book Stacks after clearing Stage 10.',
  },
  {
    id: 'key-cit',
    name: 'CIT Building Key',
    targetBuildingKey: 'cit',
    targetBuildingLabel: 'CIT Building',
    requiredChallengeId: 'ch-registrar',
    floor: 0,
    position: getExtraBuildingSurfaceSpot('registrar', 4, 0, 'side-table'),
    locationHint: 'Resting on the office desk in Registration Office · Chief Registrar after clearing Stage 11.',
  },
  {
    id: 'key-function-hall',
    name: 'Function Hall Key',
    targetBuildingKey: 'function-hall',
    targetBuildingLabel: 'Function Hall',
    requiredChallengeId: 'ch-cit',
    floor: 1,
    position: getExtraBuildingSurfaceSpot('cit', 0, 1, 'side-table'),
    locationHint: 'Resting on the workbench on 2F of CIT Building · Electronics Lab after clearing Stage 12.',
  },
  {
    id: 'key-hostel',
    name: 'Campus Hostel Key',
    targetBuildingKey: 'hostel',
    targetBuildingLabel: 'Campus Hostel',
    requiredChallengeId: 'ch-function-hall',
    floor: 0,
    position: getExtraBuildingSurfaceSpot('function-hall', 0, 0, 'side-table'),
    locationHint: 'Resting on the side table in Function Hall · VIP & Speaker Lounge after clearing Stage 13.',
  },
  {
    id: 'key-clinic',
    name: 'Campus Clinic Key',
    targetBuildingKey: 'clinic',
    targetBuildingLabel: 'Campus Clinic',
    requiredChallengeId: 'ch-hostel',
    floor: 1,
    position: getExtraBuildingSurfaceSpot('hostel', 4, 1, 'wing-counter'),
    locationHint: 'Resting on the counter on 2F of Campus Hostel · Dining Room after clearing Stage 14.',
  },
  {
    id: 'key-foodtech',
    name: 'Foodtech Building Key',
    targetBuildingKey: 'foodtech',
    targetBuildingLabel: 'Foodtech Building',
    requiredChallengeId: 'ch-clinic',
    floor: 0,
    position: getExtraBuildingSurfaceSpot('clinic', 4, 0, 'side-table'),
    locationHint: 'Resting on the dispensary desk in Campus Clinic · Pharmacy after clearing Stage 15.',
  },
  {
    id: 'key-coe',
    name: 'College of Education Key',
    targetBuildingKey: 'coe',
    targetBuildingLabel: 'College of Education',
    requiredChallengeId: 'ch-foodtech',
    floor: 0,
    position: getExtraBuildingSurfaceSpot('foodtech', 0, 0, 'side-table'),
    locationHint: 'Resting on the prep table in Foodtech Building · Bakery Lab after clearing Stage 16.',
  },
  {
    id: 'key-osas',
    name: 'OSAS Building Key',
    targetBuildingKey: 'osas',
    targetBuildingLabel: 'OSAS Building',
    requiredChallengeId: 'ch-coe',
    floor: 0,
    position: coeSpot(10.55, -3.72, 1.12),
    locationHint: 'Resting on the instructor desk inside COE · East Lecture Room 2 after clearing Stage 17.',
  },
  {
    id: 'key-graduate-school',
    name: 'Graduate School Key',
    targetBuildingKey: 'graduate-school',
    targetBuildingLabel: 'Graduate School',
    requiredChallengeId: 'ch-osas',
    floor: 0,
    position: osasSpot(9.75, -2.72, 0.9),
    locationHint: 'Resting on the office desk inside OSAS · Student Welfare Wing after clearing Stage 18.',
  },
  {
    id: 'key-engineering',
    name: 'Engineering Building Key',
    targetBuildingKey: 'engineering',
    targetBuildingLabel: 'College of Engineering',
    requiredChallengeId: 'ch-graduate-school',
    floor: 1,
    position: getExtraBuildingSurfaceSpot('graduate-school', 2, 1, 'side-table'),
    locationHint: 'Resting on the desk on 2F of Graduate School · Grad Dean Office after clearing Stage 19.',
  },
  {
    id: 'key-computer-lab',
    name: 'Computer Lab Key',
    targetBuildingKey: 'computer-lab',
    targetBuildingLabel: 'Computer Lab',
    requiredChallengeId: 'ch-engineering',
    floor: 0,
    position: getExtraBuildingSurfaceSpot('engineering', 4, 0, 'side-table'),
    locationHint: 'Resting on the workstation table in College of Engineering · AutoCAD Lab after clearing Stage 20.',
  },
  {
    id: 'key-house',
    name: '3F House Master Key',
    targetBuildingKey: 'house',
    targetBuildingLabel: '3F Haunted House',
    requiredChallengeId: 'ch-computer-lab',
    floor: 0,
    position: getComlabSurfaceSpot(-5.55, 2.35, 0.99),
    locationHint: 'Resting on a computer desk in Computer Lab · Room 1 (Computers) after clearing Stage 21.',
  },
  {
    id: 'key-main-gate',
    name: 'Main Gate Master Key',
    targetBuildingKey: 'main-gate',
    targetBuildingLabel: 'DEBESMSCAT Main Gate',
    requiredChallengeId: 'ch-house-3f',
    floor: 2,
    position: houseSurfaceSpot(-4.5, -4.1, 2, 0.64),
    locationHint: 'Resting on the iron bed inside 3F Bedroom of the Haunted House after beating the Final Boss code.',
  },
];

export const CAMPUS_CODE_CHALLENGES: readonly CampusChallengeSpec[] = [
  // STAGE 1: Student Center (Page 1 behind Rice Field)
  {
    id: 'ch-student-center',
    stageIndex: 1,
    buildingKey: 'student-center',
    buildingLabel: 'Student Center',
    roomLabel: 'Student Center · Activity & Study Hall',
    floor: 0,
    position: extraRoomSpot('student-center', 3, 0, 0, 0.35),
    title: 'Stage 1 · Crop Harvest Ledger',
    difficulty: 'Standard',
    prompt: 'Write a function `solve(nums)` that returns the sum of all integers in the array `nums`.',
    examples: [
      { input: '[4, 7, 9]', output: '20' },
      { input: '[-2, 10, 3]', output: '11' },
    ],
    hint: 'Initialize total = 0, loop through every element in nums, add it to total, and return total.',
    nextHintOnClear: 'Stage 1 Cleared! Pick up the Annex Building Key in Supply & Locker Room (this building), then walk back south along West Entrance Avenue to the Annex Building.',
    spawnsKeyId: 'key-annex',
    starterCode: {
      python: 'def solve(nums):\n    # Return the sum of all numbers in nums\n    pass\n',
      cpp: 'int solve(vector<int>& nums) {\n    // Return the sum of all numbers in nums\n    return 0;\n}\n',
      php: '<?php\nfunction solve($nums) {\n    // Return the sum of all numbers in $nums\n    return 0;\n}\n',
      c: 'int solve(int arr[], int n) {\n    // Return the sum of arr[0..n-1]\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(nums):\n    total = 0\n    for x in nums:\n        total += x\n    return total',
      cpp: 'int solve(vector<int>& nums) {\n    int total = 0;\n    for (int x : nums) total += x;\n    return total;\n}',
      php: '<?php\nfunction solve($nums) {\n    $total = 0;\n    foreach ($nums as $x) { $total += $x; }\n    return $total;\n}',
      c: 'int solve(int arr[], int n) {\n    int total = 0;\n    for (int i = 0; i < n; i++) total += arr[i];\n    return total;\n}',
    },
    tests: [
      { args: [[4, 7, 9]], expected: 20, description: 'Small positive harvest crates' },
      { args: [[-2, 10, 3, -1]], expected: 10, description: 'Mixed adjustments' },
      { args: [[0]], expected: 0, description: 'Single zero crate' },
    ],
  },

  // STAGE 2: Annex Building
  {
    id: 'ch-annex',
    stageIndex: 2,
    buildingKey: 'annex',
    buildingLabel: 'Annex Building',
    roomLabel: 'Annex Building · Lecture Room 1',
    floor: 0,
    position: extraRoomSpot('annex', 0, 0, 0, -0.2),
    title: 'Stage 2 · Even Seat Auditor',
    difficulty: 'Standard',
    prompt: 'Write a function `solve(nums)` that returns how many integers in `nums` are even (`x % 2 == 0`).',
    examples: [
      { input: '[1, 2, 4, 7, 8]', output: '3' },
      { input: '[3, 5, 9]', output: '0' },
    ],
    hint: 'Loop over each element x. Increment count whenever x % 2 == 0.',
    nextHintOnClear: 'Stage 2 Cleared! Grab the ABE Building Key inside Annex Faculty Office, then cross Entrance Avenue east to the ABE Building.',
    spawnsKeyId: 'key-abe',
    starterCode: {
      python: 'def solve(nums):\n    # Count how many even numbers are in nums\n    pass\n',
      cpp: 'int solve(vector<int>& nums) {\n    // Count how many even numbers are in nums\n    return 0;\n}\n',
      php: '<?php\nfunction solve($nums) {\n    // Count how many even numbers are in $nums\n    return 0;\n}\n',
      c: 'int solve(int arr[], int n) {\n    // Count how many even numbers are in arr\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(nums):\n    c = 0\n    for x in nums:\n        if x % 2 == 0:\n            c += 1\n    return c',
      cpp: 'int solve(vector<int>& nums) {\n    int c = 0;\n    for (int x : nums) if (x % 2 == 0) c++;\n    return c;\n}',
      php: '<?php\nfunction solve($nums) {\n    $c = 0;\n    foreach ($nums as $x) { if ($x % 2 == 0) $c++; }\n    return $c;\n}',
      c: 'int solve(int arr[], int n) {\n    int c = 0;\n    for (int i = 0; i < n; i++) if (arr[i] % 2 == 0) c++;\n    return c;\n}',
    },
    tests: [
      { args: [[1, 2, 4, 7, 8]], expected: 3 },
      { args: [[3, 5, 9]], expected: 0 },
      { args: [[0, -6, 12]], expected: 3 },
    ],
  },

  // STAGE 3: ABE Building
  {
    id: 'ch-abe',
    stageIndex: 3,
    buildingKey: 'abe',
    buildingLabel: 'ABE Building',
    roomLabel: 'ABE Building · Surveying & CAD Room',
    floor: 0,
    position: extraRoomSpot('abe', 3, 0, 0, 0.35),
    title: 'Stage 3 · Peak Hydraulic Flow',
    difficulty: 'Standard',
    prompt: 'Write a function `solve(nums)` that returns the maximum integer in a non-empty array `nums`.',
    examples: [
      { input: '[3, 19, 7, 14]', output: '19' },
      { input: '[-8, -3, -15]', output: '-3' },
    ],
    hint: 'Set best = nums[0], then loop from index 1 comparing each item to update best if larger.',
    nextHintOnClear: 'Stage 3 Cleared! Pick up the Yellow Building Key in ABE Hydraulics Lab, then walk north up East Entrance Avenue to the 2F Yellow Building.',
    spawnsKeyId: 'key-yellow-bldg',
    starterCode: {
      python: 'def solve(nums):\n    # Return the maximum number in nums\n    pass\n',
      cpp: 'int solve(vector<int>& nums) {\n    // Return the maximum number in nums\n    return 0;\n}\n',
      php: '<?php\nfunction solve($nums) {\n    // Return the maximum number in $nums\n    return 0;\n}\n',
      c: 'int solve(int arr[], int n) {\n    // Return the maximum number in arr[0..n-1]\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(nums):\n    best = nums[0]\n    for x in nums:\n        if x > best:\n            best = x\n    return best',
      cpp: 'int solve(vector<int>& nums) {\n    int best = nums[0];\n    for (int x : nums) if (x > best) best = x;\n    return best;\n}',
      php: '<?php\nfunction solve($nums) {\n    $best = $nums[0];\n    foreach ($nums as $x) { if ($x > $best) $best = $x; }\n    return $best;\n}',
      c: 'int solve(int arr[], int n) {\n    int best = arr[0];\n    for (int i = 1; i < n; i++) if (arr[i] > best) best = arr[i];\n    return best;\n}',
    },
    tests: [
      { args: [[3, 19, 7, 14]], expected: 19 },
      { args: [[-8, -3, -15]], expected: -3 },
      { args: [[42]], expected: 42 },
    ],
  },

  // STAGE 4: Yellow Building (2F)
  {
    id: 'ch-yellow-bldg',
    stageIndex: 4,
    buildingKey: 'yellow-bldg',
    buildingLabel: 'Yellow Building',
    roomLabel: 'Yellow Building · 2F Classroom 103',
    floor: 1,
    position: extraRoomSpot('yellow-bldg', 3, 1, 0, 0.35),
    title: 'Stage 4 · Echoes in Classroom 103 (2F)',
    difficulty: 'Standard',
    prompt: 'Write a function `solve(s)` that counts the number of vowels (`a, e, i, o, u`, upper or lower case) in string `s`.',
    examples: [
      { input: '"DEBESMSCAT"', output: '3' },
      { input: '"CodeEscape"', output: '5' },
    ],
    hint: 'Convert characters to lowercase (or check both cases) and count matches against a, e, i, o, u.',
    nextHintOnClear: 'Stage 4 Cleared! Grab the Science Lab Key in 2F Classroom 101, go downstairs, and head north to the Inner Academic Quad (west end) -> 2F Science Lab Building.',
    spawnsKeyId: 'key-sciencelab',
    starterCode: {
      python: 'def solve(s):\n    # Return the count of vowels in string s\n    pass\n',
      cpp: 'int solve(string s) {\n    // Return the count of vowels in string s\n    return 0;\n}\n',
      php: '<?php\nfunction solve($s) {\n    // Return the count of vowels in string $s\n    return 0;\n}\n',
      c: 'int solve(const char* s) {\n    // Return the count of vowels in C-string s\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(s):\n    c = 0\n    for ch in s.lower():\n        if ch in "aeiou":\n            c += 1\n    return c',
      cpp: 'int solve(string s) {\n    int c = 0;\n    for (char ch : s) {\n        char l = tolower(ch);\n        if (l == \'a\' || l == \'e\' || l == \'i\' || l == \'o\' || l == \'u\') c++;\n    }\n    return c;\n}',
      php: '<?php\nfunction solve($s) {\n    $s = strtolower($s);\n    $c = 0;\n    for ($i = 0; $i < strlen($s); $i++) {\n        $ch = $s[$i];\n        if ($ch == "a" || $ch == "e" || $ch == "i" || $ch == "o" || $ch == "u") $c++;\n    }\n    return $c;\n}',
      c: 'int solve(const char* s) {\n    int c = 0;\n    for (int i = 0; i < strlen(s); i++) {\n        char l = tolower(s[i]);\n        if (l == \'a\' || l == \'e\' || l == \'i\' || l == \'o\' || l == \'u\') c++;\n    }\n    return c;\n}',
    },
    tests: [
      { args: ['DEBESMSCAT'], expected: 3 },
      { args: ['CodeEscape'], expected: 5 },
      { args: ['rhythm'], expected: 0 },
    ],
  },

  // STAGE 5: Science Lab (2F)
  {
    id: 'ch-sciencelab',
    stageIndex: 5,
    buildingKey: 'sciencelab',
    buildingLabel: 'Science Lab Building',
    roomLabel: 'Science Lab Building · 2F Chemistry Lab',
    floor: 1,
    position: extraRoomSpot('sciencelab', 0, 1, 0, -0.2),
    title: 'Stage 5 · Reagent Positive Balance (2F)',
    difficulty: 'Standard',
    prompt: 'Write a function `solve(nums)` that returns the sum of only the strictly positive integers (`x > 0`) in `nums`.',
    examples: [
      { input: '[-4, 5, 0, 9, -2]', output: '14' },
      { input: '[-1, -5]', output: '0' },
    ],
    hint: 'Filter for numbers strictly greater than zero (x > 0) before adding them to your total.',
    nextHintOnClear: 'Stage 5 Cleared! Collect the Blue Building Key from the 2F Physics Lab table, descend, and head east past CCIT to the 2F Blue Building.',
    spawnsKeyId: 'key-blue-bldg',
    starterCode: {
      python: 'def solve(nums):\n    # Sum only numbers > 0\n    pass\n',
      cpp: 'int solve(vector<int>& nums) {\n    // Sum only numbers > 0\n    return 0;\n}\n',
      php: '<?php\nfunction solve($nums) {\n    // Sum only numbers > 0\n    return 0;\n}\n',
      c: 'int solve(int arr[], int n) {\n    // Sum only numbers > 0\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(nums):\n    total = 0\n    for x in nums:\n        if x > 0:\n            total += x\n    return total',
      cpp: 'int solve(vector<int>& nums) {\n    int total = 0;\n    for (int x : nums) if (x > 0) total += x;\n    return total;\n}',
      php: '<?php\nfunction solve($nums) {\n    $total = 0;\n    foreach ($nums as $x) { if ($x > 0) $total += $x; }\n    return $total;\n}',
      c: 'int solve(int arr[], int n) {\n    int total = 0;\n    for (int i = 0; i < n; i++) if (arr[i] > 0) total += arr[i];\n    return total;\n}',
    },
    tests: [
      { args: [[-4, 5, 0, 9, -2]], expected: 14 },
      { args: [[-1, -5]], expected: 0 },
      { args: [[12, 8]], expected: 20 },
    ],
  },

  // STAGE 6: Blue Building (2F)
  {
    id: 'ch-blue-bldg',
    stageIndex: 6,
    buildingKey: 'blue-bldg',
    buildingLabel: 'Blue Building',
    roomLabel: 'Blue Building · 2F Seminar Hall',
    floor: 1,
    position: extraRoomSpot('blue-bldg', 3, 1, 0, 0.35),
    title: 'Stage 6 · Mirrored Cipher Tag (2F)',
    difficulty: 'Standard',
    prompt: 'Write a function `solve(s)` that returns the reversed string of `s`.',
    examples: [
      { input: '"peter"', output: '"retep"' },
      { input: '"AB12"', output: '"21BA"' },
    ],
    hint: 'Loop backwards from len(s) - 1 down to 0 building the reversed string.',
    nextHintOnClear: 'Stage 6 Cleared! Pick up the CCIT Building Key in 2F Dept Office, descend, and walk directly west next door to CCIT Building.',
    spawnsKeyId: 'key-ccit',
    starterCode: {
      python: 'def solve(s):\n    # Return the reversed string of s\n    pass\n',
      cpp: 'string solve(string s) {\n    // Return the reversed string of s\n    return "";\n}\n',
      php: '<?php\nfunction solve($s) {\n    // Return the reversed string of $s\n    return "";\n}\n',
      c: 'string solve(const char* s) {\n    // Return reversed string (or construct reversed string)\n    return "";\n}\n',
    },
    sampleSolution: {
      python: 'def solve(s):\n    out = ""\n    for i in range(len(s) - 1, -1, -1):\n        out += s[i]\n    return out',
      cpp: 'string solve(string s) {\n    string out = "";\n    for (int i = s.size() - 1; i >= 0; i--) out += s[i];\n    return out;\n}',
      php: '<?php\nfunction solve($s) {\n    return strrev($s);\n}',
      c: 'string solve(const char* s) {\n    string out = "";\n    for (int i = strlen(s) - 1; i >= 0; i--) out += s[i];\n    return out;\n}',
    },
    tests: [
      { args: ['peter'], expected: 'retep' },
      { args: ['AB12'], expected: '21BA' },
      { args: ['x'], expected: 'x' },
    ],
  },

  // STAGE 7: CCIT Building (2F)
  {
    id: 'ch-ccit',
    stageIndex: 7,
    buildingKey: 'ccit',
    buildingLabel: 'CCIT Building',
    roomLabel: 'CCIT Building · 2F Capstone Dev Room',
    floor: 1,
    position: extraRoomSpot('ccit', 4, 1, 1.5, 0.45),
    title: 'Stage 7 · Packet Threshold Filter (2F)',
    difficulty: 'Standard',
    prompt: 'Write a function `solve(nums, k)` that returns the count of elements in `nums` strictly greater than `k` (`x > k`).',
    examples: [
      { input: '([5, 12, 3, 20, 12], 10)', output: '3' },
      { input: '([1, 2, 3], 5)', output: '0' },
    ],
    hint: 'Compare each element with k using strict `>` (greater than, not >=).',
    nextHintOnClear: 'Stage 7 Cleared! Collect the Old Library Key in 2F Networking Lab, descend stairs, and cross east to the Old Library.',
    spawnsKeyId: 'key-old-library',
    starterCode: {
      python: 'def solve(nums, k):\n    # Count elements strictly greater than k\n    pass\n',
      cpp: 'int solve(vector<int>& nums, int k) {\n    // Count elements strictly greater than k\n    return 0;\n}\n',
      php: '<?php\nfunction solve($nums, $k) {\n    // Count elements strictly greater than $k\n    return 0;\n}\n',
      c: 'int solve(int arr[], int n, int k) {\n    // Note: pass 2 args: count elements in arr > k? Use solve(nums, k)\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(nums, k):\n    c = 0\n    for x in nums:\n        if x > k:\n            c += 1\n    return c',
      cpp: 'int solve(vector<int>& nums, int k) {\n    int c = 0;\n    for (int x : nums) if (x > k) c++;\n    return c;\n}',
      php: '<?php\nfunction solve($nums, $k) {\n    $c = 0;\n    foreach ($nums as $x) { if ($x > $k) $c++; }\n    return $c;\n}',
      c: 'int solve(int arr[], int k) {\n    int c = 0;\n    for (int i = 0; i < arr.length; i++) if (arr[i] > k) c++;\n    return c;\n}',
    },
    tests: [
      { args: [[5, 12, 3, 20, 12], 10], expected: 3 },
      { args: [[1, 2, 3], 5], expected: 0 },
      { args: [[10, 10, 11], 10], expected: 1 },
    ],
  },

  // STAGE 8: Old Library
  {
    id: 'ch-old-library',
    stageIndex: 8,
    buildingKey: 'old-library',
    buildingLabel: 'Old Library',
    roomLabel: 'Old Library · Quiet Study Room B',
    floor: 0,
    position: extraRoomSpot('old-library', 4, 0, 0, 0.35),
    title: 'Stage 8 · Heritage Archive Factorial',
    difficulty: 'Intermediate',
    prompt: 'Write a function `solve(n)` that returns `n!` (factorial of `n`, where `0! = 1`).',
    examples: [
      { input: '5', output: '120' },
      { input: '0', output: '1' },
    ],
    hint: 'Start res = 1 and multiply res by i for every integer i from 2 up to n.',
    nextHintOnClear: 'Stage 8 Cleared! Grab the 2F Campus Plaza Key in Quiet Study Room A, then head north past the Roundabout to unlock 2F Campus Plaza.',
    spawnsKeyId: 'key-plaza',
    starterCode: {
      python: 'def solve(n):\n    # Return factorial of n\n    pass\n',
      cpp: 'int solve(int n) {\n    // Return factorial of n\n    return 1;\n}\n',
      php: '<?php\nfunction solve($n) {\n    // Return factorial of $n\n    return 1;\n}\n',
      c: 'int solve(int n) {\n    // Return factorial of n\n    return 1;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(n):\n    res = 1\n    for i in range(2, n + 1):\n        res *= i\n    return res',
      cpp: 'int solve(int n) {\n    int res = 1;\n    for (int i = 2; i <= n; i++) res *= i;\n    return res;\n}',
      php: '<?php\nfunction solve($n) {\n    $res = 1;\n    for ($i = 2; $i <= $n; $i++) { $res *= $i; }\n    return $res;\n}',
      c: 'int solve(int n) {\n    int res = 1;\n    for (int i = 2; i <= n; i++) res *= i;\n    return res;\n}',
    },
    tests: [
      { args: [5], expected: 120 },
      { args: [0], expected: 1 },
      { args: [7], expected: 5040 },
    ],
  },

  // STAGE 9: 2F Campus Plaza (2F Office of the President)
  {
    id: 'ch-plaza',
    stageIndex: 9,
    buildingKey: 'plaza',
    buildingLabel: '2F Campus Plaza',
    roomLabel: '2F Campus Plaza · 2F Office of the President',
    floor: 1,
    position: [13.4, 3.65, -3.2],
    title: 'Stage 9 · Binary Voltage Gate (2F)',
    difficulty: 'Intermediate',
    prompt: 'Write a function `solve(n)` that returns `1` if integer `n` is an exact power of two (`1, 2, 4, 8, ...`), otherwise `0`.',
    examples: [
      { input: '16', output: '1' },
      { input: '12', output: '0' },
    ],
    hint: 'Ensure n > 0, then check `(n & (n - 1)) == 0` (or repeatedly divide by 2 while even).',
    nextHintOnClear: 'Stage 9 Cleared! Pick up the General Library Key inside 2F West Conference Room (same floor), descend, and head northwest across Cross Road to General Library.',
    spawnsKeyId: 'key-library',
    starterCode: {
      python: 'def solve(n):\n    # Return 1 if n is a power of two, else 0\n    pass\n',
      cpp: 'int solve(int n) {\n    // Return 1 if n is a power of two, else 0\n    return 0;\n}\n',
      php: '<?php\nfunction solve($n) {\n    // Return 1 if $n is a power of two, else 0\n    return 0;\n}\n',
      c: 'int solve(int n) {\n    // Return 1 if n is a power of two, else 0\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(n):\n    if n <= 0:\n        return 0\n    while n % 2 == 0:\n        n //= 2\n    return 1 if n == 1 else 0',
      cpp: 'int solve(int n) {\n    if (n <= 0) return 0;\n    while (n % 2 == 0) n /= 2;\n    return n == 1 ? 1 : 0;\n}',
      php: '<?php\nfunction solve($n) {\n    if ($n <= 0) return 0;\n    while ($n % 2 == 0) $n = intdiv($n, 2);\n    return $n == 1 ? 1 : 0;\n}',
      c: 'int solve(int n) {\n    if (n <= 0) return 0;\n    while (n % 2 == 0) n /= 2;\n    return n == 1 ? 1 : 0;\n}',
    },
    tests: [
      { args: [16], expected: 1 },
      { args: [1], expected: 1 },
      { args: [12], expected: 0 },
      { args: [0], expected: 0 },
    ],
  },

  // STAGE 10: General Library
  {
    id: 'ch-library',
    stageIndex: 10,
    buildingKey: 'library',
    buildingLabel: 'General Library',
    roomLabel: 'General Library · Reference & Archives',
    floor: 0,
    position: extraRoomSpot('library', 4, 0, 0, 0.35),
    title: 'Stage 10 · Palindrome Manuscript',
    difficulty: 'Intermediate',
    prompt: 'Write a function `solve(s)` that returns `1` if string `s` reads the same forward and backward (case-sensitive), else `0`.',
    examples: [
      { input: '"radar"', output: '1' },
      { input: '"campus"', output: '0' },
    ],
    hint: 'Compare characters from left index 0 and right index len-1 moving inward until they meet.',
    nextHintOnClear: 'Stage 10 Cleared! Collect the Registration Office Key in General Library · Book Stacks, then walk east to the Registration Office.',
    spawnsKeyId: 'key-registrar',
    starterCode: {
      python: 'def solve(s):\n    # Return 1 if s is a palindrome, else 0\n    pass\n',
      cpp: 'int solve(string s) {\n    // Return 1 if s is a palindrome, else 0\n    return 0;\n}\n',
      php: '<?php\nfunction solve($s) {\n    // Return 1 if $s is a palindrome, else 0\n    return 0;\n}\n',
      c: 'int solve(const char* s) {\n    // Return 1 if s is a palindrome, else 0\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(s):\n    l = 0\n    r = len(s) - 1\n    while l < r:\n        if s[l] != s[r]:\n            return 0\n        l += 1\n        r -= 1\n    return 1',
      cpp: 'int solve(string s) {\n    int l = 0, r = s.size() - 1;\n    while (l < r) {\n        if (s[l] != s[r]) return 0;\n        l++;\n        r--;\n    }\n    return 1;\n}',
      php: '<?php\nfunction solve($s) {\n    return $s === strrev($s) ? 1 : 0;\n}',
      c: 'int solve(const char* s) {\n    int l = 0, r = strlen(s) - 1;\n    while (l < r) {\n        if (s[l] != s[r]) return 0;\n        l++;\n        r--;\n    }\n    return 1;\n}',
    },
    tests: [
      { args: ['radar'], expected: 1 },
      { args: ['level'], expected: 1 },
      { args: ['campus'], expected: 0 },
    ],
  },

  // STAGE 11: Registration Office
  {
    id: 'ch-registrar',
    stageIndex: 11,
    buildingKey: 'registrar',
    buildingLabel: 'Registration Office',
    roomLabel: 'Registration Office · Student Records Vault',
    floor: 0,
    position: extraRoomSpot('registrar', 3, 0, 0, 0.35),
    title: 'Stage 11 · Student ID Checksum',
    difficulty: 'Intermediate',
    prompt: 'Write a function `solve(n)` that returns the sum of all decimal digits of non-negative integer `n`.',
    examples: [
      { input: '2026', output: '10' },
      { input: '987', output: '24' },
    ],
    hint: 'Repeatedly take `n % 10` to get the last digit and integer-divide `n` by `10` until `n == 0`.',
    nextHintOnClear: 'Stage 11 Cleared! Pick up the CIT Building Key inside University Registrar office, then head east along Inner Cross Road to the 2F CIT Building.',
    spawnsKeyId: 'key-cit',
    starterCode: {
      python: 'def solve(n):\n    # Return sum of decimal digits of n\n    pass\n',
      cpp: 'int solve(int n) {\n    // Return sum of decimal digits of n\n    return 0;\n}\n',
      php: '<?php\nfunction solve($n) {\n    // Return sum of decimal digits of $n\n    return 0;\n}\n',
      c: 'int solve(int n) {\n    // Return sum of decimal digits of n\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(n):\n    s = 0\n    while n > 0:\n        s += n % 10\n        n //= 10\n    return s',
      cpp: 'int solve(int n) {\n    int s = 0;\n    while (n > 0) {\n        s += n % 10;\n        n /= 10;\n    }\n    return s;\n}',
      php: '<?php\nfunction solve($n) {\n    $s = 0;\n    while ($n > 0) {\n        $s += $n % 10;\n        $n = intdiv($n, 10);\n    }\n    return $s;\n}',
      c: 'int solve(int n) {\n    int s = 0;\n    while (n > 0) {\n        s += n % 10;\n        n /= 10;\n    }\n    return s;\n}',
    },
    tests: [
      { args: [2026], expected: 10 },
      { args: [987], expected: 24 },
      { args: [0], expected: 0 },
    ],
  },

  // STAGE 12: CIT Building (2F, North of Inner Cross Road east of Registrar)
  {
    id: 'ch-cit',
    stageIndex: 12,
    buildingKey: 'cit',
    buildingLabel: 'CIT Building',
    roomLabel: 'CIT Building · 2F Industrial Tech Shop',
    floor: 1,
    position: extraRoomSpot('cit', 3, 1, 0, 0.35),
    title: 'Stage 12 · Runner-Up Voltage Peak (2F)',
    difficulty: 'Intermediate',
    prompt: 'Write a function `solve(nums)` that returns the second-largest value in an array of `>= 2` distinct integers.',
    examples: [
      { input: '[10, 40, 25, 30]', output: '30' },
      { input: '[5, 9]', output: '5' },
    ],
    hint: 'Track two variables `first` and `second` in one pass, or sort descending and pick index 1.',
    nextHintOnClear: 'Stage 12 Cleared! Grab the Function Hall Key in 2F Electronics Lab, descend, and head south past the Roundabout to West Entrance Avenue -> Function Hall.',
    spawnsKeyId: 'key-function-hall',
    starterCode: {
      python: 'def solve(nums):\n    # Return second-largest distinct value\n    pass\n',
      cpp: 'int solve(vector<int>& nums) {\n    // Return second-largest distinct value\n    return 0;\n}\n',
      php: '<?php\nfunction solve($nums) {\n    // Return second-largest distinct value\n    return 0;\n}\n',
      c: 'int solve(int arr[], int n) {\n    // Return second-largest distinct value\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(nums):\n    s = sorted(nums, True)\n    return s[1]',
      cpp: 'int solve(vector<int>& nums) {\n    int first = INT_MIN, second = INT_MIN;\n    for (int x : nums) {\n        if (x > first) {\n            second = first;\n            first = x;\n        } else if (x > second) {\n            second = x;\n        }\n    }\n    return second;\n}',
      php: '<?php\nfunction solve($nums) {\n    $first = -2147483648;\n    $second = -2147483648;\n    foreach ($nums as $x) {\n        if ($x > $first) {\n            $second = $first;\n            $first = $x;\n        } else if ($x > $second) {\n            $second = $x;\n        }\n    }\n    return $second;\n}',
      c: 'int solve(int arr[], int n) {\n    int first = INT_MIN, second = INT_MIN;\n    for (int i = 0; i < n; i++) {\n        if (arr[i] > first) {\n            second = first;\n            first = arr[i];\n        } else if (arr[i] > second) {\n            second = arr[i];\n        }\n    }\n    return second;\n}',
    },
    tests: [
      { args: [[10, 40, 25, 30]], expected: 30 },
      { args: [[5, 9]], expected: 5 },
      { args: [[-10, -2, -50, -1]], expected: -2 },
    ],
  },

  // STAGE 13: Function Hall (Page 3 West Entrance Avenue north of Blue Building)
  {
    id: 'ch-function-hall',
    stageIndex: 13,
    buildingKey: 'function-hall',
    buildingLabel: 'Function Hall',
    roomLabel: 'Function Hall · Main Banquet & Stage',
    floor: 0,
    position: extraRoomSpot('function-hall', 3, 0, 0, 0.35),
    title: 'Stage 13 · VIP Ticket Band',
    difficulty: 'Intermediate',
    prompt: 'Write a function `solve(nums, low, high)` that counts how many numbers in `nums` satisfy `low <= x <= high`.',
    examples: [
      { input: '([3, 10, 15, 22, 8], 8, 15)', output: '3' },
      { input: '([1, 2, 100], 10, 20)', output: '0' },
    ],
    hint: 'Loop through nums and increment counter when x >= low and x <= high.',
    nextHintOnClear: 'Stage 13 Cleared! Collect the Campus Hostel Key in Function Hall · VIP & Speaker Lounge, then head northwest to West Loop Road -> Campus Hostel.',
    spawnsKeyId: 'key-hostel',
    starterCode: {
      python: 'def solve(nums, low, high):\n    # Count numbers in [low, high] inclusive\n    pass\n',
      cpp: 'int solve(vector<int>& nums, int low, int high) {\n    // Count numbers in [low, high] inclusive\n    return 0;\n}\n',
      php: '<?php\nfunction solve($nums, $low, $high) {\n    // Count numbers in [$low, $high] inclusive\n    return 0;\n}\n',
      c: 'int solve(int arr[], int low, int high) {\n    // Note: pass 3 params or arr.length; return count in [low, high]\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(nums, low, high):\n    c = 0\n    for x in nums:\n        if x >= low and x <= high:\n            c += 1\n    return c',
      cpp: 'int solve(vector<int>& nums, int low, int high) {\n    int c = 0;\n    for (int x : nums) if (x >= low && x <= high) c++;\n    return c;\n}',
      php: '<?php\nfunction solve($nums, $low, $high) {\n    $c = 0;\n    foreach ($nums as $x) { if ($x >= $low && $x <= $high) $c++; }\n    return $c;\n}',
      c: 'int solve(int arr[], int low, int high) {\n    int c = 0;\n    for (int i = 0; i < arr.length; i++) if (arr[i] >= low && arr[i] <= high) c++;\n    return c;\n}',
    },
    tests: [
      { args: [[3, 10, 15, 22, 8], 8, 15], expected: 3 },
      { args: [[1, 2, 100], 10, 20], expected: 0 },
      { args: [[5, 5, 6], 5, 5], expected: 2 },
    ],
  },

  // STAGE 14: Campus Hostel (2F)
  {
    id: 'ch-hostel',
    stageIndex: 14,
    buildingKey: 'hostel',
    buildingLabel: 'Campus Hostel',
    roomLabel: 'Campus Hostel · 2F Guest Suite 101',
    floor: 1,
    position: extraRoomSpot('hostel', 0, 1, 0, -0.2),
    title: 'Stage 14 · Room Keycard GCD (2F)',
    difficulty: 'Intermediate',
    prompt: 'Write a function `solve(a, b)` that returns the Greatest Common Divisor (GCD) of positive integers `a` and `b`.',
    examples: [
      { input: '(24, 36)', output: '12' },
      { input: '(17, 13)', output: '1' },
    ],
    hint: 'Use Euclid algorithm: while b != 0, replace (a, b) with (b, a % b), then return a.',
    nextHintOnClear: 'Stage 14 Cleared! Pick up the Campus Clinic Key in 2F Dining Room, descend, and head further north on West Loop Road to Campus Clinic.',
    spawnsKeyId: 'key-clinic',
    starterCode: {
      python: 'def solve(a, b):\n    # Return GCD of a and b\n    pass\n',
      cpp: 'int solve(int a, int b) {\n    // Return GCD of a and b\n    return 1;\n}\n',
      php: '<?php\nfunction solve($a, $b) {\n    // Return GCD of $a and $b\n    return 1;\n}\n',
      c: 'int solve(int a, int b) {\n    // Return GCD of a and b\n    return 1;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(a, b):\n    while b != 0:\n        a, b = b, a % b\n    return a',
      cpp: 'int solve(int a, int b) {\n    while (b != 0) {\n        int t = a % b;\n        a = b;\n        b = t;\n    }\n    return a;\n}',
      php: '<?php\nfunction solve($a, $b) {\n    while ($b != 0) {\n        $t = $a % $b;\n        $a = $b;\n        $b = $t;\n    }\n    return $a;\n}',
      c: 'int solve(int a, int b) {\n    while (b != 0) {\n        int t = a % b;\n        a = b;\n        b = t;\n    }\n    return a;\n}',
    },
    tests: [
      { args: [24, 36], expected: 12 },
      { args: [17, 13], expected: 1 },
      { args: [100, 25], expected: 25 },
    ],
  },

  // STAGE 15: Campus Clinic
  {
    id: 'ch-clinic',
    stageIndex: 15,
    buildingKey: 'clinic',
    buildingLabel: 'Campus Clinic',
    roomLabel: 'Campus Clinic · Treatment & Ward',
    floor: 0,
    position: extraRoomSpot('clinic', 3, 0, 0, 0.35),
    title: 'Stage 15 · Fibonacci Heart Monitor',
    difficulty: 'Intermediate',
    prompt: 'Write a function `solve(n)` that returns the `n`-th Fibonacci number where `solve(0) = 0`, `solve(1) = 1`, `solve(n) = solve(n-1) + solve(n-2)`.',
    examples: [
      { input: '6', output: '8' },
      { input: '0', output: '0' },
    ],
    hint: 'Use iterative variables a = 0, b = 1 and loop n times updating (a, b) = (b, a + b).',
    nextHintOnClear: 'Stage 15 Cleared! Grab the Foodtech Building Key in Clinic Pharmacy, then follow North Loop Road northeast to Foodtech Building.',
    spawnsKeyId: 'key-foodtech',
    starterCode: {
      python: 'def solve(n):\n    # Return nth Fibonacci number\n    pass\n',
      cpp: 'int solve(int n) {\n    // Return nth Fibonacci number\n    return 0;\n}\n',
      php: '<?php\nfunction solve($n) {\n    // Return nth Fibonacci number\n    return 0;\n}\n',
      c: 'int solve(int n) {\n    // Return nth Fibonacci number\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(n):\n    a, b = 0, 1\n    for i in range(n):\n        a, b = b, a + b\n    return a',
      cpp: 'int solve(int n) {\n    int a = 0, b = 1;\n    for (int i = 0; i < n; i++) {\n        int c = a + b;\n        a = b;\n        b = c;\n    }\n    return a;\n}',
      php: '<?php\nfunction solve($n) {\n    $a = 0;\n    $b = 1;\n    for ($i = 0; $i < $n; $i++) {\n        $c = $a + $b;\n        $a = $b;\n        $b = $c;\n    }\n    return $a;\n}',
      c: 'int solve(int n) {\n    int a = 0, b = 1;\n    for (int i = 0; i < n; i++) {\n        int c = a + b;\n        a = b;\n        b = c;\n    }\n    return a;\n}',
    },
    tests: [
      { args: [0], expected: 0 },
      { args: [6], expected: 8 },
      { args: [10], expected: 55 },
    ],
  },

  // STAGE 16: Foodtech Building
  {
    id: 'ch-foodtech',
    stageIndex: 16,
    buildingKey: 'foodtech',
    buildingLabel: 'Foodtech Building',
    roomLabel: 'Foodtech Building · Culinary Kitchen',
    floor: 0,
    position: extraRoomSpot('foodtech', 3, 0, 0, 0.35),
    title: 'Stage 16 · Lone Batch Seal (XOR)',
    difficulty: 'Advanced',
    prompt: 'Every crate ID except one appears twice in `nums`. Write `solve(nums)` to return the single unique integer using bitwise XOR.',
    examples: [
      { input: '[4, 1, 2, 1, 2]', output: '4' },
      { input: '[7]', output: '7' },
    ],
    hint: 'Since x ^ x == 0 and x ^ 0 == x, XORing all elements together isolates the single unique number.',
    nextHintOnClear: 'Stage 16 Cleared! Collect the College of Education Key in Foodtech Bakery Lab, then walk east along North Loop Road to College of Education.',
    spawnsKeyId: 'key-coe',
    starterCode: {
      python: 'def solve(nums):\n    # Return the single non-duplicate integer\n    pass\n',
      cpp: 'int solve(vector<int>& nums) {\n    // Return the single non-duplicate integer\n    return 0;\n}\n',
      php: '<?php\nfunction solve($nums) {\n    // Return the single non-duplicate integer\n    return 0;\n}\n',
      c: 'int solve(int arr[], int n) {\n    // Return the single non-duplicate integer\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(nums):\n    ans = 0\n    for x in nums:\n        ans ^= x\n    return ans',
      cpp: 'int solve(vector<int>& nums) {\n    int ans = 0;\n    for (int x : nums) ans ^= x;\n    return ans;\n}',
      php: '<?php\nfunction solve($nums) {\n    $ans = 0;\n    foreach ($nums as $x) { $ans ^= $x; }\n    return $ans;\n}',
      c: 'int solve(int arr[], int n) {\n    int ans = 0;\n    for (int i = 0; i < n; i++) ans ^= arr[i];\n    return ans;\n}',
    },
    tests: [
      { args: [[4, 1, 2, 1, 2]], expected: 4 },
      { args: [[7]], expected: 7 },
      { args: [[9, 3, 5, 9, 5]], expected: 3 },
    ],
  },

  // STAGE 17: College of Education
  {
    id: 'ch-coe',
    stageIndex: 17,
    buildingKey: 'coe',
    buildingLabel: 'College of Education',
    roomLabel: 'College of Education · EdTech & Microteaching Lab',
    floor: 0,
    position: coeSpot(-10.5, -2.6, 0.34),
    title: 'Stage 17 · Prime Signal Gate',
    difficulty: 'Advanced',
    prompt: 'Write a function `solve(n)` that returns `1` if integer `n` is a prime number, or `0` otherwise.',
    examples: [
      { input: '17', output: '1' },
      { input: '15', output: '0' },
    ],
    hint: 'Numbers <= 1 are not prime. Test divisors d from 2 up to d*d <= n: if n % d == 0, return 0.',
    nextHintOnClear: 'Stage 17 Cleared! Grab the OSAS Building Key in COE · East Lecture Room 2, then head southwest inside the West Inner Wing to OSAS Building.',
    spawnsKeyId: 'key-osas',
    starterCode: {
      python: 'def solve(n):\n    # Return 1 if n is prime, else 0\n    pass\n',
      cpp: 'int solve(int n) {\n    // Return 1 if n is prime, else 0\n    return 0;\n}\n',
      php: '<?php\nfunction solve($n) {\n    // Return 1 if $n is prime, else 0\n    return 0;\n}\n',
      c: 'int solve(int n) {\n    // Return 1 if n is prime, else 0\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(n):\n    if n < 2:\n        return 0\n    d = 2\n    while d * d <= n:\n        if n % d == 0:\n            return 0\n        d += 1\n    return 1',
      cpp: 'int solve(int n) {\n    if (n < 2) return 0;\n    for (int d = 2; d * d <= n; d++) if (n % d == 0) return 0;\n    return 1;\n}',
      php: '<?php\nfunction solve($n) {\n    if ($n < 2) return 0;\n    for ($d = 2; $d * $d <= $n; $d++) {\n        if ($n % $d == 0) return 0;\n    }\n    return 1;\n}',
      c: 'int solve(int n) {\n    if (n < 2) return 0;\n    for (int d = 2; d * d <= n; d++) if (n % d == 0) return 0;\n    return 1;\n}',
    },
    tests: [
      { args: [17], expected: 1 },
      { args: [2], expected: 1 },
      { args: [15], expected: 0 },
      { args: [1], expected: 0 },
    ],
  },

  // STAGE 18: OSAS Building (West Inner Wing rotated +PI/2)
  {
    id: 'ch-osas',
    stageIndex: 18,
    buildingKey: 'osas',
    buildingLabel: 'OSAS Building',
    roomLabel: 'OSAS Building · Scholarship & Grants',
    floor: 0,
    position: osasSpot(-9.2, -1.3, 0.14),
    title: 'Stage 18 · Roster Order Check',
    difficulty: 'Advanced',
    prompt: 'Write a function `solve(nums)` that returns `1` if `nums` is sorted in non-decreasing order (`nums[i] <= nums[i+1]`), else `0`.',
    examples: [
      { input: '[1, 2, 2, 7]', output: '1' },
      { input: '[3, 8, 5]', output: '0' },
    ],
    hint: 'Loop i from 1 to len-1; if nums[i] < nums[i-1], immediately return 0.',
    nextHintOnClear: 'Stage 18 Cleared! Pick up the Graduate School Key in OSAS Student Welfare Wing, then walk south down East Loop Road to the 2F Graduate School.',
    spawnsKeyId: 'key-graduate-school',
    starterCode: {
      python: 'def solve(nums):\n    # Return 1 if sorted ascending, else 0\n    pass\n',
      cpp: 'int solve(vector<int>& nums) {\n    // Return 1 if sorted ascending, else 0\n    return 1;\n}\n',
      php: '<?php\nfunction solve($nums) {\n    // Return 1 if sorted ascending, else 0\n    return 1;\n}\n',
      c: 'int solve(int arr[], int n) {\n    // Return 1 if sorted ascending, else 0\n    return 1;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(nums):\n    for i in range(1, len(nums)):\n        if nums[i] < nums[i - 1]:\n            return 0\n    return 1',
      cpp: 'int solve(vector<int>& nums) {\n    for (int i = 1; i < nums.size(); i++) {\n        if (nums[i] < nums[i - 1]) return 0;\n    }\n    return 1;\n}',
      php: '<?php\nfunction solve($nums) {\n    for ($i = 1; $i < count($nums); $i++) {\n        if ($nums[$i] < $nums[$i - 1]) return 0;\n    }\n    return 1;\n}',
      c: 'int solve(int arr[], int n) {\n    for (int i = 1; i < n; i++) {\n        if (arr[i] < arr[i - 1]) return 0;\n    }\n    return 1;\n}',
    },
    tests: [
      { args: [[1, 2, 2, 7]], expected: 1 },
      { args: [[3, 8, 5]], expected: 0 },
      { args: [[10]], expected: 1 },
    ],
  },

  // STAGE 19: Graduate School (2F)
  {
    id: 'ch-graduate-school',
    stageIndex: 19,
    buildingKey: 'graduate-school',
    buildingLabel: 'Graduate School',
    roomLabel: 'Graduate School · 2F Seminar Hall A',
    floor: 1,
    position: extraRoomSpot('graduate-school', 3, 1, 0, 0.35),
    title: 'Stage 19 · Distinct Thesis Codes (2F)',
    difficulty: 'Advanced',
    prompt: 'Write a function `solve(nums)` that returns the number of distinct integers present in `nums`.',
    examples: [
      { input: '[5, 2, 5, 8, 2, 9]', output: '4' },
      { input: '[1, 1, 1]', output: '1' },
    ],
    hint: 'Keep a seen array (or sort a copy and count when nums[i] != nums[i-1]).',
    nextHintOnClear: 'Stage 19 Cleared! Collect the Engineering Building Key from the 2F Grad Dean Office desk, descend, and head south to College of Engineering.',
    spawnsKeyId: 'key-engineering',
    starterCode: {
      python: 'def solve(nums):\n    # Return count of unique numbers\n    pass\n',
      cpp: 'int solve(vector<int>& nums) {\n    // Return count of unique numbers\n    return 0;\n}\n',
      php: '<?php\nfunction solve($nums) {\n    // Return count of unique numbers\n    return 0;\n}\n',
      c: 'int solve(int arr[], int n) {\n    // Return count of unique numbers\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(nums):\n    seen = []\n    for x in nums:\n        if x not in seen:\n            seen.append(x)\n    return len(seen)',
      cpp: 'int solve(vector<int>& nums) {\n    int count = 0;\n    for (int i = 0; i < nums.size(); i++) {\n        int dup = 0;\n        for (int j = 0; j < i; j++) {\n            if (nums[j] == nums[i]) dup = 1;\n        }\n        if (dup == 0) count++;\n    }\n    return count;\n}',
      php: '<?php\nfunction solve($nums) {\n    $seen = [];\n    foreach ($nums as $x) {\n        if (!in_array($x, $seen)) array_push($seen, $x);\n    }\n    return count($seen);\n}',
      c: 'int solve(int arr[], int n) {\n    int count = 0;\n    for (int i = 0; i < n; i++) {\n        int dup = 0;\n        for (int j = 0; j < i; j++) {\n            if (arr[j] == arr[i]) dup = 1;\n        }\n        if (dup == 0) count++;\n    }\n    return count;\n}',
    },
    tests: [
      { args: [[5, 2, 5, 8, 2, 9]], expected: 4 },
      { args: [[1, 1, 1]], expected: 1 },
      { args: [[4, 7, 11]], expected: 3 },
    ],
  },

  // STAGE 20: College of Engineering
  {
    id: 'ch-engineering',
    stageIndex: 20,
    buildingKey: 'engineering',
    buildingLabel: 'College of Engineering',
    roomLabel: 'College of Engineering · Civil & Surveying Lab',
    floor: 0,
    position: extraRoomSpot('engineering', 3, 0, 0, 0.35),
    title: 'Stage 20 · Relay Bit Popcount',
    difficulty: 'Advanced',
    prompt: 'Write a function `solve(n)` that returns the number of `1` bits in the binary representation of non-negative integer `n`.',
    examples: [
      { input: '13', output: '3' },
      { input: '0', output: '0' },
    ],
    hint: 'Check `n % 2` (or `n & 1`) in a loop while integer-dividing `n` by 2.',
    nextHintOnClear: 'Stage 20 Cleared! Grab the Computer Lab Key in AutoCAD Lab, then head south along East Loop Road to the Computer Lab.',
    spawnsKeyId: 'key-computer-lab',
    starterCode: {
      python: 'def solve(n):\n    # Return count of 1 bits in binary n\n    pass\n',
      cpp: 'int solve(int n) {\n    // Return count of 1 bits in binary n\n    return 0;\n}\n',
      php: '<?php\nfunction solve($n) {\n    // Return count of 1 bits in binary $n\n    return 0;\n}\n',
      c: 'int solve(int n) {\n    // Return count of 1 bits in binary n\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(n):\n    bits = 0\n    while n > 0:\n        bits += n % 2\n        n //= 2\n    return bits',
      cpp: 'int solve(int n) {\n    int bits = 0;\n    while (n > 0) {\n        bits += n % 2;\n        n /= 2;\n    }\n    return bits;\n}',
      php: '<?php\nfunction solve($n) {\n    $bits = 0;\n    while ($n > 0) {\n        $bits += $n % 2;\n        $n = intdiv($n, 2);\n    }\n    return $bits;\n}',
      c: 'int solve(int n) {\n    int bits = 0;\n    while (n > 0) {\n        bits += n % 2;\n        n /= 2;\n    }\n    return bits;\n}',
    },
    tests: [
      { args: [13], expected: 3 },
      { args: [0], expected: 0 },
      { args: [255], expected: 8 },
    ],
  },

  // STAGE 21: Computer Lab
  {
    id: 'ch-computer-lab',
    stageIndex: 21,
    buildingKey: 'computer-lab',
    buildingLabel: 'Computer Lab',
    roomLabel: 'Computer Lab · Room 4 (Computers)',
    floor: 0,
    position: comlabSpot(6.9, -2.1),
    title: 'Stage 21 · Missing Kernel Port (0..N)',
    difficulty: 'Advanced',
    prompt: 'Array `nums` has length `n` and contains `n` distinct numbers taken from `0..n`. Write `solve(nums)` to return the one missing number.',
    examples: [
      { input: '[3, 0, 1]', output: '2' },
      { input: '[0, 1]', output: '2' },
    ],
    hint: 'Compute expected sum `n * (n + 1) // 2` and subtract the sum of `nums`.',
    nextHintOnClear: 'Stage 21 Cleared! Pick up the 3F House Master Key in Computer Lab Room 1, then enter the East Woods trail (Z=91 east of Blue & Yellow Buildings) to unlock the 3F Haunted House!',
    spawnsKeyId: 'key-house',
    starterCode: {
      python: 'def solve(nums):\n    # Return the missing integer from 0..len(nums)\n    pass\n',
      cpp: 'int solve(vector<int>& nums) {\n    // Return the missing integer from 0..nums.size()\n    return 0;\n}\n',
      php: '<?php\nfunction solve($nums) {\n    // Return the missing integer from 0..count($nums)\n    return 0;\n}\n',
      c: 'int solve(int arr[], int n) {\n    // Return the missing integer from 0..n\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(nums):\n    n = len(nums)\n    expected = n * (n + 1) // 2\n    return expected - sum(nums)',
      cpp: 'int solve(vector<int>& nums) {\n    int n = nums.size();\n    int expected = n * (n + 1) / 2;\n    int total = 0;\n    for (int x : nums) total += x;\n    return expected - total;\n}',
      php: '<?php\nfunction solve($nums) {\n    $n = count($nums);\n    $expected = intdiv($n * ($n + 1), 2);\n    return $expected - array_sum($nums);\n}',
      c: 'int solve(int arr[], int n) {\n    int expected = n * (n + 1) / 2;\n    int total = 0;\n    for (int i = 0; i < n; i++) total += arr[i];\n    return expected - total;\n}',
    },
    tests: [
      { args: [[3, 0, 1]], expected: 2 },
      { args: [[0, 1]], expected: 2 },
      { args: [[9, 6, 4, 2, 3, 5, 7, 0, 1]], expected: 8 },
    ],
  },

  // STAGE 22A: 3F House - 1F Kitchen
  {
    id: 'ch-house-1f',
    stageIndex: 22,
    buildingKey: 'house',
    buildingLabel: '3F Haunted House',
    roomLabel: '3F House · 1F Kitchen',
    floor: 0,
    position: houseSpot(-2.6, 2.2, 0),
    title: 'House Challenge 1F · Balanced Locks',
    difficulty: 'Advanced',
    prompt: 'Write `solve(s)` returning `1` if brackets `()[]{}` in string `s` are balanced and properly nested, else `0`.',
    examples: [
      { input: '"({[]})"', output: '1' },
      { input: '"([)]"', output: '0' },
    ],
    hint: 'Use a stack array: push opening brackets, and on a closing bracket pop and verify it matches the matching opener.',
    nextHintOnClear: '1F Firewall Cleared! Climb the staircase to the 2nd Floor (`2F Library`) to breach the second firewall.',
    starterCode: {
      python: 'def solve(s):\n    # Return 1 if brackets ()[]{} are valid/balanced, else 0\n    pass\n',
      cpp: 'int solve(string s) {\n    // Return 1 if brackets ()[]{} are valid/balanced, else 0\n    return 0;\n}\n',
      php: '<?php\nfunction solve($s) {\n    // Return 1 if brackets ()[]{} are valid/balanced, else 0\n    return 0;\n}\n',
      c: 'int solve(const char* s) {\n    // Return 1 if brackets ()[]{} are valid/balanced, else 0\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(s):\n    stack = []\n    for ch in s:\n        if ch == "(" or ch == "[" or ch == "{":\n            stack.append(ch)\n        else:\n            if len(stack) == 0:\n                return 0\n            top = stack[len(stack) - 1]\n            if (ch == ")" and top != "(") or (ch == "]" and top != "[") or (ch == "}" and top != "{"):\n                return 0\n            stack.pop()\n    return 1 if len(stack) == 0 else 0',
      cpp: 'int solve(string s) {\n    vector<char> st;\n    for (char ch : s) {\n        if (ch == \'(\' || ch == \'[\' || ch == \'{\') {\n            st.push_back(ch);\n        } else {\n            if (st.empty()) return 0;\n            char top = st.back();\n            if ((ch == \')\' && top != \'(\') || (ch == \']\' && top != \'[\') || (ch == \'}\' && top != \'{\')) return 0;\n            st.pop_back();\n        }\n    }\n    return st.empty() ? 1 : 0;\n}',
      php: '<?php\nfunction solve($s) {\n    $st = [];\n    for ($i = 0; $i < strlen($s); $i++) {\n        $ch = $s[$i];\n        if ($ch == "(" || $ch == "[" || $ch == "{") {\n            array_push($st, $ch);\n        } else {\n            if (count($st) == 0) return 0;\n            $top = array_pop($st);\n            if (($ch == ")" && $top != "(") || ($ch == "]" && $top != "[") || ($ch == "}" && $top != "{")) return 0;\n        }\n    }\n    return count($st) == 0 ? 1 : 0;\n}',
      c: 'int solve(const char* s) {\n    char st[1024];\n    int sp = 0;\n    for (int i = 0; i < strlen(s); i++) {\n        char ch = s[i];\n        if (ch == \'(\' || ch == \'[\' || ch == \'{\') {\n            st[sp++] = ch;\n        } else {\n            if (sp == 0) return 0;\n            char top = st[--sp];\n            if ((ch == \')\' && top != \'(\') || (ch == \']\' && top != \'[\') || (ch == \'}\' && top != \'{\')) return 0;\n        }\n    }\n    return sp == 0 ? 1 : 0;\n}',
    },
    tests: [
      { args: ['({[]})'], expected: 1 },
      { args: ['([)]'], expected: 0 },
      { args: ['()[]{}'], expected: 1 },
      { args: ['((('], expected: 0 },
    ],
  },

  // STAGE 22B: 3F House - 2F Library
  {
    id: 'ch-house-2f',
    stageIndex: 22,
    buildingKey: 'house',
    buildingLabel: '3F Haunted House',
    roomLabel: '3F House · 2F Library',
    floor: 1,
    position: houseSpot(3.4, -4.1, 1),
    requiresChallengeId: 'ch-house-1f',
    title: 'House Challenge 2F · Kadane Maximum Surge',
    difficulty: 'Advanced',
    prompt: 'Write `solve(nums)` to return the maximum sum of any non-empty contiguous subarray inside `nums`.',
    examples: [
      { input: '[-2, 1, -3, 4, -1, 2, 1, -5, 4]', output: '6' },
      { input: '[-5, -2, -9]', output: '-2' },
    ],
    hint: 'Use Kadane algorithm: cur = max(x, cur + x) and best = max(best, cur) starting from nums[0].',
    nextHintOnClear: '2F Firewall Cleared! Ascend to the 3rd Floor (`3F Attic Study`) for the hardest FINAL challenge!',
    starterCode: {
      python: 'def solve(nums):\n    # Return maximum contiguous subarray sum\n    pass\n',
      cpp: 'int solve(vector<int>& nums) {\n    // Return maximum contiguous subarray sum\n    return 0;\n}\n',
      php: '<?php\nfunction solve($nums) {\n    // Return maximum contiguous subarray sum\n    return 0;\n}\n',
      c: 'int solve(int arr[], int n) {\n    // Return maximum contiguous subarray sum\n    return 0;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(nums):\n    cur = nums[0]\n    best = nums[0]\n    for i in range(1, len(nums)):\n        if cur + nums[i] > nums[i]:\n            cur = cur + nums[i]\n        else:\n            cur = nums[i]\n        if cur > best:\n            best = cur\n    return best',
      cpp: 'int solve(vector<int>& nums) {\n    int cur = nums[0], best = nums[0];\n    for (int i = 1; i < nums.size(); i++) {\n        cur = cur + nums[i] > nums[i] ? cur + nums[i] : nums[i];\n        if (cur > best) best = cur;\n    }\n    return best;\n}',
      php: '<?php\nfunction solve($nums) {\n    $cur = $nums[0];\n    $best = $nums[0];\n    for ($i = 1; $i < count($nums); $i++) {\n        $cur = ($cur + $nums[$i] > $nums[$i]) ? ($cur + $nums[$i]) : $nums[$i];\n        if ($cur > $best) $best = $cur;\n    }\n    return $best;\n}',
      c: 'int solve(int arr[], int n) {\n    int cur = arr[0], best = arr[0];\n    for (int i = 1; i < n; i++) {\n        cur = cur + arr[i] > arr[i] ? cur + arr[i] : arr[i];\n        if (cur > best) best = cur;\n    }\n    return best;\n}',
    },
    tests: [
      { args: [[-2, 1, -3, 4, -1, 2, 1, -5, 4]], expected: 6 },
      { args: [[-5, -2, -9]], expected: -2 },
      { args: [[5, 4, -1, 7, 8]], expected: 23 },
    ],
  },

  // STAGE 22C: 3F House - 3F Attic Study (FINAL BOSS -> SPAWNS MAIN GATE MASTER KEY!)
  {
    id: 'ch-house-3f',
    stageIndex: 22,
    buildingKey: 'house',
    buildingLabel: '3F Haunted House',
    roomLabel: '3F House · 3F Attic Study',
    floor: 2,
    position: houseSpot(3.3, -2.2, 2),
    isBoss: true,
    requiresChallengeId: 'ch-house-2f',
    title: 'FINAL BOSS (3F) · Minimum Coin Lock',
    difficulty: 'Final Boss',
    prompt: 'Given positive coin denominations `coins` and target integer `amount`, return the fewest coins needed to make `amount` exactly, or `-1` if impossible.',
    examples: [
      { input: '([1, 2, 5], 11)', output: '3' },
      { input: '([2], 3)', output: '-1' },
    ],
    hint: 'Bottom-up DP: initialize dp[0]=0 and dp[1..amount]=amount+1. For each x from 1..amount and each c in coins where c <= x, set dp[x] = min(dp[x], dp[x - c] + 1).',
    nextHintOnClear: 'FINAL BOSS DEFEATED! Collect the Main Gate Master Key inside 3F Bedroom on this floor, descend to 1F, and run south across the Bridge to the DEBESMSCAT Main Gate (z = 324) to escape!',
    spawnsKeyId: 'key-main-gate',
    starterCode: {
      python: 'def solve(coins, amount):\n    # Dynamic programming: fewest coins for amount, or -1\n    pass\n',
      cpp: 'int solve(vector<int>& coins, int amount) {\n    // Dynamic programming: fewest coins for amount, or -1\n    return -1;\n}\n',
      php: '<?php\nfunction solve($coins, $amount) {\n    // Dynamic programming: fewest coins for $amount, or -1\n    return -1;\n}\n',
      c: 'int solve(int coins[], int amount) {\n    // Dynamic programming: use coins.length for number of coin types, return fewest or -1\n    return -1;\n}\n',
    },
    sampleSolution: {
      python: 'def solve(coins, amount):\n    inf = amount + 1\n    dp = [inf] * (amount + 1)\n    dp[0] = 0\n    for x in range(1, amount + 1):\n        for c in coins:\n            if c <= x and dp[x - c] + 1 < dp[x]:\n                dp[x] = dp[x - c] + 1\n    return dp[amount] if dp[amount] <= amount else -1',
      cpp: 'int solve(vector<int>& coins, int amount) {\n    int inf = amount + 1;\n    vector<int> dp(amount + 1, inf);\n    dp[0] = 0;\n    for (int x = 1; x <= amount; x++) {\n        for (int c : coins) {\n            if (c <= x && dp[x - c] + 1 < dp[x]) dp[x] = dp[x - c] + 1;\n        }\n    }\n    return dp[amount] <= amount ? dp[amount] : -1;\n}',
      php: '<?php\nfunction solve($coins, $amount) {\n    $inf = $amount + 1;\n    $dp = [];\n    for ($i = 0; $i <= $amount; $i++) $dp[$i] = $inf;\n    $dp[0] = 0;\n    for ($x = 1; $x <= $amount; $x++) {\n        foreach ($coins as $c) {\n            if ($c <= $x && $dp[$x - $c] + 1 < $dp[$x]) $dp[$x] = $dp[$x - $c] + 1;\n        }\n    }\n    return $dp[$amount] <= $amount ? $dp[$amount] : -1;\n}',
      c: 'int solve(int coins[], int amount) {\n    int inf = amount + 1;\n    int dp[500];\n    for (int i = 0; i <= amount; i++) dp[i] = inf;\n    dp[0] = 0;\n    for (int x = 1; x <= amount; x++) {\n        for (int j = 0; j < coins.length; j++) {\n            int c = coins[j];\n            if (c <= x && dp[x - c] + 1 < dp[x]) dp[x] = dp[x - c] + 1;\n        }\n    }\n    return dp[amount] <= amount ? dp[amount] : -1;\n}',
    },
    tests: [
      { args: [[1, 2, 5], 11], expected: 3 },
      { args: [[2], 3], expected: -1 },
      { args: [[1, 3, 4], 6], expected: 2 },
      { args: [[2, 5, 10], 0], expected: 0 },
    ],
  },
];

export const CAMPUS_CAMPAIGN_STAGES: readonly CampusCampaignStage[] = [
  { stageNumber: 1, buildingKey: 'student-center', buildingLabel: 'Student Center', keyId: 'key-student-center', keyName: 'Student Center Key', floorTag: '1F', hintToReach: 'Page 1 Inner Access Road behind the Rice Field (Z=256).', challengeIds: ['ch-student-center'] },
  { stageNumber: 2, buildingKey: 'annex', buildingLabel: 'Annex Building', keyId: 'key-annex', keyName: 'Annex Building Key', floorTag: '1F', hintToReach: 'Page 1 Inner Access Road north of the Park turnoff (Z=281.5).', challengeIds: ['ch-annex'] },
  { stageNumber: 3, buildingKey: 'abe', buildingLabel: 'ABE Building', keyId: 'key-abe', keyName: 'ABE Building Key', floorTag: '2F', hintToReach: 'Page 2 East Entrance Avenue north of River Bridge.', challengeIds: ['ch-abe'] },
  { stageNumber: 4, buildingKey: 'yellow-bldg', buildingLabel: 'Yellow Building', keyId: 'key-yellow-bldg', keyName: 'Yellow Building Key', floorTag: '2F', hintToReach: 'Page 3 East Entrance Avenue north of ABE Building.', challengeIds: ['ch-yellow-bldg'] },
  { stageNumber: 5, buildingKey: 'sciencelab', buildingLabel: 'Science Lab Building', keyId: 'key-sciencelab', keyName: 'Science Lab Key', floorTag: '2F', hintToReach: 'Page 2 West Entrance Avenue north of Classroom 2F.', challengeIds: ['ch-sciencelab'] },
  { stageNumber: 6, buildingKey: 'blue-bldg', buildingLabel: 'Blue Building', keyId: 'key-blue-bldg', keyName: 'Blue Building Key', floorTag: '2F', hintToReach: 'Page 3 West Entrance Avenue between CCIT and Function Hall.', challengeIds: ['ch-blue-bldg'] },
  { stageNumber: 7, buildingKey: 'ccit', buildingLabel: 'CCIT Building', keyId: 'key-ccit', keyName: 'CCIT Building Key', floorTag: '2F', hintToReach: 'Page 3 West Entrance Avenue between Science Lab and Blue Bldg.', challengeIds: ['ch-ccit'] },
  { stageNumber: 8, buildingKey: 'old-library', buildingLabel: 'Old Library', keyId: 'key-old-library', keyName: 'Old Library Key', floorTag: '2F', hintToReach: 'Page 3 East Entrance Avenue approaching Roundabout.', challengeIds: ['ch-old-library'] },
  { stageNumber: 9, buildingKey: 'plaza', buildingLabel: '2F Campus Plaza', keyId: 'key-plaza', keyName: '2F Campus Plaza Key', floorTag: '2F', hintToReach: 'Directly north of the Plaza Roundabout and 6 Stands.', challengeIds: ['ch-plaza'] },
  { stageNumber: 10, buildingKey: 'library', buildingLabel: 'General Library', keyId: 'key-library', keyName: 'General Library Key', floorTag: '1F', hintToReach: 'North of Plaza Inner Cross Road (west block).', challengeIds: ['ch-library'] },
  { stageNumber: 11, buildingKey: 'registrar', buildingLabel: 'Registration Office', keyId: 'key-registrar', keyName: 'Registration Office Key', floorTag: '1F', hintToReach: 'North of Plaza Inner Cross Road (center block).', challengeIds: ['ch-registrar'] },
  { stageNumber: 12, buildingKey: 'cit', buildingLabel: 'CIT Building', keyId: 'key-cit', keyName: 'CIT Building Key', floorTag: '2F', hintToReach: 'North of Plaza Inner Cross Road east of Registrar.', challengeIds: ['ch-cit'] },
  { stageNumber: 13, buildingKey: 'function-hall', buildingLabel: 'Function Hall', keyId: 'key-function-hall', keyName: 'Function Hall Key', floorTag: '2F', hintToReach: 'Page 3 West Entrance Avenue north of Blue Building.', challengeIds: ['ch-function-hall'] },
  { stageNumber: 14, buildingKey: 'hostel', buildingLabel: 'Campus Hostel', keyId: 'key-hostel', keyName: 'Campus Hostel Key', floorTag: '2F', hintToReach: 'Outer West Support Wing on West Loop Road.', challengeIds: ['ch-hostel'] },
  { stageNumber: 15, buildingKey: 'clinic', buildingLabel: 'Campus Clinic', keyId: 'key-clinic', keyName: 'Campus Clinic Key', floorTag: '1F', hintToReach: 'Northwest Wing on West Loop Road.', challengeIds: ['ch-clinic'] },
  { stageNumber: 16, buildingKey: 'foodtech', buildingLabel: 'Foodtech Building', keyId: 'key-foodtech', keyName: 'Foodtech Building Key', floorTag: '1F', hintToReach: 'East Inner Wing north of Computer Lab.', challengeIds: ['ch-foodtech'] },
  { stageNumber: 17, buildingKey: 'coe', buildingLabel: 'College of Education', keyId: 'key-coe', keyName: 'College of Education Key', floorTag: '1F', hintToReach: 'North Campus Apex above North Loop Road (Z=-126.5).', challengeIds: ['ch-coe'] },
  { stageNumber: 18, buildingKey: 'osas', buildingLabel: 'OSAS Building', keyId: 'key-osas', keyName: 'OSAS Building Key', floorTag: '1F', hintToReach: 'West Inner Wing north of NSTP facing West Loop Road.', challengeIds: ['ch-osas'] },
  { stageNumber: 19, buildingKey: 'graduate-school', buildingLabel: 'Graduate School', keyId: 'key-graduate-school', keyName: 'Graduate School Key', floorTag: '2F', hintToReach: 'Outer East Wing north section.', challengeIds: ['ch-graduate-school'] },
  { stageNumber: 20, buildingKey: 'engineering', buildingLabel: 'College of Engineering', keyId: 'key-engineering', keyName: 'Engineering Building Key', floorTag: '1F', hintToReach: 'Outer East Wing south of Graduate School.', challengeIds: ['ch-engineering'] },
  { stageNumber: 21, buildingKey: 'computer-lab', buildingLabel: 'Computer Lab', keyId: 'key-computer-lab', keyName: 'Computer Lab Key', floorTag: '1F', hintToReach: 'East Inner Wing south of Foodtech Building.', challengeIds: ['ch-computer-lab'] },
  { stageNumber: 22, buildingKey: 'house', buildingLabel: '3F Haunted House (Final)', keyId: 'key-house', keyName: '3F House Master Key', floorTag: '1F -> 3F', hintToReach: 'Follow East Woods Paved Road (Z=91) east past Yellow & Old Library to the woods trail.', challengeIds: ['ch-house-1f', 'ch-house-2f', 'ch-house-3f'] },
];

export function isChallengeAvailable(
  challenge: CampusChallengeSpec,
  solvedChallengeIds: ReadonlySet<string>
): boolean {
  if (!challenge.requiresChallengeId) return true;
  return solvedChallengeIds.has(challenge.requiresChallengeId);
}

export function isBagPickupVisible(
  pickup: CampusBagItemPickup,
  collectedBagItems: ReadonlySet<BagItemKind>
): boolean {
  if (collectedBagItems.has(pickup.itemKind)) return false;
  if (!pickup.requiresBagItem) return true;
  return collectedBagItems.has(pickup.requiresBagItem);
}

export function isKeyPickupVisible(
  pickup: CampusKeyPickupSpec,
  collectedKeyIds: ReadonlySet<string>,
  solvedChallengeIds: ReadonlySet<string>,
  collectedBagItems: ReadonlySet<BagItemKind> = new Set()
): boolean {
  if (collectedKeyIds.has(pickup.id)) return false;
  if (pickup.requiredBagItem && !collectedBagItems.has(pickup.requiredBagItem)) return false;
  if (!pickup.requiredChallengeId) return true;
  return solvedChallengeIds.has(pickup.requiredChallengeId);
}

export function findNearestCampusPrompt(
  px: number,
  pz: number,
  floor: FloorIndex,
  state: {
    collectedBagItems: ReadonlySet<BagItemKind>;
    collectedClueIds?: ReadonlySet<string>;
    collectedBatteryIds?: ReadonlySet<string>;
    flippedBreakerIds?: ReadonlySet<string>;
    collectedKeyIds: ReadonlySet<string>;
    unlockedDoorIds: ReadonlySet<string>;
    solvedChallengeIds: ReadonlySet<string>;
    gateUnlocked: boolean;
  }
): CampusInteractPrompt | null {
  let best: CampusInteractPrompt | null = null;
  let bestDist = Infinity;

  // 1. Visible Bag items (Flashlight -> Campus Map)
  for (const item of STARTER_BAG_PICKUPS) {
    if (item.floor !== floor || !isBagPickupVisible(item, state.collectedBagItems)) continue;
    const d = Math.hypot(item.position[0] - px, item.position[2] - pz);
    if (d <= 2.35 && d < bestDist) {
      bestDist = d;
      best = { kind: 'bag-item', item, distance: d };
    }
  }

  // 1b. Scattered Paper Clues / Notes on current floor
  if (state.collectedClueIds) {
    for (const clue of CAMPUS_PAPER_CLUES) {
      if (clue.floor !== floor || state.collectedClueIds.has(clue.id)) continue;
      const d = Math.hypot(clue.position[0] - px, clue.position[2] - pz);
      if (d <= 2.35 && d < bestDist) {
        bestDist = d;
        best = { kind: 'paper-clue', clue, distance: d };
      }
    }
  }

  // 1c. Grounded Battery Packs on current floor
  if (state.collectedBatteryIds) {
    for (const bp of CAMPUS_BATTERY_PACKS) {
      if (bp.floor !== floor || state.collectedBatteryIds.has(bp.id)) continue;
      const d = Math.hypot(bp.position[0] - px, bp.position[2] - pz);
      if (d <= 2.35 && d < bestDist) {
        bestDist = d;
        best = { kind: 'battery-pack', batteryPack: bp, distance: d };
      }
    }
  }

  // 1d. Building Breaker Boxes on current floor
  if (state.flippedBreakerIds) {
    for (const brk of CAMPUS_BREAKER_BOXES) {
      if (brk.floor !== floor || state.flippedBreakerIds.has(brk.id)) continue;
      const d = Math.hypot(brk.position[0] - px, brk.position[2] - pz);
      if (d <= 2.4 && d < bestDist) {
        bestDist = d;
        best = { kind: 'breaker-box', breaker: brk, flipped: false, distance: d };
      }
    }
  }

  // 2. Visible Keys on current floor
  for (const kp of CAMPUS_KEY_PICKUPS) {
    if (kp.floor !== floor) continue;
    if (!isKeyPickupVisible(kp, state.collectedKeyIds, state.solvedChallengeIds, state.collectedBagItems)) continue;
    const d = Math.hypot(kp.position[0] - px, kp.position[2] - pz);
    if (d <= 2.4 && d < bestDist) {
      bestDist = d;
      best = { kind: 'key', keyPickup: kp, distance: d };
    }
  }

  // 3. Code Terminals on current floor
  for (const ch of CAMPUS_CODE_CHALLENGES) {
    if (ch.floor !== floor) continue;
    const d = Math.hypot(ch.position[0] - px, ch.position[2] - pz);
    if (d <= 2.5 && d < bestDist) {
      bestDist = d;
      const reqBreaker = state.flippedBreakerIds
        ? getRequiredBreakerForChallenge(ch.id, state.flippedBreakerIds)
        : null;
      best = {
        kind: 'terminal',
        challenge: ch,
        solved: state.solvedChallengeIds.has(ch.id),
        unlocked: isChallengeAvailable(ch, state.solvedChallengeIds),
        breakerTripped: Boolean(reqBreaker),
        requiredBreakerLabel: reqBreaker?.label,
        distance: d,
      };
    }
  }

  // 4. Locked Building Entrance Doors on ground floor
  if (floor === 0) {
    for (const door of CAMPUS_LOCKED_DOOR_SPECS) {
      if (state.unlockedDoorIds.has(door.id)) continue;
      const d = Math.hypot(door.doorX - px, door.doorZ - pz);
      if (d <= 2.45 && d < bestDist) {
        bestDist = d;
        best = {
          kind: 'locked-door',
          door,
          hasKey: state.collectedKeyIds.has(door.keyId),
          distance: d,
        };
      }
    }

    // 5. Main Gate Lock Panel at (0, z = 190)
    const gateDist = Math.hypot(px - 0, pz - CAMPUS_ROAD_BOUNDS.gateZ);
    if (gateDist <= 3.1 && !state.gateUnlocked && gateDist < bestDist) {
      best = {
        kind: 'main-gate',
        hasMasterKey: state.collectedKeyIds.has('key-main-gate'),
        gateUnlocked: state.gateUnlocked,
        distance: gateDist,
      };
    }
  }

  return best;
}

export function getActiveObjectiveHint(state: {
  collectedBagItems?: ReadonlySet<BagItemKind>;
  flippedBreakerIds?: ReadonlySet<string>;
  collectedKeyIds: ReadonlySet<string>;
  unlockedDoorIds: ReadonlySet<string>;
  solvedChallengeIds: ReadonlySet<string>;
  gateUnlocked: boolean;
}): { title: string; detail: string; buildingKey?: CampusBuildingKey | 'main-gate' } {
  if (state.gateUnlocked) {
    return {
      title: 'Main Gate Open — Escape Campus!',
      detail: 'Walk south through the open DEBESMSCAT Main Gate to escape into the night.',
      buildingKey: 'main-gate',
    };
  }
  if (state.collectedKeyIds.has('key-main-gate')) {
    return {
      title: 'Unlock the Main Gate',
      detail: 'Carry the Main Gate Master Key south down Entrance Avenue and unlock the chained Main Gate.',
      buildingKey: 'main-gate',
    };
  }
  if (state.solvedChallengeIds.has('ch-house-3f')) {
    return {
      title: 'Collect Main Gate Master Key (3F)',
      detail: 'Pick up the Main Gate Master Key inside 3F Bedroom on the 3rd Floor of the Haunted House!',
      buildingKey: 'house',
    };
  }

  const bag = state.collectedBagItems;
  if (bag && !bag.has('flashlight')) {
    const fl = STARTER_BAG_PICKUPS.find((p) => p.itemKind === 'flashlight')!;
    return {
      title: 'Search for Tactical Flashlight',
      detail: fl.locationHint,
    };
  }
  if (bag && !bag.has('map')) {
    const mp = STARTER_BAG_PICKUPS.find((p) => p.itemKind === 'map')!;
    return {
      title: 'Search for Campus Map',
      detail: mp.locationHint,
    };
  }

  for (const stage of CAMPUS_CAMPAIGN_STAGES) {
    const allSolved = stage.challengeIds.every((id) => state.solvedChallengeIds.has(id));
    if (allSolved) continue;

    if (!state.collectedKeyIds.has(stage.keyId)) {
      const keySpec = CAMPUS_KEY_PICKUPS.find((k) => k.id === stage.keyId)!;
      return {
        title: `Find ${stage.keyName}`,
        detail: keySpec.locationHint,
        buildingKey: stage.buildingKey,
      };
    }

    const doors = CAMPUS_LOCKED_DOOR_SPECS.filter((d) => d.buildingKey === stage.buildingKey);
    const doorOpen = doors.every((d) => state.unlockedDoorIds.has(d.id));
    if (!doorOpen) {
      return {
        title: `Unlock ${stage.buildingLabel}`,
        detail: `Go to ${stage.buildingLabel} (${stage.hintToReach}) and press [E] at the entrance to unlock it.`,
        buildingKey: stage.buildingKey,
      };
    }

    const nextChId = stage.challengeIds.find((id) => !state.solvedChallengeIds.has(id))!;
    const ch = CAMPUS_CODE_CHALLENGES.find((c) => c.id === nextChId)!;
    const reqBreaker = state.flippedBreakerIds
      ? getRequiredBreakerForChallenge(nextChId, state.flippedBreakerIds)
      : null;
    if (reqBreaker) {
      return {
        title: `Restore Power · ${stage.buildingLabel}`,
        detail: `Terminal unpowered. Find and flip the ${reqBreaker.label} inside ${stage.buildingLabel}.`,
        buildingKey: stage.buildingKey,
      };
    }
    return {
      title: `${stage.buildingLabel} (${ch.roomLabel.split('·')[1]?.trim() ?? stage.floorTag})`,
      detail: `Locate the quiz terminal in ${ch.roomLabel} and clear it to unlock the next key.`,
      buildingKey: stage.buildingKey,
    };
  }

  return {
    title: 'Escape DEBESMSCAT Campus',
    detail: 'Proceed to the Main Gate.',
    buildingKey: 'main-gate',
  };
}
