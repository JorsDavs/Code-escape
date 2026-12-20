import { useState } from 'react';
import {
  Compass,
  Film,
  Footprints,
  GraduationCap,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  RotateCw,
  ShieldAlert,
  Skull,
  Trophy,
  Users,
} from 'lucide-react';
import type { CourseId } from '../network/coopProtocol';
import { COURSE_DEFINITIONS, getCourseDefinition } from '../network/courseServerRules';
import { getCourseQuizMix } from '../game/courseQuizzes';
import {
  BestRecordsByDifficulty,
  CampusCheckpointSave,
  DIFFICULTY_PRESETS,
  DifficultyId,
} from '../game/survivalRules';
import { HollowKeeperPreviewModal } from './HollowKeeperPreviewModal';

interface MainMenuOverlayProps {
  selectedCourse: CourseId;
  selectedDifficulty: DifficultyId;
  savedCheckpoint: CampusCheckpointSave | null;
  bestRecords: BestRecordsByDifficulty;
  isFullscreen?: boolean;
  isTouchEnv?: boolean;
  rotatedLandscape?: boolean;
  isPortrait?: boolean;
  onToggleFullscreen?: () => void;
  onToggleLandscape?: () => void;
  onSelectCourse: (course: CourseId) => void;
  onSelectDifficulty: (diff: DifficultyId) => void;
  onResumeCheckpoint: () => void;
  onStartGame: () => void;
  onOpenCoopLobby: () => void;
  onOpenStoryIntro: () => void;
  onOpenInspector: () => void;
}

