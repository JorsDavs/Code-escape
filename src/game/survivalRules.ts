import { CAMPUS_LOT_TRANSFORMS } from '../campus/campusLayout';
import {
  EXTRA_CAMPUS_LOTS,
  FIVE_ROOM_BUILDING_PLANS,
  FiveRoomExtraKey,
  getComlabSurfaceSpot,
  getExtraBuildingSurfaceSpot,
  getTwoStoryStairSpec,
  localToWorldPoint,
} from '../campusBuildings/campusBuildingLayout';
import type { FloorIndex } from '../house/layout';
import type { CourseId } from '../network/coopProtocol';
import { normalizeCourseId } from '../network/courseServerRules';
import type { ProgrammingLanguage } from './codeEvaluator';
import type { BagItemKind } from './codeEscapeEngine';

export type DifficultyId = 'practice' | 'normal' | 'nightmare';

export interface DifficultyPreset {
  id: DifficultyId;
  label: string;
  subtitle: string;
  maxLives: number;
  monsterSpeedMult: number;
  detectRangeMult: number;
  batteryDrainPerSec: number;
  staminaDrainPerSec: number;
  staminaRecoverPerSec: number;
  allowPermadeath: boolean;
  scoreMult: number;
}

export const DIFFICULTY_PRESETS: Record<DifficultyId, DifficultyPreset> = {
  practice: {
    id: 'practice',
    label: 'Practice',
    subtitle: '5 Lives · Slower monster · Gentle drain',
    maxLives: 5,
    monsterSpeedMult: 0.78,
    detectRangeMult: 0.76,
    batteryDrainPerSec: 0.14,
    staminaDrainPerSec: 12,
    staminaRecoverPerSec: 26,
    allowPermadeath: false,
    scoreMult: 0.85,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    subtitle: '3 Lives · Balanced chase & battery',
    maxLives: 3,
    monsterSpeedMult: 1.0,
    detectRangeMult: 1.0,
    batteryDrainPerSec: 0.42,
    staminaDrainPerSec: 22,
    staminaRecoverPerSec: 18,
    allowPermadeath: true,
    scoreMult: 1.0,
  },
  nightmare: {
    id: 'nightmare',
    label: 'Nightmare',
    subtitle: '2 Lives · Relentless stalker · Fast drain',
    maxLives: 2,
    monsterSpeedMult: 1.18,
    detectRangeMult: 1.24,
    batteryDrainPerSec: 0.72,
    staminaDrainPerSec: 28,
    staminaRecoverPerSec: 14,
    allowPermadeath: true,
    scoreMult: 1.35,
  },
};

export interface BatteryPackPickupSpec {
  id: string;
  label: string;
  chargeAmount: number;
  floor: FloorIndex;
  position: [number, number, number];
}

export const CAMPUS_BATTERY_PACKS: readonly BatteryPackPickupSpec[] = [
  {
    id: 'bat-entrance-crate',
    label: 'Heavy-Duty Battery Pack (+50%)',
    chargeAmount: 50,
    floor: 0,
    position: [4.42, 0.44, 314.95],
  },
  {
    id: 'bat-student-center-desk',
    label: 'Student Center Lithium Cell (+50%)',
    chargeAmount: 50,
    floor: 0,
    position: getExtraBuildingSurfaceSpot('student-center', 0, 0, 'front-desk', 0),
  },
  {
    id: 'bat-plaza-2f',
    label: 'Admin Reserve Battery (+50%)',
    chargeAmount: 50,
    floor: 1,
    position: [6.7, 4.42, -7.6],
  },
  {
    id: 'bat-cit-2f',
    label: 'Electronics Bench Cell (+50%)',
    chargeAmount: 50,
    floor: 1,
    position: getExtraBuildingSurfaceSpot('cit', 1, 1, 'side-table', -0.1),
  },
  {
    id: 'bat-coe-podium',
    label: 'COE Podium Battery (+50%)',
    chargeAmount: 50,
    floor: 0,
    position: [
      Number((CAMPUS_LOT_TRANSFORMS.coe.x + 10.95).toFixed(2)),
      1.12,
      Number((CAMPUS_LOT_TRANSFORMS.coe.z - 3.72).toFixed(2)),
    ],
  },
  {
    id: 'bat-comlab',
    label: 'UPS Reserve Cell (+50%)',
    chargeAmount: 50,
    floor: 0,
    position: getComlabSurfaceSpot(-9.2, -3.5, 0.99),
  },
];

