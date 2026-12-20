import {
  getComlabSurfaceSpot,
  getExtraBuildingSurfaceSpot,
} from '../campusBuildings/campusBuildingLayout';
import type { FloorIndex } from '../house/layout';
import type { ProgrammingLanguage } from './codeEvaluator';

export type PaperClueCategory = 'location' | 'coding' | 'lore' | 'override';

export interface CampusPaperClue {
  id: string;
  title: string;
  category: PaperClueCategory;
  floor: FloorIndex;
  position: [number, number, number];
  summary: string;
  body: string;
  languageTips?: Partial<Record<ProgrammingLanguage, string>>;
}

export interface GateOverrideSectorSpec {
  id: 'A' | 'B' | 'C' | 'D';
  label: string;
  subtitle: string;
  digit: string;
  stageNumbers: readonly number[];
  hintNote: string;
}

export interface GateBlueprintFragment {
  challengeId: string;
  stageNumber: number;
  codeLabel: string;
  sectorId: 'A' | 'B' | 'C' | 'D';
  buildingLabel: string;
}

export const GATE_OVERRIDE_SECTORS: readonly GateOverrideSectorSpec[] = [
  {
    id: 'A',
    label: 'Sector A · South Entrance',
    subtitle: 'Stages 1–6 (Student Ctr → Blue Bldg)',
    digit: '3',
    stageNumbers: [1, 2, 3, 4, 5, 6],
    hintNote: 'Power bus key digit from Sector A telemetry = 3.',
  },
  {
    id: 'B',
    label: 'Sector B · Central Quad',
    subtitle: 'Stages 7–12 (CCIT → CIT Bldg)',
    digit: '7',
    stageNumbers: [7, 8, 9, 10, 11, 12],
    hintNote: 'Power bus key digit from Sector B telemetry = 7.',
  },
  {
    id: 'C',
    label: 'Sector C · West & North Ridge',
    subtitle: 'Stages 13–18 (Function Hall → OSAS)',
    digit: '4',
    stageNumbers: [13, 14, 15, 16, 17, 18],
    hintNote: 'Power bus key digit from Sector C telemetry = 4.',
  },
  {
    id: 'D',
    label: 'Sector D · East & 3F Core',
    subtitle: 'Stages 19–22 (Grad → 3F House)',
    digit: '9',
    stageNumbers: [19, 20, 21, 22],
    hintNote: 'Final House 3F override digit from Sector D = 9.',
  },
];

export const GATE_OVERRIDE_CODE = '3749';

/**
 * Grounded field papers resting flat on guard tables, roadside crates,
 * interior classroom desks, faculty side tables, and office counters.
 */
