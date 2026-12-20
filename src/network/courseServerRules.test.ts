import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COURSE_DEFINITIONS,
  COURSE_MAX_TEAMS,
  COURSE_SERVER_MAX_PLAYERS,
  canRevivePlayer,
  claimFirstSolver,
  nextAvailableTeamLabel,
  normalizeCourseId,
  pickTeamColor,
  sanitizeTeamName,
  selectVisibleRemotePlayers,
  sortTeamLeaderboard,
} from './courseServerRules';
import type { CoopPlayerState, FirstSolverRecord, TeamProgressSummary } from './coopProtocol';

test('course server catalog defines ComSci and Engineering with 16 teams x 4 players', () => {
  assert.equal(COURSE_MAX_TEAMS, 16);
  assert.equal(COURSE_SERVER_MAX_PLAYERS, 64);
  assert.equal(normalizeCourseId('ComSci'), 'comsci');
  assert.equal(normalizeCourseId(' engineering '), 'engineering');
  assert.equal(normalizeCourseId('invalid-course'), null);
  assert.ok(COURSE_DEFINITIONS.length >= 5);
});

test('team names are sanitized and auto-labeled Group A .. Group P', () => {
  assert.equal(sanitizeTeamName('<script>Alpha!</script>'), 'scriptAlphascript');
  assert.equal(sanitizeTeamName('  Team_1 - CS  '), 'Team_1 - CS');
  assert.equal(nextAvailableTeamLabel([]), 'Group A');
  assert.equal(nextAvailableTeamLabel(['Group A', 'group b']), 'Group C');
  assert.equal(pickTeamColor(0), pickTeamColor(16));
  assert.notEqual(pickTeamColor(0), pickTeamColor(1));
});

test('leaderboard ranks escaped teams first by time, then gate, keys, and solved count', () => {
  const teams: TeamProgressSummary[] = [
    {
      teamId: 't1',
      name: 'Group C',
      color: '#aaa',
      memberCount: 4,
      maxMembers: 4,
      solvedCount: 10,
      keyCount: 2,
      gateUnlocked: false,
      escaped: false,
      escapedAtMs: null,
    },
    {
      teamId: 't2',
      name: 'Group B',
      color: '#bbb',
      memberCount: 4,
      maxMembers: 4,
      solvedCount: 12,
      keyCount: 4,
      gateUnlocked: true,
      escaped: true,
      escapedAtMs: 5000,
    },
    {
      teamId: 't3',
      name: 'Group A',
      color: '#ccc',
      memberCount: 4,
      maxMembers: 4,
      solvedCount: 12,
      keyCount: 4,
      gateUnlocked: true,
      escaped: true,
      escapedAtMs: 3200,
    },
    {
      teamId: 't4',
      name: 'Group D',
      color: '#ddd',
      memberCount: 3,
      maxMembers: 4,
      solvedCount: 8,
      keyCount: 3,
      gateUnlocked: true,
      escaped: false,
      escapedAtMs: null,
    },
  ];
  const sorted = sortTeamLeaderboard(teams);
  assert.deepEqual(
    sorted.map((t) => t.name),
    ['Group A', 'Group B', 'Group D', 'Group C']
  );
});

test('canRevivePlayer isolates revives to same team in course servers', () => {
  assert.equal(canRevivePlayer('team-a', 'team-a', true), true);
  assert.equal(canRevivePlayer('team-a', 'team-b', true), false);
  assert.equal(canRevivePlayer('team-a', 'team-a', false), false);
  // Private room (no teamId) allows squad revive
  assert.equal(canRevivePlayer(undefined, undefined, true), true);
});

test('selectVisibleRemotePlayers prioritizes same-team members and culls distant rivals', () => {
  const mk = (id: string, teamId: string, x: number, z: number): CoopPlayerState => ({
    id,
    name: id,
    color: '#fff',
    slotIndex: 0,
    isHost: false,
    teamId,
    x,
    y: 0,
    z,
    yaw: 0,
    floor: 0,
    flashlightOn: false,
    moving: false,
  });

  const players: CoopPlayerState[] = [
    mk('me', 'A', 0, 0),
    mk('mate-far', 'A', 120, 0),
    mk('rival-near', 'B', 5, 0),
    mk('rival-mid', 'C', 20, 0),
    mk('rival-too-far', 'D', 150, 0),
  ];

  const visible = selectVisibleRemotePlayers('me', 'A', 0, 0, players, 2, 90);
  assert.deepEqual(
    visible.map((p) => p.id),
    ['mate-far', 'rival-near']
  );
});

test('claimFirstSolver preserves the very first solver and breaks leaderboard ties', () => {
  const existing = new Map<string, FirstSolverRecord>();
  const first = claimFirstSolver(existing, 'ch-1', {
    teamId: 't1',
    teamName: 'ByteHunters',
    teamColor: '#38bdf8',
    solvedAtMs: 1000,
  });
  assert.equal(first.claimed, true);
  existing.set('ch-1', first.record);

  const second = claimFirstSolver(existing, 'ch-1', {
    teamId: 't2',
    teamName: 'Group B',
    teamColor: '#fbbf24',
    solvedAtMs: 1200,
  });
  assert.equal(second.claimed, false);
  assert.equal(second.record.teamName, 'ByteHunters');

  const ranked = sortTeamLeaderboard([
    {
      teamId: 't2',
      name: 'Alpha',
      color: '#fbbf24',
      memberCount: 4,
      maxMembers: 4,
      solvedCount: 3,
      firstSolveCount: 0,
      keyCount: 1,
      gateUnlocked: false,
      escaped: false,
      escapedAtMs: null,
    },
    {
      teamId: 't1',
      name: 'Zeta',
      color: '#38bdf8',
      memberCount: 4,
      maxMembers: 4,
      solvedCount: 3,
      firstSolveCount: 2,
      keyCount: 1,
      gateUnlocked: false,
      escaped: false,
      escapedAtMs: null,
    },
  ]);
  assert.deepEqual(
    ranked.map((t) => t.name),
    ['Zeta', 'Alpha']
  );
});
