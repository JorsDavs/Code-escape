import express from 'express';
import http from 'http';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  COOP_MAX_PLAYERS,
  COOP_SLOT_COLORS,
  CoopClientMessage,
  CoopMonsterSnapshot,
  CoopPlayerState,
  CoopRoomSnapshot,
  CoopServerMessage,
  CourseDirectoryEntry,
  CourseId,
  FirstSolverRecord,
  RoomMode,
  TeamProgressSummary,
  normalizeRoomCode,
  sanitizePlayerName,
} from './src/network/coopProtocol';
import {
  COURSE_DEFINITIONS,
  COURSE_MAX_TEAMS,
  COURSE_SERVER_MAX_PLAYERS,
  TEAM_MAX_PLAYERS,
  canRevivePlayer,
  claimFirstSolver,
  nextAvailableTeamLabel,
  normalizeCourseId,
  pickTeamColor,
  sanitizeTeamName,
  sortTeamLeaderboard,
} from './src/network/courseServerRules';
import type { BagItemKind } from './src/game/codeEscapeEngine';
import type { ProgrammingLanguage } from './src/game/codeEvaluator';
import type { FloorIndex } from './src/house/layout';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_LANGUAGES = new Set<ProgrammingLanguage>(['python', 'cpp', 'php', 'c']);
const ALLOWED_BAG_ITEMS = new Set<BagItemKind>(['flashlight', 'map']);
const ALLOWED_FLOORS = new Set<FloorIndex>([0, 1, 2]);
const MAX_ROOMS = 120;
const MAX_TOTAL_CLIENTS = 300;
const MAX_PAYLOAD_BYTES = 16 * 1024;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface TeamRecord {
  id: string;
  name: string;
  color: string;
  colorIndex: number;
  collectedBagItems: Set<BagItemKind>;
  collectedClueIds: Set<string>;
  collectedKeyIds: Set<string>;
  unlockedDoorIds: Set<string>;
  solvedChallengeIds: Set<string>;
  collectedBatteryIds: Set<string>;
  flippedBreakerIds: Set<string>;
  gateUnlocked: boolean;
  escaped: boolean;
  escapedAtMs: number | null;
}

interface RoomMember {
  id: string;
  ws: WebSocket;
  teamId: string;
  state: CoopPlayerState;
}

interface RoomRecord {
  code: string;
  mode: RoomMode;
  course?: CourseId;
  started: boolean;
  language: ProgrammingLanguage;
  hostId: string;
  members: Map<string, RoomMember>;
  teams: Map<string, TeamRecord>;
  firstSolvers: Map<string, FirstSolverRecord>;
  nextTeamColorIndex: number;
  winnerTeamId: string | null;
  winnerTeamName: string | null;
  monster: CoopMonsterSnapshot | null;
}

const rooms = new Map<string, RoomRecord>();
let connectedClients = 0;

function courseRoomCode(course: CourseId): string {
  return `CRS-${course.toUpperCase()}`;
}

function createTeamRecord(id: string, name: string, colorIndex: number): TeamRecord {
  return {
    id,
    name,
    color: pickTeamColor(colorIndex),
    colorIndex,
    collectedBagItems: new Set(),
    collectedClueIds: new Set(),
    collectedKeyIds: new Set(),
    unlockedDoorIds: new Set(),
    solvedChallengeIds: new Set(),
    collectedBatteryIds: new Set(),
    flippedBreakerIds: new Set(),
    gateUnlocked: false,
    escaped: false,
    escapedAtMs: null,
  };
}

function getTeamMemberCount(room: RoomRecord, teamId: string): number {
  let count = 0;
  for (const m of room.members.values()) {
    if (m.teamId === teamId) count++;
  }
  return count;
}

function allocateTeamSlotIndex(room: RoomRecord, teamId: string): number {
  const used = new Set<number>();
  for (const m of room.members.values()) {
    if (m.teamId === teamId) used.add(m.state.slotIndex);
  }
  for (let i = 0; i < TEAM_MAX_PLAYERS; i++) {
    if (!used.has(i)) return i;
  }
  return 0;
}