export interface CampusBreakerBoxSpec {
  id: string;
  challengeId: string;
  label: string;
  buildingLabel: string;
  floor: FloorIndex;
  position: [number, number, number];
}

function extraLobbySpot(
  buildingKey: FiveRoomExtraKey,
  roomIndex: 0 | 1 | 2 | 3 | 4,
  floor: FloorIndex,
  offsetX = 0,
  offsetZ = 0
): [number, number, number] {
  const lot = EXTRA_CAMPUS_LOTS.find((l) => l.key === buildingKey)!;
  const plan = FIVE_ROOM_BUILDING_PLANS[buildingKey];
  const room = plan.rooms[roomIndex];
  const stairSpec = getTwoStoryStairSpec(lot);
  const yBase = floor === 1 && stairSpec ? stairSpec.cyBase2 : stairSpec ? stairSpec.cyBase1 : 0.22;
  const lx = (room.minX + room.maxX) * 0.5 + offsetX;
  const lz = (room.minZ + room.maxZ) * 0.5 + offsetZ;
  const [wx, wz] = localToWorldPoint(lot, lx, lz);
  return [Number(wx.toFixed(2)), Number(yBase.toFixed(2)), Number(wz.toFixed(2))];
}

function houseFloorSpot(lx: number, lz: number, floor: FloorIndex): [number, number, number] {
  const h = CAMPUS_LOT_TRANSFORMS.house;
  return [
    Number((h.x - lx).toFixed(2)),
    Number((h.y + floor * 3.0).toFixed(2)),
    Number((h.z - lz).toFixed(2)),
  ];
}

export const CAMPUS_BREAKER_BOXES: readonly CampusBreakerBoxSpec[] = [
  {
    id: 'brk-student-center',
    challengeId: 'ch-student-center',
    label: 'Student Center Main Breaker',
    buildingLabel: 'Student Center',
    floor: 0,
    position: extraLobbySpot('student-center', 0, 0, 1.25, 0.15),
  },
  {
    id: 'brk-plaza',
    challengeId: 'ch-plaza',
    label: '2F Plaza Sub-Panel Breaker',
    buildingLabel: '2F Campus Plaza',
    floor: 1,
    position: [-2.4, 3.6, -4.6],
  },
  {
    id: 'brk-cit',
    challengeId: 'ch-cit',
    label: 'CIT Building Breaker Panel',
    buildingLabel: 'CIT Building',
    floor: 0,
    position: extraLobbySpot('cit', 0, 0, 1.25, 0.15),
  },
  {
    id: 'brk-clinic',
    challengeId: 'ch-clinic',
    label: 'Clinic Backup Generator Switch',
    buildingLabel: 'Campus Clinic',
    floor: 0,
    position: extraLobbySpot('clinic', 0, 0, 1.25, 0.15),
  },
  {
    id: 'brk-engineering',
    challengeId: 'ch-engineering',
    label: 'Engineering Grid Breaker',
    buildingLabel: 'College of Engineering',
    floor: 0,
    position: extraLobbySpot('engineering', 0, 0, 1.25, 0.15),
  },
  {
    id: 'brk-house-3f',
    challengeId: 'ch-house-3f',
    label: '3F Attic Fuse Box',
    buildingLabel: '3F Haunted House',
    floor: 2,
    position: houseFloorSpot(0.95, 1.35, 2),
  },
];

const CHALLENGE_BREAKER_MAP = new Map<string, CampusBreakerBoxSpec>(
  CAMPUS_BREAKER_BOXES.map((b) => [b.challengeId, b])
);

export function getRequiredBreakerForChallenge(
  challengeId: string,
  flippedBreakerIds: ReadonlySet<string>
): CampusBreakerBoxSpec | null {
  const breaker = CHALLENGE_BREAKER_MAP.get(challengeId);
  if (!breaker) return null;
  return flippedBreakerIds.has(breaker.id) ? null : breaker;
}