export const CAMPUS_PAPER_CLUES: readonly CampusPaperClue[] = [
  {
    id: 'clue-gate-warning',
    title: 'Security Guard Note #01',
    category: 'location',
    floor: 0,
    position: [-4.65, 0.76, 317.5],
    summary: 'Left on the Main Gate guard checkpoint desk.',
    body: 'Power grid cut out at 9:40 PM. I dropped my spare Tactical Flashlight on a wooden crate in the dark east alley between ABE Building and Yellow Building across the river bridge. Find the light first—do not walk blind.',
  },
  {
    id: 'clue-hollow-keeper',
    title: 'Torn Incident Log (3F)',
    category: 'lore',
    floor: 0,
    position: [4.55, 0.44, 314.8],
    summary: 'Stained memo on a supply crate beside overturned tricycle #047.',
    body: 'It came down from the 3rd Floor House. Long arms, dragging claws, red eyes in the dark. TURN OFF YOUR FLASHLIGHT [F] if you hear scraping close by—bright beams draw it straight to you. Running and wrong code submits make noise too.',
  },
  {
    id: 'clue-map-location',
    title: 'Student Council Memo',
    category: 'location',
    floor: 0,
    position: [-8.2, 0.52, 245.5],
    summary: 'Left on a wooden bench near the Rice Field north turnout along Entrance Avenue.',
    body: 'The full DEBESMSCAT Campus Blueprint is spread on the caretaker table at the south edge of the Central Plaza Roundabout. Once you have it, check the East Woods crate along the Z=91 paved branch road east of Blue Building for the Student Center Key.',
  },
  {
    id: 'clue-loops-basics',
    title: 'Coding Scratchpad: Arrays & Loops',
    category: 'coding',
    floor: 0,
    position: getExtraBuildingSurfaceSpot('student-center', 0, 0, 'side-table'),
    summary: 'Left on the council desk inside Student Center · Student Council Office.',
    body: 'Most early building terminals test basic accumulators: sum all elements, count even values (`x % 2 == 0`), track `best = nums[0]` for max, or reverse strings from the back index.',
    languageTips: {
      python: 'Use `for x in nums:` and `if x % 2 == 0:` — watch indentation carefully.',
      cpp: 'Loop with `for (int x : nums)` or `for (int i = 0; i < nums.size(); i++)`.',
      php: 'Use `foreach ($nums as $x)` and prefix every variable with `$`.',
      c: 'Remember `arr[0..n-1]`: initialize `total = 0` or `best = arr[0]` before looping.',
    },
  },
  {
    id: 'clue-override-sheet-a',
    title: 'Gate Circuit Sheet · Sector A',
    category: 'override',
    floor: 0,
    position: getExtraBuildingSurfaceSpot('sciencelab', 1, 0, 'front-desk'),
    summary: 'Folded blueprint on the Science Lab 1F Reception Desk.',
    body: 'MAIN GATE OVERRIDE MANUAL: The chained gate cannot open with the Master Key alone. Every cleared building terminal yields a Blueprint Fragment. Sector A (Stages 1–6) stabilizes Relay Digit [3].',
  },
  {
    id: 'clue-strings-math',
    title: 'CCIT Reviewer: Strings & Math',
    category: 'coding',
    floor: 0,
    position: getExtraBuildingSurfaceSpot('ccit', 0, 0, 'side-table'),
    summary: 'Notebook page on the desk inside CCIT · IT Faculty Office (1F).',
    body: 'Mid-campus terminals test factorials (`res *= i`), digit sums (`n % 10`, `n / 10`), palindromes (two pointers `l` and `r`), and GCD via Euclid (`while b != 0: a, b = b, a % b`).',
    languageTips: {
      python: 'Use integer division `//=` instead of `/=` when stripping digits or bits.',
      cpp: 'For vowels/palindromes, compare characters with single quotes like `\'a\'`.',
      php: 'Use `intdiv($n, 10)` for integer division and `strlen($s)` for string length.',
      c: 'Always check `n < 2` for primes and keep loop bounds tight (`d * d <= n`).',
    },
  },
  {
    id: 'clue-override-sheet-b',
    title: 'Gate Circuit Sheet · Sector B',
    category: 'override',
    floor: 0,
    position: [0.5, 1.19, -6.2],
    summary: 'Blueprint fragment on the 1F Center Service Counter inside 2F Campus Plaza.',
    body: 'Sector B (Stages 7–12: CCIT through CIT Building) completes the Central Quad bus and confirms Relay Digit [7]. Carry all fragments south to the Main Gate control panel.',
  },
  {
    id: 'clue-override-sheet-c',
    title: 'Gate Circuit Sheet · Sector C',
    category: 'override',
    floor: 0,
    position: getExtraBuildingSurfaceSpot('cit', 1, 0, 'front-desk'),
    summary: 'Folded blueprint on the CIT Building · CIT Admin Lobby Desk.',
    body: 'Sector C (Stages 13–18: Function Hall through OSAS) routes backup power from the north ridge and locks in Relay Digit [4].',
  },
  {
    id: 'clue-dp-boss-hint',
    title: '3F Attic Study Cheat Sheet',
    category: 'coding',
    floor: 0,
    position: getComlabSurfaceSpot(-3.35, 2.15, 1.0),
    summary: 'Handwritten algorithm note on the Computer Lab · Front Office Admin Desk.',
    body: 'Inside the 3F Haunted House you will face three firewalls: 1F Balanced Brackets (stack), 2F Kadane Max Subarray (`cur = max(x, cur + x)`), and 3F Minimum Coins (bottom-up DP array initialized to `amount + 1`).',
    languageTips: {
      python: 'Initialize `dp = [amount + 1] * (amount + 1)` and `dp[0] = 0`.',
      cpp: 'Use `vector<int> dp(amount + 1, amount + 1); dp[0] = 0;`.',
      php: 'Fill `$dp` with `$inf = $amount + 1` in a `for` loop before DP transitions.',
      c: 'Use a fixed buffer `int dp[500];` and loop `j < coins.length`.',
    },
  },
  {
    id: 'clue-override-sheet-d',
    title: 'Gate Circuit Sheet · Sector D',
    category: 'override',
    floor: 0,
    position: getExtraBuildingSurfaceSpot('graduate-school', 1, 0, 'front-desk'),
    summary: 'Left on the 1F Graduate School Lobby Reception Desk.',
    body: 'FINAL OVERRIDE WARNING: Sector D (Stages 19–22 ending in 3F House) completes Relay Digit [9]. Full Gate Override Sequence: 3 - 7 - 4 - 9. Once you grab the Main Gate Master Key on 3F, run straight south!',
  },
];

