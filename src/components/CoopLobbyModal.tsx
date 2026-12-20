import { useEffect, useState } from 'react';
import {
  Copy,
  Check,
  Crown,
  LogIn,
  Plus,
  Users,
  X,
  Play,
  Trophy,
  RefreshCw,
  Globe,
  Lock,
} from 'lucide-react';
import {
  COOP_MAX_PLAYERS,
  COOP_SLOT_COLORS,
  CoopRoomSnapshot,
  CourseDirectoryEntry,
  CourseId,
} from '../network/coopProtocol';
import {
  COURSE_DEFINITIONS,
  COURSE_MAX_TEAMS,
  COURSE_SERVER_MAX_PLAYERS,
  getCourseDefinition,
  nextAvailableTeamLabel,
} from '../network/courseServerRules';
import { LANGUAGE_DISPLAY_NAMES, ProgrammingLanguage } from '../game/codeEvaluator';
import { TeammateAvatarPreview } from './TeammateAvatarPreview';

interface CoopLobbyModalProps {
  room: CoopRoomSnapshot | null;
  playerId: string | null;
  selectedLanguage: ProgrammingLanguage;
  courseDirectory: CourseDirectoryEntry[];
  error: string | null;
  busy: boolean;
  onRefreshCourses: () => void;
  onJoinCourseTeam: (course: CourseId, name: string, opts: { teamId?: string; teamName?: string }) => void;
  onSwitchCourseTeam: (opts: { teamId?: string; teamName?: string }) => void;
  onCreateRoom: (name: string) => void;
  onJoinRoom: (code: string, name: string) => void;
  onLeaveRoom: () => void;
  onStartCoopGame: () => void;
  onClose: () => void;
}

type LobbyTab = 'course' | 'private';