function buildTeamSummaries(room: RoomRecord): TeamProgressSummary[] {
  const firstCounts = new Map<string, number>();
  for (const fs of room.firstSolvers.values()) {
    firstCounts.set(fs.teamId, (firstCounts.get(fs.teamId) ?? 0) + 1);
  }
  const list: TeamProgressSummary[] = [];
  for (const team of room.teams.values()) {
    list.push({
      teamId: team.id,
      name: team.name,
      color: team.color,
      memberCount: getTeamMemberCount(room, team.id),
      maxMembers: TEAM_MAX_PLAYERS,
      solvedCount: team.solvedChallengeIds.size,
      firstSolveCount: firstCounts.get(team.id) ?? 0,
      keyCount: team.collectedKeyIds.size,
      gateUnlocked: team.gateUnlocked,
      escaped: team.escaped,
      escapedAtMs: team.escapedAtMs,
    });
  }
  return sortTeamLeaderboard(list);
}

function buildCourseDirectory(): CourseDirectoryEntry[] {
  return COURSE_DEFINITIONS.map((def) => {
    const room = rooms.get(courseRoomCode(def.id));
    const teams = room ? buildTeamSummaries(room) : [];
    const playerCount = room ? room.members.size : 0;
    return {
      course: def.id,
      label: def.label,
      shortLabel: def.shortLabel,
      description: def.description,
      accentHex: def.accentHex,
      teamCount: teams.length,
      playerCount,
      maxTeams: COURSE_MAX_TEAMS,
      maxPlayers: COURSE_SERVER_MAX_PLAYERS,
      teams,
    };
  });
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 32; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[crypto.randomInt(0, CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(2).toString('hex').toUpperCase();
}

function clampCoord(val: unknown, min: number, max: number): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  return Math.max(min, Math.min(max, val));
}

function sanitizeId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().slice(0, 64);
  if (!/^[a-zA-Z0-9_\-]+$/.test(cleaned)) return null;
  return cleaned;
}

function toSnapshotForMember(room: RoomRecord, memberTeamId: string): CoopRoomSnapshot {
  const team = room.teams.get(memberTeamId) ?? Array.from(room.teams.values())[0];
  return {
    code: room.code,
    mode: room.mode,
    course: room.course,
    teamId: team?.id,
    teamName: team?.name,
    teamColor: team?.color,
    maxPlayers: room.mode === 'course' ? COURSE_SERVER_MAX_PLAYERS : COOP_MAX_PLAYERS,
    started: room.started,
    language: room.language,
    hostId: room.hostId,
    players: Array.from(room.members.values())
      .map((m) => m.state)
      .sort((a, b) => {
        if (a.teamId !== b.teamId) return (a.teamId ?? '').localeCompare(b.teamId ?? '');
        return a.slotIndex - b.slotIndex;
      }),
    teams: buildTeamSummaries(room),
    firstSolvers: Object.fromEntries(room.firstSolvers.entries()),
    winnerTeamId: room.winnerTeamId,
    winnerTeamName: room.winnerTeamName,
    collectedBagItems: team ? Array.from(team.collectedBagItems) : [],
    collectedClueIds: team ? Array.from(team.collectedClueIds) : [],
    collectedKeyIds: team ? Array.from(team.collectedKeyIds) : [],
    unlockedDoorIds: team ? Array.from(team.unlockedDoorIds) : [],
    solvedChallengeIds: team ? Array.from(team.solvedChallengeIds) : [],
    collectedBatteryIds: team ? Array.from(team.collectedBatteryIds) : [],
    flippedBreakerIds: team ? Array.from(team.flippedBreakerIds) : [],
    gateUnlocked: Boolean(team?.gateUnlocked),
    escaped: Boolean(team?.escaped),
    monster: room.monster,
  };
}