export function stepStamina(params: {
  stamina: number;
  exhausted: boolean;
  dt: number;
  wantsSprint: boolean;
  isMoving: boolean;
  difficulty: DifficultyId;
}): { stamina: number; exhausted: boolean; canSprint: boolean } {
  const preset = DIFFICULTY_PRESETS[params.difficulty];
  let stamina = params.stamina;
  let exhausted = params.exhausted;

  const canSprint = !exhausted && params.wantsSprint && params.isMoving && stamina > 0.5;
  if (canSprint) {
    stamina = Math.max(0, stamina - preset.staminaDrainPerSec * params.dt);
    if (stamina <= 0.1) {
      stamina = 0;
      exhausted = true;
    }
  } else {
    const idleBonus = params.isMoving ? 0.72 : 1.0;
    stamina = Math.min(100, stamina + preset.staminaRecoverPerSec * idleBonus * params.dt);
    if (exhausted && stamina >= 28) {
      exhausted = false;
    }
  }

  return { stamina, exhausted, canSprint };
}

export function stepBattery(params: {
  battery: number;
  dt: number;
  flashlightActive: boolean;
  difficulty: DifficultyId;
}): number {
  const preset = DIFFICULTY_PRESETS[params.difficulty];
  if (params.flashlightActive) {
    return Math.max(0, params.battery - preset.batteryDrainPerSec * params.dt);
  }
  // Emergency dynamo trickle up to 20% when turned off so players never permanently softlock
  if (params.battery < 20) {
    return Math.min(20, params.battery + 1.35 * params.dt);
  }
  return params.battery;
}

export interface RunStats {
  totalSubmits: number;
  correctSubmits: number;
  hintsUsed: number;
  timesCaught: number;
}

export type EscapeRank = 'S' | 'A' | 'B' | 'C';

export interface EscapeReportCard {
  rank: EscapeRank;
  accuracyPct: number;
  score: number;
  elapsedSec: number;
  clearedBuildings: number;
  totalSubmits: number;
  correctSubmits: number;
  hintsUsed: number;
  timesCaught: number;
  difficulty: DifficultyId;
  language: ProgrammingLanguage;
  course?: CourseId;
}

export function computeEscapeReportCard(params: {
  stats: RunStats;
  elapsedSec: number;
  clearedBuildings: number;
  difficulty: DifficultyId;
  language: ProgrammingLanguage;
  course?: CourseId;
}): EscapeReportCard {
  const { stats, elapsedSec, clearedBuildings, difficulty, language, course } = params;
  const accuracyPct =
    stats.totalSubmits > 0
      ? Math.round((stats.correctSubmits / stats.totalSubmits) * 100)
      : 100;

  let rank: EscapeRank = 'C';
  if (accuracyPct >= 85 && stats.timesCaught === 0 && stats.hintsUsed <= 3) {
    rank = 'S';
  } else if (accuracyPct >= 70 && stats.timesCaught <= 1) {
    rank = 'A';
  } else if (accuracyPct >= 50) {
    rank = 'B';
  }

  const timeBonus = Math.max(0, 3600 - Math.round(elapsedSec));
  const rawScore =
    clearedBuildings * 250 +
    accuracyPct * 12 +
    timeBonus -
    stats.hintsUsed * 60 -
    stats.timesCaught * 280;
  const score = Math.max(100, Math.round(rawScore * DIFFICULTY_PRESETS[difficulty].scoreMult));

  return {
    rank,
    accuracyPct,
    score,
    elapsedSec,
    clearedBuildings,
    totalSubmits: stats.totalSubmits,
    correctSubmits: stats.correctSubmits,
    hintsUsed: stats.hintsUsed,
    timesCaught: stats.timesCaught,
    difficulty,
    language,
    ...(course ? { course } : {}),
  };
}

export const CODEESCAPE_SAVE_KEY = 'codeescape_debesmscat_checkpoint_v1';
export const CODEESCAPE_BEST_KEY = 'codeescape_debesmscat_best_v1';

export interface CampusCheckpointSave {
  version: 1;
  savedAt: number;
  difficulty: DifficultyId;
  language: ProgrammingLanguage;
  course?: CourseId;
  elapsedSec: number;
  livesRemaining: number;
  battery: number;
  collectedBagItems: BagItemKind[];
  collectedClueIds: string[];
  collectedKeyIds: string[];
  unlockedDoorIds: string[];
  solvedChallengeIds: string[];
  flippedBreakerIds: string[];
  collectedBatteryIds: string[];
  gateUnlocked: boolean;
  stats: RunStats;
}