const DIFFICULTY_ORDER: DifficultyId[] = ['practice', 'normal', 'nightmare'];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function MainMenuOverlay({
  selectedCourse,
  selectedDifficulty,
  savedCheckpoint,
  bestRecords,
  isFullscreen = false,
  isTouchEnv = false,
  rotatedLandscape = false,
  isPortrait = false,
  onToggleFullscreen,
  onToggleLandscape,
  onSelectCourse,
  onSelectDifficulty,
  onResumeCheckpoint,
  onStartGame,
  onOpenCoopLobby,
  onOpenStoryIntro,
  onOpenInspector,
}: MainMenuOverlayProps) {
  const [showMonsterPreview, setShowMonsterPreview] = useState(false);
  const activeBest = bestRecords[selectedDifficulty];
  const activeCourseDef = getCourseDefinition(selectedCourse);
  const activeCourseMix = getCourseQuizMix(selectedCourse);
  const showLandscapeToggle = Boolean(onToggleLandscape && (isTouchEnv || isPortrait || rotatedLandscape));

  return (
    <div
      className={`fixed inset-0 z-40 flex items-start sm:items-center justify-center p-3 sm:p-6 [@media(max-height:500px)]:items-start [@media(max-height:500px)]:py-2 ${
        rotatedLandscape ? 'items-start py-2' : ''
      } bg-gradient-to-b from-[#06070a]/88 via-[#07090e]/74 to-[#050608]/94 overflow-y-auto`}
      data-testid="main-menu"
    >
      <div
        className={`relative w-full max-w-4xl bg-[#090b10]/95 border border-white/14 rounded-lg shadow-2xl p-4 sm:p-7 [@media(max-height:500px)]:p-4 space-y-4 sm:space-y-5 [@media(max-height:500px)]:space-y-3 my-auto ${
          rotatedLandscape ? 'p-4 space-y-3' : ''
        }`}
      >
        {(showLandscapeToggle || onToggleFullscreen) && (
          <div className="relative z-10 flex items-center justify-end gap-2">
            {showLandscapeToggle && (
              <button
                type="button"
                data-landscape-btn="true"
                onClick={onToggleLandscape}
                aria-pressed={rotatedLandscape}
                aria-label={rotatedLandscape ? 'Return to portrait layout' : 'Rotate to landscape view'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md border min-h-[34px] transition-colors ${
                  rotatedLandscape
                    ? 'bg-cyan-400 text-[#08090b] border-cyan-300 font-semibold'
                    : 'bg-[#11141c] hover:bg-[#1a1f2b] text-[#e6e4e0] border-white/16'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{rotatedLandscape ? 'Portrait' : 'Landscape'}</span>
              </button>
            )}
            {onToggleFullscreen && (
              <button
                type="button"
                data-fullscreen-btn="true"
                onClick={onToggleFullscreen}
                aria-pressed={isFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[#d4d1ca] hover:text-white bg-[#11141c] hover:bg-[#1a1f2b] border border-white/16 rounded-md min-h-[34px]"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                )}
                <span>{isFullscreen ? 'Exit FS' : 'Fullscreen'}</span>
              </button>
            )}
          </div>
        )}

        {/* Title Lockup */}
        <div
          className={`text-center space-y-1.5 sm:space-y-2 border-b border-white/10 pb-3 sm:pb-4 [@media(max-height:500px)]:pb-2.5 ${
            rotatedLandscape ? 'pb-2.5' : ''
          }`}
        >
          <div className="inline-flex items-center gap-2 text-[10px] sm:text-xs font-mono-tabular tracking-[0.24em] uppercase text-[#fca5a5]">
            <Lock className="w-3.5 h-3.5 text-[#ef4444]" aria-hidden="true" />
            <span>DEBESMSCAT Campus Survival Quiz</span>
          </div>
          <h1
            className={`font-display text-3xl sm:text-5xl [@media(max-height:500px)]:text-2xl font-bold tracking-[0.14em] text-[#f4f1ea] ${
              rotatedLandscape ? 'text-2xl' : ''
            }`}
          >
            CAMPUS ESCAPE
          </h1>
          <p
            className={`text-xs sm:text-sm [@media(max-height:500px)]:text-[11px] text-[#b5b1a8] max-w-xl mx-auto leading-relaxed ${
              rotatedLandscape ? 'text-[11px]' : ''
            }`}
          >
            Choose your course to unlock quizzes made strictly for your program—multiple choice, problem solving, and coding for ComSci. Find the flashlight, flip breakers, clear every hall, and escape the Main Gate.
          </p>
        </div>

        {/* Course / Program Selection */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#e6e4e0]">
              <GraduationCap className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              <span>Choose Your Course</span>
            </div>
            <span
              className="text-[11px] font-mono-tabular text-[#b5b8c2]"
              data-testid="active-course-summary"
            >
              Active:{' '}
              <span style={{ color: activeCourseDef.accentHex }} className="font-semibold">
                {activeCourseDef.shortLabel}
              </span>{' '}
              · {activeCourseMix.label}
            </span>
          </div>

          <div
            className={`grid ${
              rotatedLandscape
                ? 'grid-cols-5'
                : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
            } gap-2`}
            role="radiogroup"
            aria-label="Course or Program"
          >
            {COURSE_DEFINITIONS.map((courseDef) => {
              const active = selectedCourse === courseDef.id;
              const mix = getCourseQuizMix(courseDef.id);
              return (
                <button
                  key={courseDef.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-course={courseDef.id}
                  onClick={() => onSelectCourse(courseDef.id)}
                  className={`relative text-left rounded-md border px-3 py-2.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    active
                      ? 'bg-[#121926] text-white shadow-lg'
                      : 'bg-[#0d1017] border-white/12 text-[#b8b4ac] hover:border-white/30 hover:text-white'
                  }`}
                  style={
                    active
                      ? { borderColor: courseDef.accentHex }
                      : undefined
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0">
                      {courseDef.shortLabel}
                    </span>
                    <span
                      className="w-2 h-2 rounded-sm shrink-0"
                      style={{
                        backgroundColor: active
                          ? courseDef.accentHex
                          : 'rgba(255,255,255,0.2)',
                      }}
                    />
                  </div>
                  <div className="mt-1 text-[10px] font-mono-tabular text-[#9ca3af] whitespace-nowrap">
                    {mix.includesCoding ? 'Halo-halo + Code' : 'Halo-halo Quiz'}
                  </div>
                  <div
                    className="mt-0.5 text-[10px] font-mono-tabular whitespace-nowrap"
                    style={{
                      color: active ? courseDef.accentHex : 'rgba(156,163,175,0.8)',
                    }}
                  >
                    {mix.includesCoding
                      ? `${mix.multipleChoiceCount} MCQ · ${mix.solvingCount} Sol · ${mix.codingCount} Code`
                      : `${mix.multipleChoiceCount} MCQ · ${mix.solvingCount} Solving`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Difficulty Preset Selection */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#e6e4e0]">
              <ShieldAlert className="w-4 h-4 text-red-400" aria-hidden="true" />
              <span>Survival Difficulty</span>
            </div>
            {activeBest && (
              <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular text-amber-200/90">
                <Trophy className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span>
                  Best {DIFFICULTY_PRESETS[selectedDifficulty].label} · Rank {activeBest.bestRank} ·{' '}
                  {formatDuration(activeBest.bestTimeSec)} · {activeBest.bestScore.toLocaleString()} pts
                </span>
              </div>
            )}
          </div>

          <div
            className={`grid ${rotatedLandscape ? 'grid-cols-3' : 'grid-cols-1 sm:grid-cols-3'} gap-2`}
            role="radiogroup"
            aria-label="Survival Difficulty"
          >
            {DIFFICULTY_ORDER.map((diffId) => {
              const preset = DIFFICULTY_PRESETS[diffId];
              const active = selectedDifficulty === diffId;
              return (
                <button
                  key={diffId}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-difficulty={diffId}
                  onClick={() => onSelectDifficulty(diffId)}
                  className={`text-left rounded-md border px-3 py-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400 ${
                    active
                      ? diffId === 'nightmare'
                        ? 'bg-[#211014] border-red-400 text-white'
                        : 'bg-[#131924] border-amber-400 text-white'
                      : 'bg-[#0e1118] border-white/12 text-[#b8b4ac] hover:border-white/30 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs sm:text-sm font-semibold">
                      {preset.label}
                    </span>
                    <span
                      className={`w-2 h-2 rounded-sm shrink-0 ${
                        active
                          ? diffId === 'nightmare'
                            ? 'bg-red-400'
                            : 'bg-amber-400'
                          : 'bg-white/20'
                      }`}
                    />
                  </div>
                  <div className="mt-0.5 text-[10px] sm:text-[11px] text-[#8e95a3] font-mono-tabular">
                    {preset.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div
          className={`flex ${
            rotatedLandscape
              ? 'flex-row items-center'
              : 'flex-col sm:flex-row items-stretch sm:items-center'
          } justify-between gap-2.5 pt-3 border-t border-white/10`}
        >
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            {savedCheckpoint && (
              <button
                type="button"
                data-resume-checkpoint="true"
                onClick={onResumeCheckpoint}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold text-amber-950 bg-amber-300 hover:bg-amber-200 border border-amber-400 rounded-md transition-colors whitespace-nowrap shrink-0 shadow-lg"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>
                  Resume ({savedCheckpoint.solvedChallengeIds.length}/24 ·{' '}
                  {DIFFICULTY_PRESETS[savedCheckpoint.difficulty].label})
                </span>
              </button>
            )}
            <button
              type="button"
              data-start-game="true"
              onClick={onStartGame}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#991b1b] hover:bg-[#b91c1c] border border-[#dc2626] rounded-md transition-colors whitespace-nowrap shrink-0 shadow-lg"
            >
              <Footprints className="w-4 h-4" aria-hidden="true" />
              <span>{savedCheckpoint ? 'New Night' : 'Begin Night · Enter Campus'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-open-coop="true"
              onClick={onOpenCoopLobby}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-cyan-100 bg-[#0f1d2e] hover:bg-[#172b45] border border-cyan-500/45 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Users className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
              <span>Servers &amp; Teams</span>
            </button>
            <button
              type="button"
              onClick={onOpenStoryIntro}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium text-[#e6e4e0] bg-[#131720] hover:bg-[#1c2230] border border-white/14 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Film className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Story Intro</span>
            </button>
            <button
              type="button"
              onClick={onOpenInspector}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium text-[#e6e4e0] bg-[#131720] hover:bg-[#1c2230] border border-white/14 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Campus Inspector</span>
            </button>
            <button
              type="button"
              data-open-monster-preview="true"
              onClick={() => setShowMonsterPreview(true)}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-red-200 bg-[#1f1215] hover:bg-[#31191d] border border-red-500/40 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Skull className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
              <span>Monster 3D</span>
            </button>
          </div>
        </div>
      </div>
      {showMonsterPreview && (
        <HollowKeeperPreviewModal onClose={() => setShowMonsterPreview(false)} />
      )}
    </div>
  );
}