function sendJson(ws: WebSocket, msg: CoopServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcast(room: RoomRecord, msg: CoopServerMessage, excludeId?: string): void {
  const payload = JSON.stringify(msg);
  for (const [id, member] of room.members.entries()) {
    if (excludeId && id === excludeId) continue;
    if (member.ws.readyState === WebSocket.OPEN) {
      member.ws.send(payload);
    }
  }
}

/**
 * Broadcasts each member's own team-isolated snapshot so Team A never receives
 * Team B's private keys/clues/challenges, while everyone sees the updated team leaderboard.
 */
function broadcastRoomUpdated(room: RoomRecord, excludeId?: string): void {
  if (room.mode === 'private') {
    const firstTeamId = Array.from(room.teams.keys())[0];
    if (!firstTeamId) return;
    broadcast(room, { type: 'room:updated', room: toSnapshotForMember(room, firstTeamId) }, excludeId);
    return;
  }
  const cache = new Map<string, string>();
  for (const [id, member] of room.members.entries()) {
    if (excludeId && id === excludeId) continue;
    if (member.ws.readyState !== WebSocket.OPEN) continue;
    let payload = cache.get(member.teamId);
    if (!payload) {
      payload = JSON.stringify({
        type: 'room:updated',
        room: toSnapshotForMember(room, member.teamId),
      } satisfies CoopServerMessage);
      cache.set(member.teamId, payload);
    }
    member.ws.send(payload);
  }
}

function getOrCreateCourseRoom(course: CourseId, defaultLanguage: ProgrammingLanguage): RoomRecord {
  const code = courseRoomCode(course);
  const existing = rooms.get(code);
  if (existing) return existing;
  const created: RoomRecord = {
    code,
    mode: 'course',
    course,
    started: true, // Open course servers are always live
    language: defaultLanguage,
    hostId: '',
    members: new Map(),
    teams: new Map(),
    firstSolvers: new Map(),
    nextTeamColorIndex: 0,
    winnerTeamId: null,
    winnerTeamName: null,
    monster: null,
  };
  rooms.set(code, created);
  return created;
}

function detachClientFromRoom(clientId: string, currentRoomCode: string | null): void {
  if (!currentRoomCode) return;
  const room = rooms.get(currentRoomCode);
  if (!room) return;
  const departing = room.members.get(clientId);
  room.members.delete(clientId);

  if (departing && room.mode === 'course') {
    // Clean up empty teams inside course servers so labels like Group A stay reusable
    if (getTeamMemberCount(room, departing.teamId) === 0) {
      room.teams.delete(departing.teamId);
    }
  }

  if (room.members.size === 0) {
    rooms.delete(currentRoomCode);
    return;
  }

  if (room.hostId === clientId) {
    const nextHost = Array.from(room.members.values()).sort(
      (a, b) => a.state.slotIndex - b.state.slotIndex
    )[0];
    room.hostId = nextHost.id;
    for (const m of room.members.values()) {
      m.state.isHost = m.id === room.hostId;
    }
  }
  broadcastRoomUpdated(room);
}

function resolveOrCreateCourseTeam(
  room: RoomRecord,
  requestedTeamId: unknown,
  requestedTeamName: unknown
): { team: TeamRecord } | { error: string } {
  const sanitizedTargetId = sanitizeId(requestedTeamId);
  if (sanitizedTargetId) {
    const existing = room.teams.get(sanitizedTargetId);
    if (!existing) {
      return { error: 'Selected team no longer exists. Create a new team instead.' };
    }
    if (getTeamMemberCount(room, existing.id) >= TEAM_MAX_PLAYERS) {
      return { error: `${existing.name} is full (${TEAM_MAX_PLAYERS}/${TEAM_MAX_PLAYERS} players).` };
    }
    return { team: existing };
  }

  const desiredName = sanitizeTeamName(requestedTeamName);
  if (desiredName) {
    const byName = Array.from(room.teams.values()).find(
      (t) => t.name.toLowerCase() === desiredName.toLowerCase()
    );
    if (byName) {
      if (getTeamMemberCount(room, byName.id) >= TEAM_MAX_PLAYERS) {
        return { error: `${byName.name} is full (${TEAM_MAX_PLAYERS}/${TEAM_MAX_PLAYERS} players).` };
      }
      return { team: byName };
    }
  }

  if (room.teams.size >= COURSE_MAX_TEAMS) {
    return { error: `This course server reached ${COURSE_MAX_TEAMS} active teams. Join an open team.` };
  }

  const label = desiredName || nextAvailableTeamLabel(Array.from(room.teams.values()).map((t) => t.name));
  const id = `team-${crypto.randomBytes(4).toString('hex')}`;
  const team = createTeamRecord(id, label, room.nextTeamColorIndex++);
  room.teams.set(id, team);
  return { team };
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size, connectedClients });
  });

  app.get('/api/courses', (_req, res) => {
    res.json({ courses: buildCourseDirectory() });
  });

  const isProduction = process.env.NODE_ENV === 'production';
  const httpServer = http.createServer(app);

  // Attach WebSocket server on /ws using the same port 3000
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: MAX_PAYLOAD_BYTES,
  });

  wss.on('connection', (ws) => {
    if (connectedClients >= MAX_TOTAL_CLIENTS) {
      sendJson(ws, { type: 'room:error', message: 'Server is currently full. Please try again shortly.' });
      ws.close();
      return;
    }
    connectedClients++;
    const clientId = crypto.randomUUID();
    let activeRoomCode: string | null = null;

    ws.on('message', (raw) => {
      let msg: CoopClientMessage;
      try {
        msg = JSON.parse(String(raw)) as CoopClientMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'course:list') {
        sendJson(ws, { type: 'course:directory', courses: buildCourseDirectory() });
        return;
      }

      if (msg.type === 'course:join') {
        const course = normalizeCourseId(msg.course);
        if (!course) {
          sendJson(ws, { type: 'room:error', message: 'Please choose a valid course server.' });
          return;
        }
        const lang: ProgrammingLanguage = ALLOWED_LANGUAGES.has(msg.language) ? msg.language : 'python';
        detachClientFromRoom(clientId, activeRoomCode);
        activeRoomCode = null;

        const room = getOrCreateCourseRoom(course, lang);
        if (room.members.size >= COURSE_SERVER_MAX_PLAYERS) {
          sendJson(ws, {
            type: 'room:error',
            message: `Course server is full (${COURSE_SERVER_MAX_PLAYERS}/${COURSE_SERVER_MAX_PLAYERS}).`,
          });
          return;
        }
        const resolved = resolveOrCreateCourseTeam(room, msg.teamId, msg.teamName);
        if ('error' in resolved) {
          sendJson(ws, { type: 'room:error', message: resolved.error });
          return;
        }
        const { team } = resolved;
        const slotIndex = allocateTeamSlotIndex(room, team.id);
        if (!room.hostId) {
          room.hostId = clientId;
        }
        const playerState: CoopPlayerState = {
          id: clientId,
          name: sanitizePlayerName(msg.name),
          color: team.color,
          slotIndex,
          isHost: room.hostId === clientId,
          teamId: team.id,
          teamName: team.name,
          teamColor: team.color,
          x: (team.colorIndex % 4 - 1.5) * 1.4 + (slotIndex - 1.5) * 0.5,
          y: 0.14,
          z: 184,
          yaw: 0,
          floor: 0,
          flashlightOn: false,
          moving: false,
          downed: false,
        };
        room.members.set(clientId, { id: clientId, ws, teamId: team.id, state: playerState });
        activeRoomCode = room.code;
        sendJson(ws, {
          type: 'room:joined',
          playerId: clientId,
          room: toSnapshotForMember(room, team.id),
        });
        broadcastRoomUpdated(room, clientId);
        return;
      }

      if (msg.type === 'course:switch-team') {
        if (!activeRoomCode) return;
        const room = rooms.get(activeRoomCode);
        if (!room || room.mode !== 'course') return;
        const member = room.members.get(clientId);
        if (!member) return;

        const oldTeamId = member.teamId;
        const resolved = resolveOrCreateCourseTeam(room, msg.teamId, msg.teamName);
        if ('error' in resolved) {
          sendJson(ws, { type: 'room:error', message: resolved.error });
          return;
        }
        const { team } = resolved;
        if (team.id === oldTeamId) return;

        member.teamId = team.id;
        member.state.teamId = team.id;
        member.state.teamName = team.name;
        member.state.teamColor = team.color;
        member.state.color = team.color;
        member.state.slotIndex = allocateTeamSlotIndex(room, team.id);
        member.state.downed = false;

        if (getTeamMemberCount(room, oldTeamId) === 0) {
          room.teams.delete(oldTeamId);
        }
        broadcastRoomUpdated(room);
        return;
      }

      if (msg.type === 'room:create') {
        detachClientFromRoom(clientId, activeRoomCode);
        if (rooms.size >= MAX_ROOMS) {
          sendJson(ws, { type: 'room:error', message: 'Server room capacity reached. Try again shortly.' });
          return;
        }
        const lang: ProgrammingLanguage = ALLOWED_LANGUAGES.has(msg.language) ? msg.language : 'python';
        const code = generateRoomCode();
        const defaultTeam = createTeamRecord(`team-${code}`, 'Squad', 0);
        const playerState: CoopPlayerState = {
          id: clientId,
          name: sanitizePlayerName(msg.name),
          color: COOP_SLOT_COLORS[0],
          slotIndex: 0,
          isHost: true,
          x: 0,
          y: 0.14,
          z: 184,
          yaw: 0,
          floor: 0,
          flashlightOn: false,
          moving: false,
          downed: false,
        };
        const room: RoomRecord = {
          code,
          mode: 'private',
          started: false,
          language: lang,
          hostId: clientId,
          members: new Map([[clientId, { id: clientId, ws, teamId: defaultTeam.id, state: playerState }]]),
          teams: new Map([[defaultTeam.id, defaultTeam]]),
          firstSolvers: new Map(),
          nextTeamColorIndex: 1,
          winnerTeamId: null,
          winnerTeamName: null,
          monster: null,
        };
        rooms.set(code, room);
        activeRoomCode = code;
        sendJson(ws, {
          type: 'room:joined',
          playerId: clientId,
          room: toSnapshotForMember(room, defaultTeam.id),
        });
        return;
      }

      if (msg.type === 'room:join') {
        const code = normalizeRoomCode(msg.code);
        if (!code) {
          sendJson(ws, { type: 'room:error', message: 'Enter a valid 4-character room code.' });
          return;
        }
        const room = rooms.get(code);
        if (!room || room.mode !== 'private') {
          sendJson(ws, { type: 'room:error', message: `Room "${code}" not found.` });
          return;
        }
        if (room.members.size >= COOP_MAX_PLAYERS && !room.members.has(clientId)) {
          sendJson(ws, { type: 'room:error', message: `Room "${code}" is full (4/4 players).` });
          return;
        }
        detachClientFromRoom(clientId, activeRoomCode);
        const defaultTeam = Array.from(room.teams.values())[0];
        const slotIndex = allocateTeamSlotIndex(room, defaultTeam.id);
        const playerState: CoopPlayerState = {
          id: clientId,
          name: sanitizePlayerName(msg.name),
          color: COOP_SLOT_COLORS[slotIndex % COOP_SLOT_COLORS.length],
          slotIndex,
          isHost: false,
          x: (slotIndex - 1.5) * 0.9,
          y: 0.14,
          z: 184,
          yaw: 0,
          floor: 0,
          flashlightOn: false,
          moving: false,
          downed: false,
        };
        room.members.set(clientId, { id: clientId, ws, teamId: defaultTeam.id, state: playerState });
        activeRoomCode = code;
        const snapshot = toSnapshotForMember(room, defaultTeam.id);
        sendJson(ws, { type: 'room:joined', playerId: clientId, room: snapshot });
        broadcast(room, { type: 'room:updated', room: snapshot }, clientId);
        return;
      }

      if (msg.type === 'room:leave') {
        detachClientFromRoom(clientId, activeRoomCode);
        activeRoomCode = null;
        return;
      }

      if (!activeRoomCode) return;
      const room = rooms.get(activeRoomCode);
      if (!room) {
        activeRoomCode = null;
        return;
      }
      const member = room.members.get(clientId);
      if (!member) return;
      const team = room.teams.get(member.teamId);
      if (!team) return;

      if (msg.type === 'room:language') {
        if (room.hostId !== clientId || !ALLOWED_LANGUAGES.has(msg.language)) return;
        room.language = msg.language;
        broadcastRoomUpdated(room);
        return;
      }

      if (msg.type === 'game:start') {
        if (room.mode === 'private' && room.hostId !== clientId) return;
        room.started = true;
        if (room.mode === 'private') {
          broadcast(room, { type: 'game:started', room: toSnapshotForMember(room, team.id) });
        } else {
          sendJson(ws, { type: 'game:started', room: toSnapshotForMember(room, team.id) });
        }
        return;
      }

      if (msg.type === 'player:pose') {
        const x = clampCoord(msg.x, -160, 160);
        const y = clampCoord(msg.y, -2, 20);
        const z = clampCoord(msg.z, -200, 230);
        const yaw = clampCoord(msg.yaw, -Math.PI * 100, Math.PI * 100);
        if (x === null || y === null || z === null || yaw === null) return;
        if (!ALLOWED_FLOORS.has(msg.floor)) return;
        member.state.x = x;
        member.state.y = y;
        member.state.z = z;
        member.state.yaw = yaw;
        member.state.floor = msg.floor;
        member.state.flashlightOn = Boolean(msg.flashlightOn);
        member.state.moving = Boolean(msg.moving);
        member.state.downed = Boolean(msg.downed);
        broadcast(room, { type: 'player:posed', player: member.state }, clientId);
        return;
      }

      // Idempotent team-isolated progression events
      if (msg.type === 'shared:bag' && ALLOWED_BAG_ITEMS.has(msg.itemKind)) {
        if (!team.collectedBagItems.has(msg.itemKind)) {
          team.collectedBagItems.add(msg.itemKind);
          broadcastRoomUpdated(room);
        }
        return;
      }

      if (msg.type === 'shared:clue') {
        const id = sanitizeId(msg.clueId);
        if (id && !team.collectedClueIds.has(id)) {
          team.collectedClueIds.add(id);
          broadcastRoomUpdated(room);
        }
        return;
      }

      if (msg.type === 'shared:key') {
        const id = sanitizeId(msg.keyId);
        if (id && !team.collectedKeyIds.has(id)) {
          team.collectedKeyIds.add(id);
          broadcastRoomUpdated(room);
        }
        return;
      }

      if (msg.type === 'shared:door' && Array.isArray(msg.doorIds)) {
        let changed = false;
        for (const rawId of msg.doorIds.slice(0, 12)) {
          const id = sanitizeId(rawId);
          if (id && !team.unlockedDoorIds.has(id)) {
            team.unlockedDoorIds.add(id);
            changed = true;
          }
        }
        if (changed) {
          broadcastRoomUpdated(room);
        }
        return;
      }

      if (msg.type === 'shared:challenge') {
        const id = sanitizeId(msg.challengeId);
        if (id && !team.solvedChallengeIds.has(id)) {
          team.solvedChallengeIds.add(id);
          if (room.mode === 'course') {
            const claim = claimFirstSolver(room.firstSolvers, id, {
              teamId: team.id,
              teamName: team.name,
              teamColor: team.color,
              solvedAtMs: Date.now(),
            });
            if (claim.claimed) {
              room.firstSolvers.set(id, claim.record);
              broadcast(room, {
                type: 'challenge:first-solved',
                challengeId: id,
                teamId: team.id,
                teamName: team.name,
                teamColor: team.color,
              });
            }
          }
          broadcastRoomUpdated(room);
        }
        return;
      }

      if (msg.type === 'shared:battery') {
        const id = sanitizeId(msg.batteryId);
        if (id && !team.collectedBatteryIds.has(id)) {
          team.collectedBatteryIds.add(id);
          broadcastRoomUpdated(room);
        }
        return;
      }

      if (msg.type === 'shared:breaker') {
        const id = sanitizeId(msg.breakerId);
        if (id && !team.flippedBreakerIds.has(id)) {
          team.flippedBreakerIds.add(id);
          broadcastRoomUpdated(room);
        }
        return;
      }

      if (msg.type === 'shared:revive') {
        const targetId = sanitizeId(msg.targetPlayerId);
        const target = targetId ? room.members.get(targetId) : undefined;
        if (
          target &&
          target.id !== clientId &&
          canRevivePlayer(
            room.mode === 'course' ? member.teamId : undefined,
            room.mode === 'course' ? target.teamId : undefined,
            target.state.downed
          )
        ) {
          target.state.downed = false;
          broadcast(room, { type: 'player:posed', player: target.state });
          broadcast(room, {
            type: 'player:revived',
            targetPlayerId: target.id,
            reviverName: member.state.name,
          });
        }
        return;
      }

      if (msg.type === 'shared:gate') {
        if (!team.gateUnlocked) {
          team.gateUnlocked = true;
          broadcastRoomUpdated(room);
        }
        return;
      }

      if (msg.type === 'shared:escape') {
        if (!team.escaped) {
          team.escaped = true;
          team.escapedAtMs = Date.now();
          if (room.mode === 'course' && !room.winnerTeamId) {
            room.winnerTeamId = team.id;
            room.winnerTeamName = team.name;
            broadcast(room, {
              type: 'team:won',
              teamId: team.id,
              teamName: team.name,
              teamColor: team.color,
            });
          }
          broadcastRoomUpdated(room);
        }
        return;
      }

      // Host-authoritative monster sync
      if (msg.type === 'monster:sync' && room.hostId === clientId && msg.monster) {
        const mx = clampCoord(msg.monster.x, -160, 160);
        const my = clampCoord(msg.monster.y, -2, 20);
        const mz = clampCoord(msg.monster.z, -200, 230);
        const myaw = clampCoord(msg.monster.yaw, -Math.PI * 100, Math.PI * 100);
        if (mx === null || my === null || mz === null || myaw === null) return;
        room.monster = {
          mode: msg.monster.mode,
          x: mx,
          y: my,
          z: mz,
          yaw: myaw,
          floor: ALLOWED_FLOORS.has(msg.monster.floor) ? msg.monster.floor : 0,
          visible: Boolean(msg.monster.visible),
          speed: clampCoord(msg.monster.speed, 0, 20) ?? 0,
          threatLevel: clampCoord(msg.monster.threatLevel, 0, 1) ?? 0,
          headTilt: clampCoord(msg.monster.headTilt, -2, 2) ?? 0,
        };
        broadcast(room, { type: 'monster:synced', monster: room.monster }, clientId);
        return;
      }

      if (msg.type === 'monster:noise') {
        const nx = clampCoord(msg.x, -160, 160);
        const nz = clampCoord(msg.z, -200, 230);
        if (nx === null || nz === null) return;
        const severity = msg.severity === 'loud' ? 'loud' : 'soft';
        broadcast(room, { type: 'monster:noise', x: nx, z: nz, severity }, clientId);
      }
    });

    ws.on('close', () => {
      connectedClients = Math.max(0, connectedClients - 1);
      detachClientFromRoom(clientId, activeRoomCode);
      activeRoomCode = null;
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api|\/ws).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Code Escape server listening on http://localhost:${PORT} (ws:/ws)`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