export function serializeCampaignSave(save: CampusCheckpointSave): string {
  return JSON.stringify(save);
}

export function parseCampaignSave(raw: string | null): CampusCheckpointSave | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CampusCheckpointSave>;
    if (!parsed || parsed.version !== 1) return null;
    if (
      parsed.difficulty !== 'practice' &&
      parsed.difficulty !== 'normal' &&
      parsed.difficulty !== 'nightmare'
    ) {
      return null;
    }
    if (
      parsed.language !== 'python' &&
      parsed.language !== 'cpp' &&
      parsed.language !== 'php' &&
      parsed.language !== 'c'
    ) {
      return null;
    }
    const strArr = (v: unknown): string[] =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
    const bagArr = (v: unknown): BagItemKind[] =>
      Array.isArray(v)
        ? v.filter((x): x is BagItemKind => x === 'flashlight' || x === 'map')
        : [];

    const hasProgress =
      bagArr(parsed.collectedBagItems).length > 0 ||
      strArr(parsed.collectedClueIds).length > 0 ||
      strArr(parsed.collectedKeyIds).length > 0 ||
      strArr(parsed.solvedChallengeIds).length > 0;
    if (!hasProgress) return null;

    const parsedCourse = normalizeCourseId(parsed.course) ?? undefined;
    return {
      version: 1,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
      difficulty: parsed.difficulty,
      language: parsed.language,
      ...(parsedCourse ? { course: parsedCourse } : {}),
      elapsedSec: typeof parsed.elapsedSec === 'number' ? Math.max(0, parsed.elapsedSec) : 0,
      livesRemaining:
        typeof parsed.livesRemaining === 'number'
          ? Math.max(1, Math.round(parsed.livesRemaining))
          : DIFFICULTY_PRESETS[parsed.difficulty].maxLives,
      battery:
        typeof parsed.battery === 'number'
          ? Math.max(0, Math.min(100, parsed.battery))
          : 100,
      collectedBagItems: bagArr(parsed.collectedBagItems),
      collectedClueIds: strArr(parsed.collectedClueIds),
      collectedKeyIds: strArr(parsed.collectedKeyIds),
      unlockedDoorIds: strArr(parsed.unlockedDoorIds),
      solvedChallengeIds: strArr(parsed.solvedChallengeIds),
      flippedBreakerIds: strArr(parsed.flippedBreakerIds),
      collectedBatteryIds: strArr(parsed.collectedBatteryIds),
      gateUnlocked: Boolean(parsed.gateUnlocked),
      stats: {
        totalSubmits:
          typeof parsed.stats?.totalSubmits === 'number' ? parsed.stats.totalSubmits : 0,
        correctSubmits:
          typeof parsed.stats?.correctSubmits === 'number' ? parsed.stats.correctSubmits : 0,
        hintsUsed: typeof parsed.stats?.hintsUsed === 'number' ? parsed.stats.hintsUsed : 0,
        timesCaught:
          typeof parsed.stats?.timesCaught === 'number' ? parsed.stats.timesCaught : 0,
      },
    };
  } catch {
    return null;
  }
}

export type BestRecordsByDifficulty = Partial<
  Record<
    DifficultyId,
    {
      bestRank: EscapeRank;
      bestScore: number;
      bestTimeSec: number;
      accuracyPct: number;
    }
  >
>;

const RANK_ORDER: Record<EscapeRank, number> = { S: 4, A: 3, B: 2, C: 1 };

export function mergeBestRecord(
  existing: BestRecordsByDifficulty,
  report: EscapeReportCard
): BestRecordsByDifficulty {
  const prev = existing[report.difficulty];
  if (!prev) {
    return {
      ...existing,
      [report.difficulty]: {
        bestRank: report.rank,
        bestScore: report.score,
        bestTimeSec: Math.round(report.elapsedSec),
        accuracyPct: report.accuracyPct,
      },
    };
  }
  const betterRank = RANK_ORDER[report.rank] > RANK_ORDER[prev.bestRank];
  return {
    ...existing,
    [report.difficulty]: {
      bestRank: betterRank ? report.rank : prev.bestRank,
      bestScore: Math.max(prev.bestScore, report.score),
      bestTimeSec: Math.min(prev.bestTimeSec, Math.round(report.elapsedSec)),
      accuracyPct: Math.max(prev.accuracyPct, report.accuracyPct),
    },
  };
}
