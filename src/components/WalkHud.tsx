import { useEffect, useState } from 'react';
import {
  Backpack,
  BatteryCharging,
  ChevronDown,
  ChevronUp,
  Compass,
  Cpu,
  Eye,
  EyeOff,
  FileText,
  Flashlight,
  Heart,
  HeartPulse,
  Home,
  KeyRound,
  Lock,
  LogOut,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Skull,
  Target,
  Terminal,
  Trophy,
  Unlock,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type {
  BagItemKind,
  CampusChallengeSpec,
  CampusInteractPrompt,
} from '../game/codeEscapeEngine';
import {
  CAMPUS_CAMPAIGN_STAGES,
  getActiveObjectiveHint,
} from '../game/codeEscapeEngine';
import { LANGUAGE_DISPLAY_NAMES, ProgrammingLanguage } from '../game/codeEvaluator';
import {
  DIFFICULTY_PRESETS,
  DifficultyId,
  EscapeReportCard,
} from '../game/survivalRules';
import { EscapeClue, FloorIndex, InteractableSpec } from '../house/layout';
import type { BuildingMode } from './HorrorViewport';
import type { CourseId, FirstSolverRecord, TeamProgressSummary } from '../network/coopProtocol';
import { getCourseDefinition } from '../network/courseServerRules';

interface WalkHudProps {
  buildingMode: BuildingMode;
  currentRoom: string;
  activeFloor: FloorIndex;
  clues: EscapeClue[];
  discoveredClueIndices: number[];
  activeNote: string | null;
  nearbyInteractable: InteractableSpec | null;
  activeHidingSpot: InteractableSpec | null;
  walkedInSpot: InteractableSpec | null;
  flashlightOn: boolean;
  exitUnlocked: boolean;
  keypadOpen: boolean;
  escaped: boolean;
  gameOver?: boolean;
  elapsedSec: number;
  selectedLanguage: ProgrammingLanguage;
  selectedCourse?: CourseId;
  difficulty?: DifficultyId;
  livesRemaining?: number;
  maxLives?: number;
  stamina?: number;
  staminaExhausted?: boolean;
  battery?: number;
  localDowned?: boolean;
  reviveTeammatePrompt?: { id: string; name: string } | null;
  reportCard?: EscapeReportCard | null;
  collectedBagItems: ReadonlySet<BagItemKind>;
  collectedClueIds?: ReadonlySet<string>;
  collectedKeyIds: ReadonlySet<string>;
  unlockedDoorIds: ReadonlySet<string>;
  solvedChallengeIds: ReadonlySet<string>;
  flippedBreakerIds?: ReadonlySet<string>;
  gateUnlocked: boolean;
  nearbyCampusPrompt: CampusInteractPrompt | null;
  modalOpen: boolean;
  pauseOpen: boolean;
  audioMuted?: boolean;
  isTouchEnv?: boolean;
  isFullscreen?: boolean;
  rotatedLandscape?: boolean;
  isPortrait?: boolean;
  monsterThreat?: number;
  monsterChasing?: boolean;
  coopRoomCode?: string | null;
  coopPlayerCount?: number;
  coopCourseLabel?: string | null;
  coopTeamId?: string | null;
  coopTeamName?: string | null;
  coopTeamColor?: string | null;
  courseTeams?: TeamProgressSummary[];
  firstSolvers?: Record<string, FirstSolverRecord>;
  coopWinnerTeamName?: string | null;
  onOpenBag: () => void;
  onToggleMute?: () => void;
  onToggleFullscreen?: () => void;
  onToggleLandscape?: () => void;
  onOpenCoopLobby?: () => void;
  onTogglePause: () => void;
  onOpenMainMenu: () => void;
  onCampusInteract: (prompt: CampusInteractPrompt) => void;
  onReviveTeammate?: (playerId: string, name: string) => void;
  onDismissNote: () => void;
  onInteract: (item: InteractableSpec) => void;
  onToggleHide: (item: InteractableSpec | null) => void;
  onToggleFlashlight: () => void;
  onExitWalkMode: () => void;
  onCloseKeypad: () => void;
  onSubmitCode: (code: string) => boolean;
  onResetRun: () => void;
}

export function WalkHud({
  buildingMode,
  currentRoom,
  activeFloor,
  clues,
  discoveredClueIndices,
  activeNote,
  nearbyInteractable,
  activeHidingSpot,
  walkedInSpot,
  flashlightOn,
  exitUnlocked,
  keypadOpen,
  escaped,
  gameOver = false,
  elapsedSec,
  selectedLanguage,
  selectedCourse = 'comsci',
  difficulty = 'normal',
  livesRemaining = 3,
  maxLives = 3,
  stamina = 100,
  staminaExhausted = false,
  battery = 100,
  localDowned = false,
  reviveTeammatePrompt = null,
  reportCard = null,
  collectedBagItems,
  collectedClueIds,
  collectedKeyIds,
  unlockedDoorIds,
  solvedChallengeIds,
  flippedBreakerIds,
  gateUnlocked,
  nearbyCampusPrompt,
  modalOpen,
  pauseOpen,
  audioMuted = false,
  isTouchEnv = false,
  isFullscreen = false,
  rotatedLandscape = false,
  isPortrait = false,
  monsterThreat = 0,
  monsterChasing = false,
  coopRoomCode = null,
  coopPlayerCount = 0,
  coopCourseLabel = null,
  coopTeamId = null,
  coopTeamName = null,
  coopTeamColor = null,
  courseTeams = [],
  firstSolvers = {},
  coopWinnerTeamName = null,
  onOpenBag,
  onToggleMute,
  onToggleFullscreen,
  onToggleLandscape,
  onOpenCoopLobby,
  onTogglePause,
  onOpenMainMenu,
  onCampusInteract,
  onReviveTeammate,
  onDismissNote,
  onInteract,
  onToggleHide,
  onToggleFlashlight,
  onExitWalkMode,
  onCloseKeypad,
  onSubmitCode,
  onResetRun,
}: WalkHudProps) {
  const [enteredCode, setEnteredCode] = useState('');
  const [keypadError, setKeypadError] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [objectiveExpanded, setObjectiveExpanded] = useState(false);
  const compactHud = rotatedLandscape || isTouchEnv;

  useEffect(() => {
    if (!keypadOpen) {
      setEnteredCode('');
      setKeypadError(false);
    }
  }, [keypadOpen]);

  const codeDisplay = Array.from({ length: 4 }, (_, idx) => {
    const found = discoveredClueIndices.includes(idx);
    const clue = clues.find((c) => c.index === idx);
    return found && clue ? clue.digit : '_';
  }).join(' ');

  const floorLabel = activeFloor === 2 ? '3F' : activeFloor === 1 ? '2F' : '1F';
  const isCampus = buildingMode === 'campus';
  const hasFlashlight = !isCampus || collectedBagItems.has('flashlight');
  const clearedBuildingsCount = CAMPUS_CAMPAIGN_STAGES.filter((s) =>
    s.challengeIds.every((id) => solvedChallengeIds.has(id))
  ).length;
  const objective = isCampus
    ? getActiveObjectiveHint({
        collectedBagItems,
        flippedBreakerIds,
        collectedKeyIds,
        unlockedDoorIds,
        solvedChallengeIds,
        gateUnlocked,
      })
    : null;

  const handleDigitPress = (d: string) => {
    setKeypadError(false);
    setEnteredCode((prev) => (prev.length < 4 ? prev + d : prev));
  };

  const handleUnlockAttempt = () => {
    const ok = onSubmitCode(enteredCode);
    if (!ok) {
      setKeypadError(true);
      setEnteredCode('');
    }
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const hideMainOverlay = keypadOpen || escaped || gameOver || modalOpen || pauseOpen;

  return (
    <div className="fixed inset-0 z-30 pointer-events-none select-none">
      {/* Live Course Server Team Leaderboard Drawer */}
      {isCampus && courseTeams.length > 0 && leaderboardOpen && !hideMainOverlay && (
        <div
          data-testid="course-leaderboard"
          className="pointer-events-auto fixed top-16 right-3 sm:right-4 z-40 w-64 sm:w-72 max-h-[55vh] flex flex-col bg-[#090d14]/95 border border-amber-400/40 rounded-lg shadow-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#14110b] border-b border-white/10">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200 truncate">
              <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {coopCourseLabel ?? 'Course'} Standings
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLeaderboardOpen(false)}
              aria-label="Close team leaderboard"
              className="p-1 text-[#9ca3af] hover:text-white rounded"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          {coopWinnerTeamName && (
            <div className="px-3 py-1.5 bg-amber-950/70 border-b border-amber-400/35 text-[11px] font-semibold text-amber-100">
              Winner: {coopWinnerTeamName} escaped first!
            </div>
          )}
          <div className="overflow-y-auto divide-y divide-white/8">
            {courseTeams.map((team, idx) => {
              const isMine = Boolean(coopTeamId && team.teamId === coopTeamId);
              return (
                <div
                  key={team.teamId}
                  className={`px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                    isMine ? 'bg-cyan-950/45 text-white' : 'text-[#d4d8e1]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-tabular text-[10px] text-[#8f98a8] w-4 shrink-0">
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
                        {team.memberCount}/{team.maxMembers} · {team.keyCount} keys · {team.solvedCount} solved
                        {(team.firstSolveCount ?? 0) > 0 ? ` · ${team.firstSolveCount} first` : ''}
                      </div>
                    </div>
                  </div>
                  {team.escaped ? (
                    <span className="text-[10px] font-mono-tabular font-bold text-emerald-300 shrink-0">
                      DONE
                    </span>
                  ) : team.gateUnlocked ? (
                    <span className="text-[10px] font-mono-tabular font-bold text-amber-300 shrink-0">
                      GATE
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Monster Proximity Crimson Vignette (pure CSS gradient, no blur) */}
      {isCampus && monsterThreat > 0.15 && !escaped && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-300"
          style={{
            opacity: Math.min(0.75, monsterThreat * (monsterChasing ? 0.85 : 0.48)),
            background:
              'radial-gradient(circle at center, transparent 42%, rgba(120, 8, 8, 0.72) 100%)',
          }}
          aria-hidden="true"
        />
      )}

      {/* Hiding POV Framing Overlay */}
      {activeHidingSpot && !escaped && (
        <div
          className="fixed inset-0 pointer-events-none"
          data-testid="hiding-overlay"
          aria-hidden="true"
        >
          {activeHidingSpot.hideMode === 'wardrobe' ? (
            <div className="w-full h-full flex justify-between">
              <div className="w-[24vw] h-full bg-gradient-to-r from-[#050403] via-[#0b0907]/95 to-transparent border-r border-black/80" />
              <div className="w-[24vw] h-full bg-gradient-to-l from-[#050403] via-[#0b0907]/95 to-transparent border-l border-black/80" />
            </div>
          ) : (
            <div className="w-full h-full flex flex-col justify-between">
              <div className="h-[26vh] w-full bg-gradient-to-b from-[#050404] via-[#0b0909]/95 to-transparent border-b border-black/80" />
              <div className="h-[14vh] w-full bg-gradient-to-t from-[#050404]/90 to-transparent" />
            </div>
          )}
        </div>
      )}

      {/* Top Bar (compact translucent strip so the road ahead stays wide open) */}
      {!hideMainOverlay && (
      <div
        className={`relative z-10 flex ${
          rotatedLandscape ? 'flex-nowrap px-2.5 py-1.5 gap-2' : 'flex-wrap sm:flex-nowrap px-2.5 sm:px-4 py-1.5 sm:py-2.5 gap-1.5 sm:gap-2.5'
        } items-start justify-between`}
      >
        <div
          className={`flex flex-col gap-1 min-w-0 flex-1 ${
            compactHud ? 'max-w-[60%]' : 'max-w-full sm:max-w-[54vw]'
          }`}
        >
          {isCampus ? (
            <div
              className="pointer-events-auto min-w-0 max-w-full bg-[#08090b]/68 border border-white/10 rounded-md px-2.5 py-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] sm:text-[11px] font-mono-tabular backdrop-blur-[2px]"
              data-testid="survival-meters"
            >
              <div className="flex items-center gap-0.5 shrink-0" aria-label={`Lives: ${livesRemaining} of ${maxLives}`}>
                {Array.from({ length: maxLives }, (_, idx) => {
                  const alive = idx < livesRemaining;
                  return (
                    <Heart
                      key={idx}
                      className={`w-3 h-3 ${
                        alive ? 'text-red-500 fill-red-500' : 'text-white/20'
                      }`}
                      aria-hidden="true"
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-1 shrink-0" aria-label={`Stamina ${Math.round(stamina)}%`}>
                <div className="w-12 sm:w-16 h-1.5 bg-white/15 rounded-sm overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      staminaExhausted
                        ? 'bg-amber-400'
                        : stamina < 30
                          ? 'bg-orange-400'
                          : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, Math.round(stamina)))}%` }}
                  />
                </div>
              </div>

              {hasFlashlight && (
                <>
                  <span aria-hidden="true" className="text-white/20">·</span>
                  <span className={`shrink-0 ${battery < 20 ? 'text-red-400 font-semibold' : 'text-cyan-200'}`}>
                    {Math.round(battery)}%
                  </span>
                </>
              )}

              <span aria-hidden="true" className="text-white/20">·</span>
              <span className="text-[#fca5a5] shrink-0">{floorLabel}</span>
              <span className="text-[#e6e4e0] truncate max-w-[110px] sm:max-w-[190px]">{currentRoom}</span>

              <span aria-hidden="true" className="text-white/20 hidden sm:inline">·</span>
              <span
                className="shrink-0 font-semibold"
                style={{ color: getCourseDefinition(selectedCourse).accentHex }}
              >
                {compactHud
                  ? getCourseDefinition(selectedCourse).shortLabel
                  : getCourseDefinition(selectedCourse).label}
              </span>

              <span aria-hidden="true" className="text-white/20">·</span>
              <span className="text-[#c8c4bc] shrink-0">
                {clearedBuildingsCount}/{CAMPUS_CAMPAIGN_STAGES.length}
              </span>
              <span className="text-[#a8a49c] shrink-0">{formatTime(elapsedSec)}</span>
              {gateUnlocked && (
                <span className="text-emerald-400 font-semibold shrink-0">GATE OPEN</span>
              )}
            </div>
          ) : (
            <div className="pointer-events-auto min-w-0 max-w-full bg-[#08090b]/72 border border-white/10 rounded-md px-2.5 sm:px-3 py-1 flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[#b5b1a8] min-w-0">
                <span className="font-display text-xs sm:text-sm font-semibold text-[#f2efe9] whitespace-nowrap shrink-0">
                  {buildingMode === 'plaza'
                    ? 'DEBESMSCAT 2F Plaza'
                    : buildingMode === 'coe'
                      ? 'DEBESMSCAT Educ'
                      : buildingMode === 'osas'
                        ? 'DEBESMSCAT OSAS'
                        : 'CampusEscape'}
                </span>
                <span aria-hidden="true" className="shrink-0">·</span>
                {(buildingMode === 'house' || buildingMode === 'plaza') && (
                  <>
                    <span className="font-mono-tabular text-[#fca5a5] shrink-0">{floorLabel}</span>
                    <span aria-hidden="true" className="shrink-0">·</span>
                  </>
                )}
                <span className="text-[#e6e4e0] truncate">{currentRoom}</span>
              </div>
              {buildingMode === 'house' && (
                <div className="flex items-center gap-3 text-[11px] font-mono-tabular text-[#a8a49c]">
                  <span>Clues {discoveredClueIndices.length}/4</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#fca5a5]">Code: {codeDisplay}</span>
                  {exitUnlocked && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-400">Exit Open</span>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Collapsible Compact Objective Chip (keeps road clear by default on mobile/touch) */}
          {isCampus && objective && !hideMainOverlay && (
            <div className="pointer-events-auto max-w-full" data-testid="objective-banner">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setObjectiveExpanded((prev) => !prev);
                }}
                aria-expanded={objectiveExpanded}
                className="inline-flex items-center gap-1.5 max-w-full bg-[#080d14]/62 hover:bg-[#0d1520]/82 border border-cyan-500/28 rounded-md px-2 py-0.5 text-[10px] sm:text-[11px] text-cyan-200 transition-colors"
              >
                <Target className="w-3 h-3 text-cyan-300 shrink-0" aria-hidden="true" />
                <span className="truncate font-medium">{objective.title}</span>
                {objectiveExpanded ? (
                  <ChevronUp className="w-3 h-3 text-cyan-300/80 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3 h-3 text-cyan-300/80 shrink-0" aria-hidden="true" />
                )}
              </button>
              {objectiveExpanded && (
                <div className="mt-1 bg-[#080d14]/84 border border-cyan-500/25 rounded-md px-2.5 py-1 text-[10px] sm:text-[11px] text-[#cfd5e0] leading-snug max-w-sm">
                  {objective.detail}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 shrink-0 ml-auto">
          {isCampus && coopRoomCode && onOpenCoopLobby && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCoopLobby();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-2 text-xs font-mono-tabular font-semibold text-cyan-200 bg-[#0d1a29]/95 hover:bg-[#14273e] border border-cyan-500/40 rounded-md whitespace-nowrap shrink-0 min-h-[34px] sm:min-h-[38px]"
            >
              {coopTeamColor ? (
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: coopTeamColor }}
                />
              ) : (
                <Users className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
              )}
              <span>
                {coopCourseLabel && coopTeamName
                  ? `${coopCourseLabel} · ${coopTeamName} (${coopPlayerCount}/4)`
                  : `${coopRoomCode} (${coopPlayerCount}/4)`}
              </span>
            </button>
          )}

          {isCampus && courseTeams.length > 0 && (
            <button
              type="button"
              data-testid="toggle-leaderboard-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                setLeaderboardOpen((prev) => !prev);
              }}
              aria-label="Toggle live team leaderboard"
              aria-expanded={leaderboardOpen}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-2 text-xs font-mono-tabular font-semibold text-amber-200 bg-[#1a160c]/95 hover:bg-[#2a2312] border border-amber-400/45 rounded-md whitespace-nowrap shrink-0 min-h-[34px] sm:min-h-[38px]"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              <span className="hidden sm:inline">Teams</span>
              <span>{courseTeams.length}</span>
            </button>
          )}

          {isCampus && monsterChasing && (
            <span className="hidden sm:inline-flex items-center px-2.5 py-1.5 text-[11px] font-mono-tabular font-bold tracking-wider uppercase text-red-200 bg-red-950/92 border border-red-500/60 rounded-md whitespace-nowrap shrink-0">
              RUN · [F] HIDE
            </span>
          )}

          {isCampus && onToggleMute && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={audioMuted ? 'Unmute horror audio' : 'Mute horror audio'}
              className="inline-flex items-center justify-center p-1.5 sm:p-2 text-[#d4d1ca] bg-[#111318]/68 hover:bg-[#1a1d24] border border-white/14 rounded-md min-h-[32px] sm:min-h-[36px] shrink-0"
            >
              {audioMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-[#9ca3af]" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
              )}
            </button>
          )}

          {onToggleLandscape && (isTouchEnv || isPortrait || rotatedLandscape) && (
            <button
              type="button"
              data-hud-landscape-btn="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleLandscape();
              }}
              aria-pressed={rotatedLandscape}
              aria-label={rotatedLandscape ? 'Return to portrait' : 'Rotate to landscape'}
              title={rotatedLandscape ? 'Portrait' : 'Landscape'}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] sm:text-[11px] font-medium rounded-md border min-h-[32px] sm:min-h-[36px] shrink-0 ${
                rotatedLandscape
                  ? 'bg-[#10202e]/78 text-cyan-200 border-cyan-400/50'
                  : 'text-[#d4d1ca] bg-[#111318]/68 hover:bg-[#1a1d24] border-white/14'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{rotatedLandscape ? 'Portrait' : 'Landscape'}</span>
            </button>
          )}

          {onToggleFullscreen && (
            <button
              type="button"
              data-hud-fullscreen-btn="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFullscreen();
              }}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              className="inline-flex items-center justify-center p-1.5 sm:p-2 text-[#d4d1ca] bg-[#111318]/68 hover:bg-[#1a1d24] border border-white/14 rounded-md min-h-[32px] sm:min-h-[36px] shrink-0"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
              )}
            </button>
          )}

          {isCampus && (
            <button
              type="button"
              data-bag-btn="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenBag();
              }}
              aria-label={`Open Survival Bag (${collectedKeyIds.size + (collectedClueIds?.size ?? 0)} items)`}
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium text-amber-100 bg-[#15130d]/72 hover:bg-[#1f1c12] border border-amber-500/40 rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[32px] sm:min-h-[36px]"
            >
              <Backpack className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              <span>
                {compactHud
                  ? `${collectedKeyIds.size + (collectedClueIds?.size ?? 0)}`
                  : `Bag (${collectedKeyIds.size + (collectedClueIds?.size ?? 0)}) [B]`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFlashlight();
            }}
            aria-pressed={hasFlashlight && flashlightOn}
            className={`${isCampus && isTouchEnv ? 'hidden' : 'inline-flex'} items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 min-h-[32px] sm:min-h-[36px] ${
              !hasFlashlight
                ? 'bg-[#0e1015]/65 text-[#6e7480] border-white/10'
                : flashlightOn
                  ? 'bg-[#e6e4e0] text-[#08090b] border-[#e6e4e0]'
                  : 'bg-[#111318]/72 text-[#d4d1ca] border-white/14 hover:text-white'
            }`}
          >
            <Flashlight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{hasFlashlight ? 'Flashlight [F]' : 'No Light'}</span>
          </button>

          {isCampus ? (
            <button
              type="button"
              data-pause-btn="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              aria-label="Open Pause Menu"
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium text-[#e6e4e0] bg-[#111318]/72 hover:bg-[#1a1d24] border border-white/14 rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[32px] sm:min-h-[36px]"
            >
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              <span className={compactHud ? 'hidden' : 'inline'}>Menu [Esc]</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onExitWalkMode();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-medium text-[#e6e4e0] bg-[#111318]/95 hover:bg-[#1a1d24] border border-white/14 rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[34px] sm:min-h-[38px]"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Exit Walk</span>
            </button>
          )}
        </div>
      </div>
      )}

      {/* Center Reticle */}
      {!hideMainOverlay && !activeHidingSpot && (
        <div
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 border border-white/80 bg-white/30"
          aria-hidden="true"
        />
      )}

      {/* Bottom Prompt & Clue Banner */}
      {!hideMainOverlay && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 z-10 ${
            rotatedLandscape
              ? 'bottom-3 max-w-[calc(100%-250px)] w-auto'
              : isTouchEnv
                ? 'bottom-28 [@media(max-height:500px)]:bottom-3 w-[min(700px,94vw)] [@media(max-height:500px)]:max-w-[calc(100vw-250px)]'
                : 'bottom-4 w-[min(700px,94vw)]'
          }`}
        >
          {activeNote && (
            <div className="pointer-events-auto w-full bg-[#12100d]/95 border border-amber-500/45 rounded-md px-4 py-2.5 flex items-center justify-between gap-3 shadow-xl">
              <p className="text-xs sm:text-sm text-amber-100">{activeNote}</p>
              <button
                type="button"
                onClick={onDismissNote}
                aria-label="Dismiss clue note"
                className="text-amber-300/80 hover:text-white p-1 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {isCampus && localDowned && (
            <div className="pointer-events-auto w-full bg-red-950/95 border border-red-500/70 rounded-md px-4 py-2.5 text-center text-xs sm:text-sm font-semibold text-red-100 shadow-xl">
              DOWNED! You can only crawl slowly — wait for a squadmate to reach you and press [E] to revive!
            </div>
          )}

          {activeHidingSpot ? (
            <div className="pointer-events-auto flex flex-col items-center gap-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs text-[#e6e4e0] bg-[#0b0d12]/95 border border-white/15 rounded-md">
                <Eye className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>Hiding: {activeHidingSpot.label}</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleHide(null);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#991b1b] hover:bg-[#b91c1c] border border-[#dc2626] rounded-md shadow-lg whitespace-nowrap"
              >
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>[C / E] Step Out</span>
              </button>
            </div>
          ) : walkedInSpot ? (
            <div className="pointer-events-auto flex flex-col items-center gap-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs text-emerald-200 bg-[#0b120e]/95 border border-emerald-500/40 rounded-md">
                <Eye className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>Inside {walkedInSpot.label} · Hidden</span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleHide(walkedInSpot);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#f2efe9] bg-[#141821] hover:bg-[#1e2430] border border-white/25 rounded-md shadow-lg whitespace-nowrap"
                >
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>[C] Close Doors &amp; Peek</span>
                </button>
                {!isCampus && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onInteract(walkedInSpot);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#991b1b] hover:bg-[#b91c1c] border border-[#dc2626] rounded-md shadow-lg whitespace-nowrap"
                  >
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>[E] Search Inside</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
              {isCampus && reviveTeammatePrompt && !localDowned && onReviveTeammate && (
                <button
                  type="button"
                  data-revive-btn="true"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onReviveTeammate(reviveTeammatePrompt.id, reviveTeammatePrompt.name);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 border border-emerald-400 rounded-md shadow-lg whitespace-nowrap"
                >
                  <HeartPulse className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>[E] Revive {reviveTeammatePrompt.name}</span>
                </button>
              )}

              {/* Campus Interactive Prompt */}
              {isCampus && nearbyCampusPrompt && !localDowned && (
                <CampusPromptButton
                  prompt={nearbyCampusPrompt}
                  firstSolver={
                    nearbyCampusPrompt.kind === 'terminal'
                      ? firstSolvers[nearbyCampusPrompt.challenge.id] ?? null
                      : null
                  }
                  onInteract={onCampusInteract}
                />
              )}

              {/* Legacy 3F House Inspector Walk Interactable */}
              {!isCampus &&
                nearbyInteractable &&
                nearbyInteractable.kind !== 'bed-hide' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onInteract(nearbyInteractable);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#991b1b] hover:bg-[#b91c1c] border border-[#dc2626] rounded-md shadow-lg whitespace-nowrap"
                  >
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>[E] Inspect {nearbyInteractable.label}</span>
                  </button>
                )}

              {nearbyInteractable?.canHide && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleHide(nearbyInteractable);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#f2efe9] bg-[#141821] hover:bg-[#1e2430] border border-white/25 rounded-md shadow-lg whitespace-nowrap"
                >
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    [{nearbyInteractable.kind === 'bed-hide' ? 'C / E' : 'C'}]{' '}
                    {nearbyInteractable.hideMode === 'underbed'
                      ? 'Hide Under Bed'
                      : 'Close Doors & Hide'}
                  </span>
                </button>
              )}
            </div>
          )}

          {!isTouchEnv && (
            <p className="hidden md:block text-[11px] sm:text-xs text-[#b5b1a8] bg-[#08090b]/88 px-3 py-1 rounded text-center">
              {activeHidingSpot
                ? 'Arrows / Drag Peek · C or E Step Out · F Flashlight'
                : isCampus
                  ? 'WASD Move · Shift Sprint · Drag Look · E Interact · B Bag · F Light · C Hide'
                  : 'WASD Walk & Stairs · Arrows / Drag Look · E Inspect · C Hide · F Flashlight'}
            </p>
          )}
        </div>
      )}

      {/* Campus Pause Modal */}
      {isCampus && pauseOpen && !escaped && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-4 pointer-events-auto"
          data-testid="pause-modal"
        >
          <div
            role="dialog"
            aria-label="Game Paused"
            className="w-full max-w-sm bg-[#0b0e14] border border-white/15 rounded-lg p-5 sm:p-6 shadow-2xl space-y-4 text-center"
          >
            <h2 className="font-display text-xl font-semibold text-[#f2efe9] tracking-wide">
              Night Paused
            </h2>
            <p className="text-xs text-[#9ca3af] font-mono-tabular">
              {getCourseDefinition(selectedCourse).label} · {clearedBuildingsCount}/22 Buildings ·{' '}
              {formatTime(elapsedSec)}
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onTogglePause}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#991b1b] hover:bg-[#b91c1c] rounded-md"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Resume Game</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onTogglePause();
                  onOpenBag();
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-amber-100 bg-[#17150f] hover:bg-[#221e14] border border-amber-500/35 rounded-md"
              >
                <Backpack className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>Open Survival Bag</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onTogglePause();
                  onResetRun();
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-[#e6e4e0] bg-[#151923] hover:bg-[#1e2433] border border-white/12 rounded-md"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restart Run</span>
              </button>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={onOpenMainMenu}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#d4d1ca] bg-[#11141c] hover:bg-[#1a1f2b] border border-white/12 rounded-md"
                >
                  <Home className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Main Menu</span>
                </button>
                <button
                  type="button"
                  onClick={onExitWalkMode}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#d4d1ca] bg-[#11141c] hover:bg-[#1a1f2b] border border-white/12 rounded-md"
                >
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Inspector</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Electronic Exit Keypad Modal (Standalone 3F House Inspector Walk) */}
      {!isCampus && keypadOpen && !escaped && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 pointer-events-auto">
          <div
            role="dialog"
            aria-label="Exit Door Keypad"
            className="w-full max-w-xs bg-[#0f1217] border border-white/15 rounded-lg p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#f2efe9]">
                Exit Door Keypad
              </h2>
              <button
                type="button"
                onClick={onCloseKeypad}
                aria-label="Close keypad"
                className="text-[#a8a49c] hover:text-white p-1"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="bg-[#05080a] border border-white/12 rounded-md py-3 px-4 text-center">
              <div className="font-mono-tabular text-2xl tracking-[0.45em] text-[#2dd4bf]">
                {enteredCode.padEnd(4, '_')}
              </div>
              <p className="mt-1 text-xs text-[#9c9993] font-mono-tabular">
                {keypadError ? (
                  <span className="text-red-400">ACCESS DENIED</span>
                ) : (
                  `Clues Found: ${codeDisplay}`
                )}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigitPress(digit)}
                  className="py-2.5 text-sm font-mono-tabular font-medium text-[#f2efe9] bg-[#181c24] hover:bg-[#232936] border border-white/10 rounded-md"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setEnteredCode('');
                  setKeypadError(false);
                }}
                className="py-2.5 text-xs font-medium text-[#d4d1ca] bg-[#181c24] hover:bg-[#232936] border border-white/10 rounded-md"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handleDigitPress('0')}
                className="py-2.5 text-sm font-mono-tabular font-medium text-[#f2efe9] bg-[#181c24] hover:bg-[#232936] border border-white/10 rounded-md"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleUnlockAttempt}
                disabled={enteredCode.length !== 4}
                className="py-2.5 text-xs font-medium text-white bg-[#991b1b] hover:bg-[#b91c1c] disabled:opacity-45 rounded-md"
              >
                Unlock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Defeat / Game Over Modal */}
      {isCampus && gameOver && !escaped && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-4 pointer-events-auto"
          data-testid="gameover-modal"
        >
          <div
            role="dialog"
            aria-label="Claimed by the Hollow Keeper"
            className="w-full max-w-md bg-[#110a0d] border border-red-500/45 rounded-lg p-6 shadow-2xl space-y-4 text-center"
          >
            <div className="mx-auto w-11 h-11 rounded-md bg-red-950 border border-red-500/50 flex items-center justify-center text-red-400">
              <Skull className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-2xl font-semibold text-red-100">
              Claimed in the Dark
            </h2>
            <p className="text-xs sm:text-sm text-[#c7b7ba]">
              You ran out of survival lives on {DIFFICULTY_PRESETS[difficulty].label} difficulty. The DEBESMSCAT Main Gate remains locked.
            </p>
            <div className="grid grid-cols-3 gap-2 py-3 border-y border-white/10 text-xs">
              <div>
                <div className="text-[#9e8a8e]">Survived</div>
                <div className="font-mono-tabular text-sm sm:text-base text-[#f2efe9]">
                  {formatTime(elapsedSec)}
                </div>
              </div>
              <div>
                <div className="text-[#9e8a8e]">Buildings</div>
                <div className="font-mono-tabular text-sm sm:text-base text-amber-300">
                  {clearedBuildingsCount}/{CAMPUS_CAMPAIGN_STAGES.length}
                </div>
              </div>
              <div>
                <div className="text-[#9e8a8e]">Difficulty</div>
                <div className="font-mono-tabular text-sm sm:text-base text-red-300">
                  {DIFFICULTY_PRESETS[difficulty].label}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                data-try-again="true"
                onClick={onResetRun}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#991b1b] hover:bg-[#b91c1c] border border-red-500 rounded-md"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Try Again</span>
              </button>
              <button
                type="button"
                onClick={onOpenMainMenu}
                className="px-4 py-2.5 text-xs font-medium text-[#e6e4e0] bg-[#181c24] hover:bg-[#232936] border border-white/12 rounded-md"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Escaped Victory Report Card Modal */}
      {escaped && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-4 pointer-events-auto"
          data-testid="escaped-modal"
        >
          <div
            role="dialog"
            aria-label="Escaped the Campus"
            className="w-full max-w-lg bg-[#0c1016] border border-emerald-500/40 rounded-lg p-6 shadow-2xl space-y-4 text-center"
          >
            <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3 text-left">
              <div>
                <div className="text-[11px] font-mono-tabular uppercase tracking-[0.18em] text-emerald-400">
                  {isCampus ? 'Survival & Coding Report Card' : 'Escape Complete'}
                </div>
                <h2 className="font-display text-2xl font-semibold text-[#f2efe9]">
                  {isCampus ? 'Peter Escaped DEBESMSCAT' : 'You Escaped'}
                </h2>
              </div>
              {isCampus && reportCard && (
                <div
                  className={`w-14 h-14 rounded-md border flex flex-col items-center justify-center shrink-0 ${
                    reportCard.rank === 'S'
                      ? 'bg-amber-400/15 border-amber-400 text-amber-300'
                      : reportCard.rank === 'A'
                        ? 'bg-emerald-500/15 border-emerald-400 text-emerald-300'
                        : 'bg-cyan-500/15 border-cyan-400 text-cyan-300'
                  }`}
                >
                  <span className="text-[9px] font-mono-tabular uppercase tracking-widest">Rank</span>
                  <span className="font-display text-2xl font-bold leading-none">
                    {reportCard.rank}
                  </span>
                </div>
              )}
            </div>

            <p className="text-xs sm:text-sm text-[#b5b1a8]">
              {isCampus
                ? 'You coded your way through all 22 locked campus halls, survived the 3F Haunted House Boss lock, and opened the DEBESMSCAT Main Gate.'
                : 'You descended from the 3rd floor, solved the CodeEscape keypad, and stepped out into the night.'}
            </p>

            {isCampus && reportCard ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 py-3 border-y border-white/10 text-xs">
                <div className="bg-[#080b10] border border-white/8 rounded p-2">
                  <div className="text-[#8e8b82]">Score</div>
                  <div className="font-mono-tabular text-base font-semibold text-amber-300">
                    {reportCard.score.toLocaleString()}
                  </div>
                </div>
                <div className="bg-[#080b10] border border-white/8 rounded p-2">
                  <div className="text-[#8e8b82]">Code Accuracy</div>
                  <div className="font-mono-tabular text-base font-semibold text-emerald-400">
                    {reportCard.accuracyPct}%
                  </div>
                </div>
                <div className="bg-[#080b10] border border-white/8 rounded p-2">
                  <div className="text-[#8e8b82]">Clear Time</div>
                  <div className="font-mono-tabular text-base font-semibold text-[#f2efe9]">
                    {formatTime(reportCard.elapsedSec)}
                  </div>
                </div>
                <div className="bg-[#080b10] border border-white/8 rounded p-2">
                  <div className="text-[#8e8b82]">Buildings</div>
                  <div className="font-mono-tabular text-sm text-cyan-300">
                    {reportCard.clearedBuildings}/{CAMPUS_CAMPAIGN_STAGES.length}
                  </div>
                </div>
                <div className="bg-[#080b10] border border-white/8 rounded p-2">
                  <div className="text-[#8e8b82]">Hints / Caught</div>
                  <div className="font-mono-tabular text-sm text-[#e6e4e0]">
                    {reportCard.hintsUsed} · {reportCard.timesCaught}
                  </div>
                </div>
                <div className="bg-[#080b10] border border-white/8 rounded p-2">
                  <div className="text-[#8e8b82]">Mode</div>
                  <div className="font-mono-tabular text-sm text-[#e6e4e0]">
                    {DIFFICULTY_PRESETS[reportCard.difficulty].label} ·{' '}
                    {getCourseDefinition(reportCard.course ?? selectedCourse).shortLabel}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 py-3 border-y border-white/10 text-xs">
                <div>
                  <div className="text-[#8e8b82]">Clear Time</div>
                  <div className="font-mono-tabular text-sm sm:text-base text-[#f2efe9]">
                    {formatTime(elapsedSec)}
                  </div>
                </div>
                <div>
                  <div className="text-[#8e8b82]">Clues Found</div>
                  <div className="font-mono-tabular text-sm sm:text-base text-emerald-400">
                    {discoveredClueIndices.length}/4
                  </div>
                </div>
                <div>
                  <div className="text-[#8e8b82]">Language</div>
                  <div className="font-mono-tabular text-sm sm:text-base text-cyan-300">
                    {LANGUAGE_DISPLAY_NAMES[selectedLanguage].split(' ')[0]}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={onResetRun}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#991b1b] hover:bg-[#b91c1c] rounded-md"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Play Again</span>
              </button>
              {isCampus && (
                <button
                  type="button"
                  onClick={onOpenMainMenu}
                  className="px-4 py-2 text-xs font-medium text-[#e6e4e0] bg-[#181c24] hover:bg-[#232936] border border-white/12 rounded-md"
                >
                  Main Menu
                </button>
              )}
              <button
                type="button"
                onClick={onExitWalkMode}
                className="px-4 py-2 text-xs font-medium text-[#e6e4e0] bg-[#181c24] hover:bg-[#232936] border border-white/12 rounded-md"
              >
                {isCampus ? 'Campus Inspector' : 'House Inspector'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CampusPromptButton({
  prompt,
  firstSolver = null,
  onInteract,
}: {
  prompt: CampusInteractPrompt;
  firstSolver?: FirstSolverRecord | null;
  onInteract: (prompt: CampusInteractPrompt) => void;
}) {
  if (prompt.kind === 'bag-item') {
    return (
      <button
        type="button"
        data-interact-btn="true"
        onClick={(e) => {
          e.currentTarget.blur();
          onInteract(prompt);
        }}
        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#08090b] bg-cyan-300 hover:bg-cyan-200 border border-cyan-400 rounded-md shadow-lg whitespace-nowrap"
      >
        <Backpack className="w-3.5 h-3.5" aria-hidden="true" />
        <span>[E] Collect {prompt.item.name}</span>
      </button>
    );
  }

  if (prompt.kind === 'paper-clue') {
    return (
      <button
        type="button"
        data-interact-btn="true"
        onClick={(e) => {
          e.currentTarget.blur();
          onInteract(prompt);
        }}
        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#08090b] bg-yellow-200 hover:bg-yellow-100 border border-yellow-400 rounded-md shadow-lg whitespace-nowrap"
      >
        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
        <span>[E] Read Note · {prompt.clue.title}</span>
      </button>
    );
  }

  if (prompt.kind === 'key') {
    return (
      <button
        type="button"
        data-interact-btn="true"
        onClick={(e) => {
          e.currentTarget.blur();
          onInteract(prompt);
        }}
        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#08090b] bg-amber-300 hover:bg-amber-200 border border-amber-400 rounded-md shadow-lg whitespace-nowrap"
      >
        <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
        <span>[E] Collect {prompt.keyPickup.name}</span>
      </button>
    );
  }

  if (prompt.kind === 'locked-door') {
    return (
      <button
        type="button"
        data-interact-btn="true"
        onClick={(e) => {
          e.currentTarget.blur();
          onInteract(prompt);
        }}
        className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md shadow-lg border whitespace-nowrap ${
          prompt.hasKey
            ? 'text-white bg-emerald-700 hover:bg-emerald-600 border-emerald-500'
            : 'text-red-100 bg-[#1a0d10]/95 border-red-500/50'
        }`}
      >
        {prompt.hasKey ? (
          <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
        ) : (
          <Lock className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
        )}
        <span>
          {prompt.hasKey
            ? `[E] Unlock ${prompt.door.buildingLabel}`
            : `Locked · Requires ${prompt.door.keyName}`}
        </span>
      </button>
    );
  }

  if (prompt.kind === 'main-gate') {
    return (
      <button
        type="button"
        data-interact-btn="true"
        onClick={(e) => {
          e.currentTarget.blur();
          onInteract(prompt);
        }}
        className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md shadow-lg border whitespace-nowrap ${
          prompt.hasMasterKey
            ? 'text-white bg-emerald-700 hover:bg-emerald-600 border-emerald-400'
            : 'text-red-100 bg-[#1a0b0d]/95 border-red-500/50'
        }`}
      >
        {prompt.hasMasterKey ? (
          <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
        ) : (
          <Lock className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
        )}
        <span>
          {prompt.hasMasterKey
            ? '[E] Open Gate Security Override System'
            : '[E] Inspect Gate Override Console (Needs 3F Key)'}
        </span>
      </button>
    );
  }

  if (prompt.kind === 'battery-pack') {
    return (
      <button
        type="button"
        data-interact-btn="true"
        onClick={(e) => {
          e.currentTarget.blur();
          onInteract(prompt);
        }}
        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#08090b] bg-sky-300 hover:bg-sky-200 border border-sky-400 rounded-md shadow-lg whitespace-nowrap"
      >
        <BatteryCharging className="w-3.5 h-3.5" aria-hidden="true" />
        <span>[E] Recharge {prompt.batteryPack.label}</span>
      </button>
    );
  }

  if (prompt.kind === 'breaker-box') {
    return (
      <button
        type="button"
        data-interact-btn="true"
        onClick={(e) => {
          e.currentTarget.blur();
          onInteract(prompt);
        }}
        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-amber-950 bg-amber-300 hover:bg-amber-200 border border-amber-400 rounded-md shadow-lg whitespace-nowrap"
      >
        <Zap className="w-3.5 h-3.5" aria-hidden="true" />
        <span>[E] Flip {prompt.breaker.label}</span>
      </button>
    );
  }

  const ch: CampusChallengeSpec = prompt.challenge;
  return (
    <div className="flex flex-col items-center gap-1.5">
      {firstSolver && (
        <span
          data-testid="prompt-first-solver-badge"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono-tabular font-bold rounded-md bg-[#091512]/95 border border-emerald-400/60 text-emerald-200 shadow"
        >
          <span
            className="w-2 h-2 rounded-sm shrink-0"
            style={{ backgroundColor: firstSolver.teamColor }}
          />
          <span>FIRST: {firstSolver.teamName} ✅</span>
        </span>
      )}
      <button
        type="button"
        data-interact-btn="true"
        onClick={(e) => {
          e.currentTarget.blur();
          onInteract(prompt);
        }}
        className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-semibold rounded-md shadow-lg border max-w-[90vw] text-center sm:whitespace-nowrap ${
          !prompt.unlocked || prompt.breakerTripped
            ? 'text-[#aeb5c2] bg-[#10131c]/95 border-amber-500/35'
            : prompt.solved
              ? 'text-emerald-100 bg-emerald-900/90 hover:bg-emerald-800 border-emerald-500'
              : ch.isBoss
                ? 'text-white bg-[#991b1b] hover:bg-[#b91c1c] border-[#ef4444]'
                : 'text-[#08090b] bg-cyan-400 hover:bg-cyan-300 border-cyan-300'
        }`}
      >
        <Terminal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          {!prompt.unlocked
            ? 'Terminal Locked · Clear Previous Floor First'
            : prompt.breakerTripped
              ? `Unpowered · Flip ${prompt.requiredBreakerLabel ?? 'Building Breaker'} First`
              : prompt.solved
                ? `[E] Review Solved Quiz · ${ch.buildingLabel}`
                : `[E] Open Quiz Terminal · ${ch.buildingLabel}`}
        </span>
      </button>
    </div>
  );
}
