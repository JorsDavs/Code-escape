import type { BagItemKind } from '../game/codeEscapeEngine';
import type { ProgrammingLanguage } from '../game/codeEvaluator';
import type { MonsterAiMode } from '../game/monsterAi';
import type { FloorIndex } from '../house/layout';

export const COOP_MAX_PLAYERS = 4;
export const COOP_SLOT_COLORS = ['#38bdf8', '#fbbf24', '#34d399', '#f472b6'] as const;

export type CourseId = 'comsci' | 'engineering' | 'education' | 'agriculture' | 'business';
export type RoomMode = 'private' | 'course';

export interface FirstSolverRecord {
  teamId: string;
  teamName: string;
  teamColor: string;
  solvedAtMs: number;
}

export interface TeamProgressSummary {
  teamId: string;
  name: string;
  color: string;
  memberCount: number;
  maxMembers: number;
  solvedCount: number;
  firstSolveCount?: number;
  keyCount: number;
  gateUnlocked: boolean;
  escaped: boolean;
  escapedAtMs: number | null;
}

export interface CourseDirectoryEntry {
  course: CourseId;
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
  teamCount: number;
  playerCount: number;
  maxTeams: number;
  maxPlayers: number;
  teams: TeamProgressSummary[];
}

export interface CoopPlayerState {
  id: string;
  name: string;
  color: string;
  slotIndex: number;
  isHost: boolean;
  teamId?: string;
  teamName?: string;
  teamColor?: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  floor: FloorIndex;
  flashlightOn: boolean;
  moving: boolean;
  downed?: boolean;
}

export interface CoopMonsterSnapshot {
  mode: MonsterAiMode;
  x: number;
  y: number;
  z: number;
  yaw: number;
  floor: FloorIndex;
  visible: boolean;
  speed: number;
  threatLevel: number;
  headTilt: number;
}

export interface CoopRoomSnapshot {
  code: string;
  mode?: RoomMode;
  course?: CourseId;
  teamId?: string;
  teamName?: string;
  teamColor?: string;
  maxPlayers?: number;
  started: boolean;
  language: ProgrammingLanguage;
  hostId: string;
  players: CoopPlayerState[];
  teams?: TeamProgressSummary[];
  firstSolvers?: Record<string, FirstSolverRecord>;
  winnerTeamId?: string | null;
  winnerTeamName?: string | null;
  collectedBagItems: BagItemKind[];
  collectedClueIds: string[];
  collectedKeyIds: string[];
  unlockedDoorIds: string[];
  solvedChallengeIds: string[];
  collectedBatteryIds: string[];
  flippedBreakerIds: string[];
  gateUnlocked: boolean;
  escaped: boolean;
  monster: CoopMonsterSnapshot | null;
}

export type CoopClientMessage =
  | { type: 'course:list' }
  | {
      type: 'course:join';
      course: CourseId;
      name: string;
      teamId?: string;
      teamName?: string;
      language: ProgrammingLanguage;
    }
  | { type: 'course:switch-team'; teamId?: string; teamName?: string }
  | { type: 'room:create'; name: string; language: ProgrammingLanguage }
  | { type: 'room:join'; code: string; name: string }
  | { type: 'room:leave' }
  | { type: 'room:language'; language: ProgrammingLanguage }
  | { type: 'game:start' }
  | {
      type: 'player:pose';
      x: number;
      y: number;
      z: number;
      yaw: number;
      floor: FloorIndex;
      flashlightOn: boolean;
      moving: boolean;
      downed?: boolean;
    }
  | { type: 'shared:bag'; itemKind: BagItemKind }
  | { type: 'shared:clue'; clueId: string }
  | { type: 'shared:key'; keyId: string }
  | { type: 'shared:door'; doorIds: string[] }
  | { type: 'shared:challenge'; challengeId: string }
  | { type: 'shared:battery'; batteryId: string }
  | { type: 'shared:breaker'; breakerId: string }
  | { type: 'shared:revive'; targetPlayerId: string }
  | { type: 'shared:gate' }
  | { type: 'shared:escape' }
  | { type: 'monster:sync'; monster: CoopMonsterSnapshot }
  | { type: 'monster:noise'; x: number; z: number; severity: 'soft' | 'loud' };

export type CoopServerMessage =
  | { type: 'course:directory'; courses: CourseDirectoryEntry[] }
  | { type: 'room:joined'; playerId: string; room: CoopRoomSnapshot }
  | { type: 'room:updated'; room: CoopRoomSnapshot }
  | { type: 'room:error'; message: string }
  | { type: 'game:started'; room: CoopRoomSnapshot }
  | { type: 'player:posed'; player: CoopPlayerState }
  | { type: 'player:revived'; targetPlayerId: string; reviverName: string }
  | {
      type: 'challenge:first-solved';
      challengeId: string;
      teamId: string;
      teamName: string;
      teamColor: string;
    }
  | { type: 'team:won'; teamId: string; teamName: string; teamColor: string }
  | { type: 'monster:synced'; monster: CoopMonsterSnapshot }
  | { type: 'monster:noise'; x: number; z: number; severity: 'soft' | 'loud' };

export function sanitizePlayerName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Survivor';
  const cleaned = raw.replace(/[^a-zA-Z0-9 _\-]/g, '').trim().slice(0, 18);
  return cleaned || 'Survivor';
}

export function normalizeRoomCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  return code.length === 4 ? code : null;
}