export function CoopLobbyModal({
  room,
  playerId,
  selectedLanguage,
  courseDirectory,
  error,
  busy,
  onRefreshCourses,
  onJoinCourseTeam,
  onSwitchCourseTeam,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onStartCoopGame,
  onClose,
}: CoopLobbyModalProps) {
  const [tab, setTab] = useState<LobbyTab>(room?.mode === 'private' ? 'private' : 'course');
  const [playerName, setPlayerName] = useState('Peter');
  const [selectedCourse, setSelectedCourse] = useState<CourseId>(room?.course ?? 'comsci');
  const [customTeamName, setCustomTeamName] = useState('');
  const [creatingTeamInServer, setCreatingTeamInServer] = useState(false);
  const [newServerTeamName, setNewServerTeamName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [previewSlot, setPreviewSlot] = useState(0);

  useEffect(() => {
    onRefreshCourses();
  }, [onRefreshCourses]);

  useEffect(() => {
    if (room?.mode === 'course' && room.course) {
      setTab('course');
      setSelectedCourse(room.course);
    } else if (room?.mode === 'private') {
      setTab('private');
    }
  }, [room?.mode, room?.course]);

  const isCourseRoom = room?.mode === 'course';
  const isHost = Boolean(room && playerId && room.hostId === playerId);
  const activePlayer = room?.players.find((p) => p.id === playerId);
  const previewName = activePlayer?.name ?? (playerName.trim() || 'Peter');
  const previewColor =
    activePlayer?.teamColor ??
    activePlayer?.color ??
    COOP_SLOT_COLORS[previewSlot % COOP_SLOT_COLORS.length];

  const dirEntry = courseDirectory.find((c) => c.course === selectedCourse);
  const activeCourseDef = getCourseDefinition(selectedCourse);
  const availableTeams = dirEntry?.teams ?? [];
  const nextDefaultGroup = nextAvailableTeamLabel(availableTeams.map((t) => t.name));

  // Roster players for the current room (filtered to own team in course mode)
  const myTeamPlayers = isCourseRoom
    ? room.players.filter((p) => p.teamId === room.teamId)
    : room?.players ?? [];
  const courseTeams = isCourseRoom ? room.teams ?? [] : [];

  const handleCopyCode = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.code).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#04060a]/94 pointer-events-auto overflow-y-auto"
      role="dialog"
      aria-label="Course Servers and Team Lobby"
      data-testid="coop-lobby-modal"
    >
      <div className="w-full max-w-4xl max-h-[94vh] flex flex-col bg-[#0b0e15] border border-cyan-500/35 rounded-lg shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-[#101520] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-semibold text-[#f4f1ea] truncate">
                {isCourseRoom
                  ? `${getCourseDefinition(room.course!).shortLabel} Open Server · ${room.teamName ?? 'Team'}`
                  : 'Multiplayer Servers & Teams'}
              </h2>
              <p className="text-[10px] sm:text-[11px] font-mono-tabular text-[#8f98a8] truncate">
                Up to {COURSE_MAX_TEAMS} teams × {COOP_MAX_PLAYERS} members ({COURSE_SERVER_MAX_PLAYERS} players) per course server
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close multiplayer lobby"
            className="p-1.5 text-[#a8b0bf] hover:text-white bg-[#171c28] hover:bg-[#232b3d] border border-white/12 rounded shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Tabs (only when not currently inside a room) */}
        {!room && (
          <div className="flex items-center gap-1 px-4 sm:px-5 pt-3 bg-[#0b0e15] border-b border-white/10 shrink-0">
            <button
              type="button"
              data-lobby-tab="course"
              onClick={() => setTab('course')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                tab === 'course'
                  ? 'border-cyan-400 text-cyan-200'
                  : 'border-transparent text-[#8f98a8] hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Course Servers (Open)</span>
            </button>
            <button
              type="button"
              data-lobby-tab="private"
              onClick={() => setTab('private')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                tab === 'private'
                  ? 'border-amber-400 text-amber-200'
                  : 'border-transparent text-[#8f98a8] hover:text-white'
              }`}
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Private Squad (Code)</span>
            </button>
          </div>
        )}

        <div className="p-4 sm:p-5 flex flex-col md:flex-row gap-5 overflow-y-auto flex-1">
          {/* Live 3D Survivor Avatar Preview */}
          <div className="hidden md:flex flex-col w-[205px] shrink-0 space-y-2.5">
            <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-[#9aa3b2]">
              <span>Survivor 3D View</span>
              <span className="text-cyan-300">Drag</span>
            </div>
            <TeammateAvatarPreview
              name={room?.teamName ? `[${room.teamName}] ${previewName}` : previewName}
              colorHex={previewColor}
            />
            {!room && tab === 'private' && (
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-mono-tabular text-[#8f98a8]">Slot Colors</span>
                <div className="flex items-center gap-1.5">
                  {COOP_SLOT_COLORS.map((c, idx) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setPreviewSlot(idx)}
                      aria-label={`Preview slot ${idx + 1} color`}
                      className={`w-4 h-4 rounded-sm border transition-transform ${
                        previewSlot === idx ? 'border-white scale-110' : 'border-white/25 opacity-75'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            )}
            <p className="text-[11px] text-[#8f98a8] leading-snug">
              Players in the same course share the campus &amp; monster, while each team races with its own keys and progress.
            </p>
          </div>

          <div className="flex-1 min-w-0 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-md bg-red-950/60 border border-red-500/45 px-3.5 py-2.5 text-xs text-red-200"
              >
                {error}
              </div>
            )}

            {/* === NOT IN A ROOM === */}
            {!room && (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="coop-player-name"
                    className="block text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#9aa3b2] mb-1.5"
                  >
                    Your Display Name
                  </label>
                  <input
                    id="coop-player-name"
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Enter name"
                    className="w-full px-3 py-2 text-sm bg-[#06090f] border border-white/18 rounded-md text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>

                {tab === 'course' ? (
                  <div className="space-y-4">
                    {/* Course Picker */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#9aa3b2]">
                          1. Choose Your Course Server
                        </span>
                        <button
                          type="button"
                          onClick={onRefreshCourses}
                          aria-label="Refresh course server counts"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-mono-tabular text-cyan-200 bg-[#111926] hover:bg-[#1a2638] border border-white/12 rounded"
                        >
                          <RefreshCw className="w-3 h-3" aria-hidden="true" />
                          <span>Refresh</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2" role="radiogroup" aria-label="Course Server">
                        {COURSE_DEFINITIONS.map((def) => {
                          const stat = courseDirectory.find((c) => c.course === def.id);
                          const active = selectedCourse === def.id;
                          return (
                            <button
                              key={def.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              data-course-option={def.id}
                              onClick={() => setSelectedCourse(def.id)}
                              className={`text-left rounded-md border px-3 py-2.5 transition-colors ${
                                active
                                  ? 'bg-[#102032] border-cyan-400 text-white'
                                  : 'bg-[#080c13] border-white/12 text-[#c8cfdc] hover:border-white/25'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-xs font-semibold flex items-center gap-1.5 truncate">
                                  <span
                                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                                    style={{ backgroundColor: def.accentHex }}
                                  />
                                  <span className="truncate">{def.shortLabel}</span>
                                </span>
                                <span className="text-[10px] font-mono-tabular text-cyan-300 shrink-0">
                                  {stat ? `${stat.playerCount}/${stat.maxPlayers}` : `0/${COURSE_SERVER_MAX_PLAYERS}`}
                                </span>
                              </div>
                              <div className="text-[10px] text-[#8f98a8] mt-1 truncate">
                                {stat ? `${stat.teamCount} team${stat.teamCount === 1 ? '' : 's'} active` : 'Open server'}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Team Picker / Create New Team */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#9aa3b2]">
                          2. Join or Create a Team ({activeCourseDef.shortLabel})
                        </span>
                        <span className="text-[10px] font-mono-tabular text-[#8f98a8]">
                          4 members max / team
                        </span>
                      </div>

                      {availableTeams.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-0.5">
                          {availableTeams.map((team) => {
                            const full = team.memberCount >= team.maxMembers;
                            return (
                              <button
                                key={team.teamId}
                                type="button"
                                disabled={busy || full}
                                onClick={() =>
                                  onJoinCourseTeam(selectedCourse, playerName.trim() || 'Survivor', {
                                    teamId: team.teamId,
                                  })
                                }
                                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md border text-left transition-colors ${
                                  full
                                    ? 'bg-[#080b11] border-white/10 text-[#667085] opacity-65 cursor-not-allowed'
                                    : 'bg-[#0e1522] border-white/16 hover:border-cyan-400 text-white'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="w-3 h-3 rounded-sm shrink-0"
                                    style={{ backgroundColor: team.color }}
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold truncate">{team.name}</div>
                                    <div className="text-[10px] font-mono-tabular text-[#9aa3b2]">
                                      {team.keyCount} keys · {team.solvedCount} solved
                                    </div>
                                  </div>
                                </div>
                                <span className="text-[10px] font-mono-tabular px-2 py-0.5 rounded bg-black/40 border border-white/10 shrink-0">
                                  {full ? 'FULL' : `${team.memberCount}/${team.maxMembers}`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label
                          htmlFor="course-team-name"
                          className="block text-[10px] font-mono-tabular uppercase tracking-[0.12em] text-cyan-300"
                        >
                          Custom Group Name
                        </label>
                        <div className="flex flex-col sm:flex-row items-stretch gap-2">
                          <input
                            id="course-team-name"
                            type="text"
                            maxLength={18}
                            value={customTeamName}
                            onChange={(e) => setCustomTeamName(e.target.value)}
                            placeholder={`e.g. ByteHunters, Team Alpha (${nextDefaultGroup})`}
                            className="flex-1 px-3 py-2.5 text-xs sm:text-sm bg-[#06090f] border border-white/18 rounded-md text-white focus:outline-none focus:border-cyan-400"
                          />
                          <button
                            type="button"
                            data-course-create="true"
                            disabled={busy}
                            onClick={() =>
                              onJoinCourseTeam(selectedCourse, playerName.trim() || 'Survivor', {
                                teamName: customTeamName.trim() || nextDefaultGroup,
                              })
                            }
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#08090b] bg-cyan-300 hover:bg-cyan-200 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                          >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                            <span>Create &amp; Join {customTeamName.trim() || nextDefaultGroup}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* === PRIVATE ROOM TAB === */
                  <div className="space-y-4">
                    <button
                      type="button"
                      data-coop-create="true"
                      disabled={busy}
                      onClick={() => onCreateRoom(playerName.trim() || 'Survivor')}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-[#08090b] bg-cyan-300 hover:bg-cyan-200 disabled:opacity-50 rounded-md transition-colors"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Create Private 4P Room ({LANGUAGE_DISPLAY_NAMES[selectedLanguage]})</span>
                    </button>

                    <div className="relative flex items-center py-1">
                      <div className="flex-1 border-t border-white/10" />
                      <span className="px-3 text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-[#6b7280]">
                        Or Join With Code
                      </span>
                      <div className="flex-1 border-t border-white/10" />
                    </div>

                    <div className="flex items-stretch gap-2">
                      <label htmlFor="coop-room-code" className="sr-only">
                        4-Character Room Code
                      </label>
                      <input
                        id="coop-room-code"
                        type="text"
                        maxLength={4}
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="CODE"
                        className="flex-1 px-3 py-2.5 text-sm font-mono-tabular tracking-[0.28em] uppercase bg-[#06090f] border border-white/18 rounded-md text-white text-center focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="button"
                        data-coop-join="true"
                        disabled={busy || joinCode.trim().length !== 4}
                        onClick={() => onJoinRoom(joinCode.trim(), playerName.trim() || 'Survivor')}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-[#1e293b] hover:bg-[#334155] disabled:opacity-45 border border-white/18 rounded-md transition-colors whitespace-nowrap"
                      >
                        <LogIn className="w-4 h-4" aria-hidden="true" />
                        <span>Join Room</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* === IN A COURSE SERVER === */}
            {room && isCourseRoom && (
              <div className="space-y-4">
                <div className="rounded-md bg-[#060a12] border border-cyan-500/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-cyan-300">
                      Open Course Server
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span
                        className="w-3.5 h-3.5 rounded-sm shrink-0"
                        style={{ backgroundColor: room.teamColor ?? '#38bdf8' }}
                      />
                      <span data-testid="coop-room-code" className="font-display text-lg font-bold text-white">
                        {getCourseDefinition(room.course!).shortLabel} · {room.teamName}
                      </span>
                    </div>
                  </div>
                  <div className="text-right font-mono-tabular text-[11px] text-[#cbd5e1]">
                    <div>{room.players.length} / {room.maxPlayers ?? COURSE_SERVER_MAX_PLAYERS} players online</div>
                    <div className="text-cyan-300">{courseTeams.length} active team{courseTeams.length === 1 ? '' : 's'}</div>
                  </div>
                </div>

                {room.winnerTeamName && (
                  <div className="rounded-md bg-amber-950/50 border border-amber-400/50 px-3.5 py-2 flex items-center gap-2 text-xs text-amber-100">
                    <Trophy className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                    <span>
                      <strong>{room.winnerTeamName}</strong> escaped first and won this round! You can keep racing to finish.
                    </span>
                  </div>
                )}

                {/* My Team 4-Player Roster */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#9aa3b2]">
                    <span>YOUR TEAM ({room.teamName})</span>
                    <span data-testid="coop-player-count">
                      {myTeamPlayers.length} / {COOP_MAX_PLAYERS} Members
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {Array.from({ length: COOP_MAX_PLAYERS }, (_, slot) => {
                      const p = myTeamPlayers.find((pl) => pl.slotIndex === slot);
                      return (
                        <div
                          key={slot}
                          className={`rounded-md border px-3 py-2 flex items-center gap-2 text-xs ${
                            p
                              ? 'bg-[#121826] border-white/20 text-white'
                              : 'bg-[#080b11] border-dashed border-white/10 text-[#5d6678]'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: p ? room.teamColor ?? p.color : '#252c38' }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold truncate">{p ? p.name : `Open Slot ${slot + 1}`}</div>
                            {p && (
                              <div className="text-[10px] font-mono-tabular text-[#9aa3b2]">
                                {p.id === playerId ? 'You' : 'Teammate'}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* All Competing Teams in This Course Server */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#9aa3b2]">
                    <span className="inline-flex items-center gap-1.5">
                      <Trophy className="w-3 h-3 text-amber-300" aria-hidden="true" />
                      <span>COMPETING TEAMS ({courseTeams.length}/{COURSE_MAX_TEAMS})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNewServerTeamName('');
                        setCreatingTeamInServer((prev) => !prev);
                      }}
                      className="text-[10px] text-cyan-300 hover:underline"
                    >
                      {creatingTeamInServer ? 'Cancel' : '+ New Group'}
                    </button>
                  </div>
                  {creatingTeamInServer && (
                    <div className="flex items-stretch gap-2 pb-1">
                      <label htmlFor="switch-new-group-name" className="sr-only">
                        New Group Name
                      </label>
                      <input
                        id="switch-new-group-name"
                        type="text"
                        maxLength={18}
                        value={newServerTeamName}
                        onChange={(e) => setNewServerTeamName(e.target.value)}
                        placeholder={`Group name (default: ${nextAvailableTeamLabel(courseTeams.map((t) => t.name))})`}
                        className="flex-1 px-2.5 py-1.5 text-xs bg-[#06090f] border border-cyan-500/40 rounded text-white focus:outline-none focus:border-cyan-300"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const targetName =
                            newServerTeamName.trim() ||
                            nextAvailableTeamLabel(courseTeams.map((t) => t.name));
                          onSwitchCourseTeam({ teamName: targetName });
                          setCreatingTeamInServer(false);
                          setNewServerTeamName('');
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-[#08090b] bg-cyan-300 hover:bg-cyan-200 rounded shrink-0"
                      >
                        Create
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-0.5">
                    {courseTeams.map((team, idx) => {
                      const isMine = team.teamId === room.teamId;
                      const full = team.memberCount >= team.maxMembers;
                      return (
                        <div
                          key={team.teamId}
                          className={`rounded border px-2.5 py-2 flex items-center justify-between gap-2 text-xs ${
                            isMine
                              ? 'bg-cyan-950/35 border-cyan-400/50 text-white'
                              : 'bg-[#080c13] border-white/10 text-[#cbd5e1]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[10px] font-mono-tabular text-[#8f98a8] w-4 shrink-0">
                              #{idx + 1}
                            </span>
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: team.color }}
                            />
                            <div className="min-w-0">
                              <div className="font-semibold truncate">
                                {team.name} {isMine ? '(You)' : ''}
                              </div>
                              <div className="text-[10px] font-mono-tabular text-[#9aa3b2]">
                                {team.escaped
                                  ? 'ESCAPED'
                                  : team.gateUnlocked
                                    ? 'GATE OPEN'
                                    : `${team.keyCount} keys · ${team.solvedCount} solved${
                                        (team.firstSolveCount ?? 0) > 0
                                          ? ` · ${team.firstSolveCount} ✅`
                                          : ''
                                      }`}
                              </div>
                            </div>
                          </div>
                          {!isMine && !full ? (
                            <button
                              type="button"
                              onClick={() => onSwitchCourseTeam({ teamId: team.teamId })}
                              className="px-2 py-1 text-[10px] font-semibold text-cyan-200 bg-[#122033] hover:bg-[#1a304c] border border-cyan-500/35 rounded shrink-0"
                            >
                              Switch ({team.memberCount}/{team.maxMembers})
                            </button>
                          ) : (
                            <span className="text-[10px] font-mono-tabular text-[#8f98a8] shrink-0">
                              {team.memberCount}/{team.maxMembers}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={onLeaveRoom}
                    className="px-3.5 py-2.5 text-xs font-medium text-[#cbd5e1] bg-[#141822] hover:bg-[#1f2636] border border-white/14 rounded-md"
                  >
                    Leave Server
                  </button>
                  <button
                    type="button"
                    data-coop-start="true"
                    onClick={onStartCoopGame}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#991b1b] hover:bg-[#b91c1c] border border-[#dc2626] rounded-md shadow"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Enter Campus Server</span>
                  </button>
                </div>
              </div>
            )}

            {/* === IN A PRIVATE ROOM === */}
            {room && !isCourseRoom && (
              <div className="space-y-4">
                <div className="rounded-md bg-[#060a12] border border-cyan-500/40 p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-cyan-300">
                      Share Room Code
                    </div>
                    <div
                      data-testid="coop-room-code"
                      className="font-mono-tabular text-3xl font-bold tracking-[0.3em] text-white mt-0.5"
                    >
                      {room.code}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-cyan-100 bg-[#122033] hover:bg-[#1a304c] border border-cyan-500/35 rounded-md"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#9aa3b2]">
                    <span>SQUAD ROSTER</span>
                    <span data-testid="coop-player-count">
                      {room.players.length} / {COOP_MAX_PLAYERS} Players
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {Array.from({ length: COOP_MAX_PLAYERS }, (_, slot) => {
                      const p = room.players.find((pl) => pl.slotIndex === slot);
                      return (
                        <div
                          key={slot}
                          className={`rounded-md border px-3 py-2.5 flex items-center gap-2.5 text-xs ${
                            p
                              ? 'bg-[#121826] border-white/20 text-white'
                              : 'bg-[#080b11] border-dashed border-white/10 text-[#5d6678]'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-sm shrink-0"
                            style={{ backgroundColor: p ? p.color : '#252c38' }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold truncate flex items-center gap-1">
                              <span>{p ? p.name : `Open Slot ${slot + 1}`}</span>
                              {p?.isHost && (
                                <Crown className="w-3 h-3 text-amber-300 shrink-0" aria-hidden="true" />
                              )}
                            </div>
                            {p && (
                              <div className="text-[10px] font-mono-tabular text-[#9aa3b2]">
                                {p.id === playerId ? 'You' : 'Teammate'}
                                {p.isHost ? ' · Host' : ''}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={onLeaveRoom}
                    className="px-3.5 py-2.5 text-xs font-medium text-[#cbd5e1] bg-[#141822] hover:bg-[#1f2636] border border-white/14 rounded-md"
                  >
                    Leave Room
                  </button>
                  {isHost ? (
                    <button
                      type="button"
                      data-coop-start="true"
                      onClick={onStartCoopGame}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#991b1b] hover:bg-[#b91c1c] border border-[#dc2626] rounded-md shadow"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{room.started ? 'Enter Campus' : 'Start Night (All Players)'}</span>
                    </button>
                  ) : (
                    <span className="text-xs font-mono-tabular text-cyan-300">
                      Waiting for Host to start…
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