const CHALLENGE_STAGE_MAP: ReadonlyArray<{ id: string; stage: number; building: string }> = [
  { id: 'ch-student-center', stage: 1, building: 'Student Center' },
  { id: 'ch-annex', stage: 2, building: 'Annex' },
  { id: 'ch-abe', stage: 3, building: 'ABE' },
  { id: 'ch-yellow-bldg', stage: 4, building: 'Yellow Bldg' },
  { id: 'ch-sciencelab', stage: 5, building: 'Science Lab' },
  { id: 'ch-blue-bldg', stage: 6, building: 'Blue Bldg' },
  { id: 'ch-ccit', stage: 7, building: 'CCIT' },
  { id: 'ch-old-library', stage: 8, building: 'Old Library' },
  { id: 'ch-plaza', stage: 9, building: '2F Plaza' },
  { id: 'ch-library', stage: 10, building: 'Gen Library' },
  { id: 'ch-registrar', stage: 11, building: 'Registrar' },
  { id: 'ch-cit', stage: 12, building: 'CIT Bldg' },
  { id: 'ch-function-hall', stage: 13, building: 'Function Hall' },
  { id: 'ch-hostel', stage: 14, building: 'Hostel' },
  { id: 'ch-clinic', stage: 15, building: 'Clinic' },
  { id: 'ch-foodtech', stage: 16, building: 'Foodtech' },
  { id: 'ch-coe', stage: 17, building: 'COE' },
  { id: 'ch-osas', stage: 18, building: 'OSAS' },
  { id: 'ch-graduate-school', stage: 19, building: 'Grad School' },
  { id: 'ch-engineering', stage: 20, building: 'Engineering' },
  { id: 'ch-computer-lab', stage: 21, building: 'Computer Lab' },
  { id: 'ch-house-1f', stage: 22, building: '3F House · 1F' },
  { id: 'ch-house-2f', stage: 22, building: '3F House · 2F' },
  { id: 'ch-house-3f', stage: 22, building: '3F House · 3F' },
];

export function stageToSectorId(stageNumber: number): 'A' | 'B' | 'C' | 'D' {
  if (stageNumber <= 6) return 'A';
  if (stageNumber <= 12) return 'B';
  if (stageNumber <= 18) return 'C';
  return 'D';
}

export function getFragmentForChallenge(challengeId: string): GateBlueprintFragment | null {
  const entry = CHALLENGE_STAGE_MAP.find((e) => e.id === challengeId);
  if (!entry) return null;
  const sectorId = stageToSectorId(entry.stage);
  const suffix =
    challengeId === 'ch-house-1f'
      ? '1F'
      : challengeId === 'ch-house-2f'
        ? '2F'
        : challengeId === 'ch-house-3f'
          ? 'CORE'
          : String(entry.stage).padStart(2, '0');
  return {
    challengeId,
    stageNumber: entry.stage,
    codeLabel: `${sectorId}-${suffix}`,
    sectorId,
    buildingLabel: entry.building,
  };
}

export function getCollectedFragments(
  solvedChallengeIds: ReadonlySet<string>
): GateBlueprintFragment[] {
  const out: GateBlueprintFragment[] = [];
  for (const entry of CHALLENGE_STAGE_MAP) {
    if (solvedChallengeIds.has(entry.id)) {
      const frag = getFragmentForChallenge(entry.id);
      if (frag) out.push(frag);
    }
  }
  return out;
}

export interface SectorBlueprintStatus {
  sector: GateOverrideSectorSpec;
  collectedCount: number;
  requiredCount: number;
  complete: boolean;
  fragments: GateBlueprintFragment[];
}

export function getSectorStatuses(
  solvedChallengeIds: ReadonlySet<string>
): SectorBlueprintStatus[] {
  return GATE_OVERRIDE_SECTORS.map((sector) => {
    const entries = CHALLENGE_STAGE_MAP.filter((e) => sector.stageNumbers.includes(e.stage));
    const fragments = entries
      .filter((e) => solvedChallengeIds.has(e.id))
      .map((e) => getFragmentForChallenge(e.id)!)
      .filter(Boolean);
    return {
      sector,
      collectedCount: fragments.length,
      requiredCount: entries.length,
      complete: fragments.length >= entries.length,
      fragments,
    };
  });
}

export interface GateOverrideCheckInput {
  hasMasterKey: boolean;
  solvedChallengeIds: ReadonlySet<string>;
  armedSectors: Record<'A' | 'B' | 'C' | 'D', boolean>;
  enteredCode: string;
}

export interface GateOverrideCheckResult {
  ok: boolean;
  reason?: string;
}

export function validateGateOverride(input: GateOverrideCheckInput): GateOverrideCheckResult {
  if (!input.hasMasterKey) {
    return {
      ok: false,
      reason: 'Missing Main Gate Master Key from 3F Haunted House.',
    };
  }
  const statuses = getSectorStatuses(input.solvedChallengeIds);
  const incomplete = statuses.find((s) => !s.complete);
  if (incomplete) {
    return {
      ok: false,
      reason: `${incomplete.sector.label} blueprint incomplete (${incomplete.collectedCount}/${incomplete.requiredCount} fragments).`,
    };
  }
  const unArmed = statuses.find((s) => !input.armedSectors[s.sector.id]);
  if (unArmed) {
    return {
      ok: false,
      reason: `Flip the relay breaker for ${unArmed.sector.label} to ON.`,
    };
  }
  if (input.enteredCode.trim() !== GATE_OVERRIDE_CODE) {
    return {
      ok: false,
      reason: 'Override passcode mismatch. Check your collected Sector A–D relay digits.',
    };
  }
  return { ok: true };
}
