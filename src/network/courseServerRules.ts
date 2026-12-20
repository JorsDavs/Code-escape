import type {
  CoopPlayerState,
  CourseId,
  FirstSolverRecord,
  TeamProgressSummary,
} from './coopProtocol';

export const COURSE_MAX_TEAMS = 16;
export const TEAM_MAX_PLAYERS = 4;
export const COURSE_SERVER_MAX_PLAYERS = COURSE_MAX_TEAMS * TEAM_MAX_PLAYERS; // 64 players per course server

export interface CourseDefinition {
  id: CourseId;
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
}

export const COURSE_DEFINITIONS: readonly CourseDefinition[] = [
  {
    id: 'comsci',
    label: 'Computer Science / IT',
    shortLabel: 'ComSci',
    description: 'CS & IT squads racing through campus terminals',
    accentHex: '#38bdf8',
  },
  {
    id: 'engineering',
    label: 'Engineering',
    shortLabel: 'Engineering',
    description: 'Engineering teams competing for keys & gate',
    accentHex: '#f59e0b',
  },
  {
    id: 'education',
    label: 'Education',
    shortLabel: 'Education',
    description: 'Education squads escaping the locked campus',
    accentHex: '#34d399',
  },
  {
    id: 'agriculture',
    label: 'Agriculture',
    shortLabel: 'Agriculture',
    description: 'Agriculture teams competing on campus grounds',
    accentHex: '#a3e635',
  },
  {
    id: 'business',
    label: 'Business / HM',
    shortLabel: 'Business',
    description: 'Business & HM groups racing to unlock the gate',
    accentHex: '#f472b6',
  },
] as const;

export const TEAM_PALETTE_COLORS: readonly string[] = [
  '#38bdf8', // sky
  '#fbbf24', // amber
  '#34d399', // emerald
  '#f472b6', // pink
  '#a78bfa', // violet
  '#fb7185', // rose
  '#2dd4bf', // teal
  '#f97316', // orange
  '#a3e635', // lime
  '#60a5fa', // blue
  '#e879f9', // fuchsia
  '#facc15', // yellow
  '#4ade80', // green
  '#818cf8', // indigo
  '#fb923c', // warm orange
  '#22d3ee', // cyan
] as const;

const ALLOWED_COURSE_SET = new Set<CourseId>(COURSE_DEFINITIONS.map((c) => c.id));

export function normalizeCourseId(raw: unknown): CourseId | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase() as CourseId;
  return ALLOWED_COURSE_SET.has(cleaned) ? cleaned : null;
}

export function getCourseDefinition(course: CourseId): CourseDefinition {
  return COURSE_DEFINITIONS.find((c) => c.id === course) ?? COURSE_DEFINITIONS[0];
}

export function sanitizeTeamName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[^a-zA-Z0-9 _\-]/g, '').trim().slice(0, 18);
}

/**
 * Picks the next unused default team name ("Group A" .. "Group P", then "Group 17" ..).
 */
export function nextAvailableTeamLabel(existingNames: Iterable<string>): string {
  const used = new Set<string>();
  for (const name of existingNames) {
    used.add(name.trim().toLowerCase());
  }
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let i = 0; i < letters.length; i++) {
    const candidate = `Group ${letters[i]}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
  let num = 1;
  while (used.has(`group ${num}`)) num++;
  return `Group ${num}`;
}

export function pickTeamColor(teamIndex: number): string {
  const idx = Math.abs(Math.floor(teamIndex)) % TEAM_PALETTE_COLORS.length;
  return TEAM_PALETTE_COLORS[idx];
}

/**
 * Ranks teams for the live Course Leaderboard:
 * 1. Escaped teams first (earliest escape timestamp wins)
 * 2. Gate unlocked
 * 3. Most keys collected
 * 4. Most challenges solved
 * 5. Alphabetical team name
 */
export function sortTeamLeaderboard(teams: readonly TeamProgressSummary[]): TeamProgressSummary[] {
  return teams.slice().sort((a, b) => {
    if (a.escaped !== b.escaped) return a.escaped ? -1 : 1;
    if (a.escaped && b.escaped) {
      const ta = a.escapedAtMs ?? Number.MAX_SAFE_INTEGER;
      const tb = b.escapedAtMs ?? Number.MAX_SAFE_INTEGER;
      if (ta !== tb) return ta - tb;
    }
    if (a.gateUnlocked !== b.gateUnlocked) return a.gateUnlocked ? -1 : 1;
    if (a.keyCount !== b.keyCount) return b.keyCount - a.keyCount;
    if (a.solvedCount !== b.solvedCount) return b.solvedCount - a.solvedCount;
    const af = a.firstSolveCount ?? 0;
    const bf = b.firstSolveCount ?? 0;
    if (af !== bf) return bf - af;
    return a.name.localeCompare(b.name);
  });
}

/**
 * Records the very first team to solve a challenge. Subsequent solves by other teams
 * never overwrite the first-solver badge.
 */
export function claimFirstSolver(
  existing: ReadonlyMap<string, FirstSolverRecord>,
  challengeId: string,
  solver: FirstSolverRecord
): { claimed: boolean; record: FirstSolverRecord } {
  const prev = existing.get(challengeId);
  if (prev) {
    return { claimed: false, record: prev };
  }
  return { claimed: true, record: solver };
}

/**
 * Enforces team isolation for reviving downed players.
 * In private co-op rooms (no teamId), everyone is on the same squad.
 */
export function canRevivePlayer(
  reviverTeamId: string | undefined,
  targetTeamId: string | undefined,
  targetDowned: boolean | undefined
): boolean {
  if (!targetDowned) return false;
  if (!reviverTeamId && !targetTeamId) return true;
  return Boolean(reviverTeamId && targetTeamId && reviverTeamId === targetTeamId);
}

/**
 * Caps how many remote avatars render in 3D so large multi-team servers stay smooth
 * on both PC/laptop and mobile devices: same-team teammates always take priority,
 * followed by nearest rival players within maxDist.
 */
export function selectVisibleRemotePlayers(
  localPlayerId: string | null,
  localTeamId: string | undefined,
  localX: number,
  localZ: number,
  players: readonly CoopPlayerState[],
  maxVisible: number,
  maxDist = 90
): CoopPlayerState[] {
  if (maxVisible <= 0) return [];
  const sameTeam: { p: CoopPlayerState; d2: number }[] = [];
  const rivals: { p: CoopPlayerState; d2: number }[] = [];
  const maxD2 = maxDist * maxDist;

  for (const p of players) {
    if (localPlayerId && p.id === localPlayerId) continue;
    const dx = p.x - localX;
    const dz = p.z - localZ;
    const d2 = dx * dx + dz * dz;
    const isSameTeam =
      (!localTeamId && !p.teamId) || Boolean(localTeamId && p.teamId && p.teamId === localTeamId);
    if (isSameTeam) {
      sameTeam.push({ p, d2 });
    } else if (d2 <= maxD2) {
      rivals.push({ p, d2 });
    }
  }

  sameTeam.sort((a, b) => a.d2 - b.d2);
  rivals.sort((a, b) => a.d2 - b.d2);

  const out: CoopPlayerState[] = [];
  for (const item of sameTeam) {
    if (out.length >= maxVisible) break;
    out.push(item.p);
  }
  for (const item of rivals) {
    if (out.length >= maxVisible) break;
    out.push(item.p);
  }
  return out;
}
