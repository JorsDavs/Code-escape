import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Code2,
  FileText,
  Lightbulb,
  ListChecks,
  Play,
  RotateCcw,
  Send,
  Terminal,
  X,
} from 'lucide-react';
import type { CampusChallengeSpec } from '../game/codeEscapeEngine';
import { getFragmentForChallenge } from '../game/paperClues';
import {
  CodeEvaluationResult,
  evaluateUserCode,
  LANGUAGE_DISPLAY_NAMES,
  ProgrammingLanguage,
} from '../game/codeEvaluator';
import {
  evaluateQuizAnswer,
  QUIZ_KIND_LABELS,
  QuizEvalResult,
  resolveCourseQuizForStage,
} from '../game/courseQuizzes';
import type { CourseId, FirstSolverRecord } from '../network/coopProtocol';
import { getCourseDefinition } from '../network/courseServerRules';

interface QuizTerminalModalProps {
  challenge: CampusChallengeSpec;
  course: CourseId;
  language: ProgrammingLanguage;
  initialCode: string;
  alreadySolved: boolean;
  firstSolver?: FirstSolverRecord | null;
  onSelectLanguage?: (lang: ProgrammingLanguage) => void;
  onCodeChange: (code: string) => void;
  onChallengeSolved: (challenge: CampusChallengeSpec) => void;
  onWrongSubmit?: () => void;
  onHintUsed?: (challengeId: string) => void;
  onClose: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const CODING_LANGUAGES: readonly ProgrammingLanguage[] = ['python', 'cpp', 'php', 'c'];

export function QuizTerminalModal({
  challenge,
  course,
  language,
  initialCode,
  alreadySolved,
  firstSolver = null,
  onSelectLanguage,
  onCodeChange,
  onChallengeSolved,
  onWrongSubmit,
  onHintUsed,
  onClose,
}: QuizTerminalModalProps) {
  const courseDef = useMemo(() => getCourseDefinition(course), [course]);
  const quizItem = useMemo(
    () => resolveCourseQuizForStage(course, challenge),
    [course, challenge]
  );
  const fragment = useMemo(() => getFragmentForChallenge(challenge.id), [challenge.id]);

  // Shared UI state
  const [showHint, setShowHint] = useState(false);
  const [hintReported, setHintReported] = useState(false);

  // MCQ / Solving state
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [solvingInput, setSolvingInput] = useState('');
  const [quizResult, setQuizResult] = useState<QuizEvalResult | null>(null);

  // Coding state (ComSci coding stages only)
  const [code, setCode] = useState(initialCode);
  const [evalResult, setEvalResult] = useState<CodeEvaluationResult | null>(null);
  const [mobileTab, setMobileTab] = useState<'problem' | 'editor' | 'output'>('editor');
  const gutterRef = useRef<HTMLPreElement | null>(null);

  useEffect(() => {
    setCode(initialCode);
    setEvalResult(null);
    setShowHint(false);
    setHintReported(false);
    setSelectedOption(null);
    setSolvingInput('');
    setQuizResult(null);
    setMobileTab('editor');
  }, [challenge.id, course, language, initialCode]);

  const lineNumbers = useMemo(() => {
    const count = Math.max(12, code.split('\n').length);
    return Array.from({ length: count }, (_, i) => i + 1).join('\n');
  }, [code]);

  const isCodingMode = quizItem.kind === 'coding';
  const passedNow = isCodingMode
    ? Boolean(evalResult?.allPassed)
    : Boolean(quizResult?.passed);
  const isSolvedState = alreadySolved || passedNow;

  const displayTitle = isCodingMode ? challenge.title : quizItem.title;
  const displayHint = isCodingMode ? challenge.hint : quizItem.hint;

  const toggleHint = () => {
    setShowHint((h) => {
      const next = !h;
      if (next && !hintReported) {
        setHintReported(true);
        onHintUsed?.(challenge.id);
      }
      return next;
    });
  };

  const handleEditCode = (next: string) => {
    setCode(next);
    onCodeChange(next);
  };

  const handleResetCode = () => {
    const starter = challenge.starterCode[language];
    handleEditCode(starter);
    setEvalResult(null);
  };

  const handleRunCode = () => {
    const result = evaluateUserCode(language, code, challenge.tests);
    setEvalResult(result);
    if (result.allPassed) {
      onChallengeSolved(challenge);
    } else {
      onWrongSubmit?.();
    }
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileTab('output');
    }
  };

  const handleSubmitQuiz = () => {
    if (quizItem.kind === 'multiple-choice') {
      if (selectedOption === null) return;
      const res = evaluateQuizAnswer(quizItem, selectedOption);
      setQuizResult(res);
      if (res.passed) {
        onChallengeSolved(challenge);
      } else {
        onWrongSubmit?.();
      }
      return;
    }

    if (quizItem.kind === 'solving') {
      const res = evaluateQuizAnswer(quizItem, solvingInput);
      setQuizResult(res);
      if (res.passed) {
        onChallengeSolved(challenge);
      } else {
        onWrongSubmit?.();
      }
    }
  };

  const renderSolvedBanner = () => {
    if (!isSolvedState) return null;
    return (
      <div
        className="bg-emerald-950/55 border border-emerald-500/45 rounded-md p-3.5 space-y-2"
        data-testid="terminal-solved-banner"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-emerald-300">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Stage Cleared · Next Building Clue</span>
          </span>
          {fragment && (
            <span className="text-[10px] font-mono-tabular px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-400/40">
              Blueprint {fragment.codeLabel} Earned
            </span>
          )}
        </div>
        <p className="text-xs text-emerald-100 leading-relaxed">
          {challenge.nextHintOnClear}
        </p>
      </div>
    );
  };

  const renderHeaderIcon = () => {
    if (quizItem.kind === 'multiple-choice') {
      return <ListChecks className="w-4 h-4" aria-hidden="true" />;
    }
    if (quizItem.kind === 'solving') {
      return <Calculator className="w-4 h-4" aria-hidden="true" />;
    }
    return <Terminal className="w-4 h-4" aria-hidden="true" />;
  };

  const renderProblemContent = () => (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#8e97a8]">
          Problem Specification
        </h3>
        <p className="text-xs sm:text-sm text-[#e8ecf3] leading-relaxed">
          {challenge.prompt}
        </p>
      </div>

      <div className="space-y-2">
        <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#8e97a8]">
          Examples
        </h3>
        <div className="space-y-1.5">
          {challenge.examples.map((ex, idx) => (
            <div
              key={idx}
              className="bg-[#06080d] border border-white/10 rounded-md px-3 py-2 text-xs font-mono-tabular space-y-1"
            >
              <div className="text-[#c5cbd6]">
                <span className="text-[#6b7280]">Input:  </span>
                <span>{ex.input}</span>
              </div>
              <div className="text-emerald-300">
                <span className="text-[#6b7280]">Output: </span>
                <span>{ex.output}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2 pt-1">
        <button
          type="button"
          onClick={toggleHint}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-200 bg-[#18140c] hover:bg-[#241e12] border border-amber-500/40 rounded-md transition-colors whitespace-nowrap"
        >
          <Lightbulb className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
          <span>{showHint ? 'Hide Hint' : 'Show Hint'}</span>
        </button>
        {showHint && (
          <div className="bg-[#141008] border border-amber-500/35 rounded-md px-3.5 py-2.5 text-xs text-amber-100 leading-relaxed">
            {displayHint}
          </div>
        )}
      </div>

      {renderSolvedBanner()}
    </div>
  );

  const renderTestOutput = () => {
    if (!evalResult) {
      return (
        <div className="text-xs font-mono-tabular text-[#6e7788] py-3">
          Press &ldquo;Run &amp; Submit Code&rdquo; (or Ctrl+Enter) to execute your solution against{' '}
          {challenge.tests.length} automated test cases.
        </div>
      );
    }

    return (
      <div className="space-y-2" data-testid="test-results">
        <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular">
          <span
            className={
              evalResult.allPassed
                ? 'text-emerald-400 font-semibold'
                : 'text-red-400 font-semibold'
            }
          >
            {evalResult.compiled
              ? `Tests Passed: ${evalResult.passedCount} / ${evalResult.totalCount}`
              : 'Compilation / Syntax Error'}
          </span>
          {evalResult.allPassed && (
            <span className="text-[11px] text-emerald-300 font-semibold">ACCEPTED</span>
          )}
        </div>

        {evalResult.compileError && (
          <div className="bg-red-950/55 border border-red-500/45 rounded-md px-3 py-2 text-xs font-mono-tabular text-red-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="break-words">{evalResult.compileError}</span>
          </div>
        )}

        <div className="space-y-1.5">
          {evalResult.results.map((r) => (
            <div
              key={r.index}
              className={`rounded-md border px-3 py-2 text-xs font-mono-tabular space-y-1 ${
                r.passed
                  ? 'bg-emerald-950/30 border-emerald-500/35 text-emerald-100'
                  : 'bg-red-950/35 border-red-500/40 text-red-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">
                  #{r.index} {r.description}
                </span>
                <span
                  className={
                    r.passed ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'
                  }
                >
                  {r.passed ? 'PASS' : 'FAIL'}
                </span>
              </div>
              <div className="text-[11px] text-[#c4cad5] break-words">
                Args: ({r.argsDisplay}) · Expected: {r.expectedDisplay} · Got:{' '}
                <span className={r.passed ? 'text-emerald-300' : 'text-red-300'}>
                  {r.actualDisplay}
                </span>
              </div>
              {r.error && <div className="text-[11px] text-red-300">Error: {r.error}</div>}
              {r.stdout && <div className="text-[11px] text-cyan-300">stdout: {r.stdout}</div>}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderQuizBody = () => {
    if (quizItem.kind === 'coding') return null;

    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 bg-[#080b12]">
        <div className="max-w-3xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular text-[#8e97a8]">
            <span>{challenge.roomLabel}</span>
            <span
              className="px-2 py-0.5 rounded border"
              style={{
                color: courseDef.accentHex,
                borderColor: `${courseDef.accentHex}55`,
                backgroundColor: `${courseDef.accentHex}14`,
              }}
            >
              {courseDef.shortLabel} · {quizItem.topic}
            </span>
          </div>

          <div className="bg-[#0d121d] border border-white/12 rounded-lg p-4 sm:p-5 space-y-3">
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-[#9ca3af]">
              {QUIZ_KIND_LABELS[quizItem.kind]}
            </div>
            <p className="text-sm sm:text-base text-[#f4f1ea] leading-relaxed font-medium">
              {quizItem.prompt}
            </p>

            {quizItem.kind === 'solving' && quizItem.examples && quizItem.examples.length > 0 && (
              <div className="pt-2 space-y-1.5">
                {quizItem.examples.map((ex, i) => (
                  <div
                    key={i}
                    className="bg-[#06090f] border border-white/10 rounded-md px-3 py-2 text-xs font-mono-tabular flex flex-wrap items-center gap-x-4 gap-y-1"
                  >
                    <span className="text-[#9ca3af]">
                      Example: <span className="text-[#e5e7eb]">{ex.input}</span>
                    </span>
                    <span className="text-emerald-300">
                      Result: {ex.output}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Multiple Choice Options */}
          {quizItem.kind === 'multiple-choice' && (
            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              role="radiogroup"
              aria-label="Multiple choice answers"
            >
              {quizItem.options.map((opt, idx) => {
                const chosen = selectedOption === idx;
                const showCorrect = Boolean(quizResult && quizResult.passed && idx === quizItem.correctIndex);
                const showWrong = Boolean(quizResult && !quizResult.passed && chosen);
                return (
                  <button
                    key={idx}
                    type="button"
                    role="radio"
                    aria-checked={chosen}
                    data-quiz-option={idx}
                    onClick={() => {
                      setSelectedOption(idx);
                      if (quizResult && !quizResult.passed) {
                        setQuizResult(null);
                      }
                    }}
                    className={`text-left rounded-lg border px-4 py-3.5 transition-colors flex items-start gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                      showCorrect
                        ? 'bg-emerald-950/55 border-emerald-400 text-emerald-100'
                        : showWrong
                          ? 'bg-red-950/55 border-red-400 text-red-100'
                          : chosen
                            ? 'bg-[#142235] border-cyan-400 text-white'
                            : 'bg-[#0c1018] border-white/12 text-[#d1d5db] hover:border-white/30 hover:bg-[#121826]'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded shrink-0 flex items-center justify-center text-xs font-mono-tabular font-bold border ${
                        showCorrect
                          ? 'bg-emerald-500 text-[#04110b] border-emerald-300'
                          : showWrong
                            ? 'bg-red-500 text-white border-red-300'
                            : chosen
                              ? 'bg-cyan-400 text-[#07111c] border-cyan-200'
                              : 'bg-[#161c29] text-[#9ca3af] border-white/15'
                      }`}
                    >
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span className="text-xs sm:text-sm leading-snug pt-0.5">{opt}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Solving Answer Input */}
          {quizItem.kind === 'solving' && (
            <div className="bg-[#0c1018] border border-white/12 rounded-lg p-4 space-y-2.5">
              <label
                htmlFor="quiz-solving-input"
                className="block text-xs font-mono-tabular uppercase tracking-[0.14em] text-[#9ca3af]"
              >
                Your Answer{quizItem.unit ? ` (${quizItem.unit})` : ''}
              </label>
              <div className="flex items-stretch gap-2">
                <input
                  id="quiz-solving-input"
                  data-solving-input="true"
                  type="text"
                  autoComplete="off"
                  value={solvingInput}
                  onChange={(e) => {
                    setSolvingInput(e.target.value);
                    if (quizResult && !quizResult.passed) {
                      setQuizResult(null);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSubmitQuiz();
                    }
                  }}
                  placeholder={quizItem.placeholder ?? 'Type your answer...'}
                  className="flex-1 min-w-0 px-3.5 py-2.5 bg-[#05080f] border border-white/18 focus:border-cyan-400 rounded-md text-sm font-mono-tabular text-white placeholder-[#5f6878] focus:outline-none"
                />
                {quizItem.unit && (
                  <div className="px-3.5 py-2.5 rounded-md bg-[#121826] border border-white/12 text-xs font-mono-tabular text-cyan-200 flex items-center whitespace-nowrap">
                    {quizItem.unit}
                  </div>
                )}
              </div>
              <p className="text-[11px] text-[#7c8596] font-mono-tabular">
                Press Enter or click &ldquo;Submit Answer&rdquo; to check your solution.
              </p>
            </div>
          )}

          {/* Feedback Banner */}
          {quizResult && (
            <div
              data-testid="quiz-feedback"
              className={`rounded-md border px-4 py-3 text-xs sm:text-sm leading-relaxed flex items-start gap-2.5 ${
                quizResult.passed
                  ? 'bg-emerald-950/55 border-emerald-500/45 text-emerald-100'
                  : 'bg-red-950/55 border-red-500/45 text-red-100'
              }`}
            >
              {quizResult.passed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{quizResult.feedback}</span>
            </div>
          )}

          {/* Hint */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={toggleHint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-200 bg-[#18140c] hover:bg-[#241e12] border border-amber-500/40 rounded-md transition-colors whitespace-nowrap"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              <span>{showHint ? 'Hide Hint' : 'Show Hint'}</span>
            </button>
            {showHint && (
              <div className="bg-[#141008] border border-amber-500/35 rounded-md px-3.5 py-2.5 text-xs text-amber-100 leading-relaxed">
                {displayHint}
              </div>
            )}
          </div>

          {renderSolvedBanner()}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#04060a]/96 pointer-events-auto"
      role="dialog"
      aria-label={`${courseDef.shortLabel} Terminal: ${displayTitle}`}
      data-testid="code-terminal-modal"
      data-quiz-kind={quizItem.kind}
      data-quiz-course={course}
    >
      <div
        className={`w-full ${
          isCodingMode ? 'max-w-6xl h-[min(94vh,840px)]' : 'max-w-3xl max-h-[min(92vh,760px)]'
        } bg-[#090c12] border border-white/15 rounded-lg shadow-2xl flex flex-col overflow-hidden`}
      >
        {/* Header Bar */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-[#0f131d] border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div
              className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 border ${
                challenge.isBoss
                  ? 'bg-red-500/15 border-red-500/45 text-red-400'
                  : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
              }`}
              style={
                !challenge.isBoss
                  ? {
                      borderColor: `${courseDef.accentHex}70`,
                      color: courseDef.accentHex,
                      backgroundColor: `${courseDef.accentHex}18`,
                    }
                  : undefined
              }
            >
              {renderHeaderIcon()}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono-tabular">
                <span className="whitespace-nowrap" style={{ color: courseDef.accentHex }}>
                  {courseDef.shortLabel} · Stage {challenge.stageIndex}/22 · {challenge.buildingLabel}
                </span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span
                  className={
                    challenge.difficulty === 'Final Boss'
                      ? 'text-red-400 font-semibold'
                      : 'text-amber-300'
                  }
                >
                  {QUIZ_KIND_LABELS[quizItem.kind]}
                </span>
                {firstSolver && (
                  <>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span
                      data-testid="terminal-first-solver-badge"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/75 border border-emerald-400/50 text-emerald-200 font-semibold"
                    >
                      <span
                        className="w-2 h-2 rounded-sm shrink-0"
                        style={{ backgroundColor: firstSolver.teamColor }}
                      />
                      <span>{firstSolver.teamName} ✅</span>
                    </span>
                  </>
                )}
              </div>
              <h2 className="font-display text-sm sm:text-base font-semibold text-[#f3efe6] truncate">
                {displayTitle}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isCodingMode && onSelectLanguage ? (
              <label className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular text-cyan-200">
                <span className="sr-only">Coding Language</span>
                <select
                  value={language}
                  data-terminal-lang-select="true"
                  onChange={(e) => onSelectLanguage(e.target.value as ProgrammingLanguage)}
                  className="px-2 py-1 text-[11px] font-mono-tabular text-cyan-100 bg-[#132030] border border-cyan-500/40 rounded focus:outline-none focus:ring-1 focus:ring-cyan-400"
                >
                  {CODING_LANGUAGES.map((langId) => (
                    <option key={langId} value={langId} className="bg-[#0b1019] text-white">
                      {LANGUAGE_DISPLAY_NAMES[langId]}
                    </option>
                  ))}
                </select>
              </label>
            ) : isCodingMode ? (
              <span className="px-2.5 py-1 text-[11px] font-mono-tabular text-cyan-200 bg-[#132030] border border-cyan-500/35 rounded whitespace-nowrap">
                {LANGUAGE_DISPLAY_NAMES[language]}
              </span>
            ) : (
              <span
                className="hidden sm:inline-block px-2.5 py-1 text-[11px] font-mono-tabular rounded border whitespace-nowrap"
                style={{
                  color: courseDef.accentHex,
                  borderColor: `${courseDef.accentHex}55`,
                  backgroundColor: `${courseDef.accentHex}14`,
                }}
              >
                {QUIZ_KIND_LABELS[quizItem.kind]}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quiz terminal"
              className="p-1.5 text-[#a8b0bf] hover:text-white bg-[#171c28] hover:bg-[#22293a] border border-white/14 rounded transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body: Coding Split Pane OR Course Quiz (MCQ / Solving) */}
        {isCodingMode ? (
          <>
            {/* Mobile / Tablet Tab Switcher */}
            <div className="lg:hidden shrink-0 grid grid-cols-3 border-b border-white/10 bg-[#0d111a]">
              <button
                type="button"
                onClick={() => setMobileTab('problem')}
                className={`py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                  mobileTab === 'problem'
                    ? 'border-cyan-400 text-cyan-200 bg-[#141925]'
                    : 'border-transparent text-[#8c95a6]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Problem</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('editor')}
                className={`py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                  mobileTab === 'editor'
                    ? 'border-cyan-400 text-cyan-200 bg-[#141925]'
                    : 'border-transparent text-[#8c95a6]'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Code</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('output')}
                className={`py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                  mobileTab === 'output'
                    ? evalResult?.allPassed
                      ? 'border-emerald-400 text-emerald-300 bg-[#141925]'
                      : 'border-amber-400 text-amber-200 bg-[#141925]'
                    : 'border-transparent text-[#8c95a6]'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Output{evalResult ? ` (${evalResult.passedCount}/${evalResult.totalCount})` : ''}
                </span>
              </button>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(300px,0.88fr)_1.25fr] overflow-hidden">
              <div
                className={`${
                  mobileTab === 'problem' ? 'block' : 'hidden'
                } lg:block min-h-0 overflow-y-auto p-4 sm:p-5 bg-[#0b0f17] lg:border-r border-white/10`}
              >
                <div className="mb-3 text-[11px] font-mono-tabular text-[#7c8596]">
                  {challenge.roomLabel}
                </div>
                {renderProblemContent()}
              </div>

              <div
                className={`${
                  mobileTab === 'problem' ? 'hidden' : 'flex'
                } lg:flex flex-col min-h-0 overflow-hidden bg-[#06080d]`}
              >
                <div
                  className={`${
                    mobileTab === 'output' ? 'hidden' : 'flex'
                  } lg:flex shrink-0 items-center justify-between gap-2 px-4 py-2 bg-[#0d111a] border-b border-white/10 text-[11px] font-mono-tabular text-[#8e97a8]`}
                >
                  <span className="truncate">
                    ComSci Coding Stage · Tab to indent · Ctrl+Enter to run
                  </span>
                  <button
                    type="button"
                    onClick={handleResetCode}
                    className="inline-flex items-center gap-1 text-[#b8c0cf] hover:text-white px-2 py-1 rounded hover:bg-white/5 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                </div>

                <div
                  className={`${
                    mobileTab === 'output' ? 'hidden' : 'flex'
                  } lg:flex flex-1 min-h-0 overflow-hidden relative bg-[#05070c]`}
                >
                  <pre
                    ref={gutterRef}
                    aria-hidden="true"
                    className="shrink-0 w-10 sm:w-11 py-4 pr-2.5 text-right select-none overflow-hidden font-mono-tabular text-xs sm:text-sm leading-6 text-[#4b5563] bg-[#080b12] border-r border-white/10"
                  >
                    {lineNumbers}
                  </pre>
                  <textarea
                    value={code}
                    onChange={(e) => handleEditCode(e.target.value)}
                    onScroll={(e) => {
                      if (gutterRef.current) {
                        gutterRef.current.scrollTop = e.currentTarget.scrollTop;
                      }
                    }}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        e.preventDefault();
                        handleRunCode();
                        return;
                      }
                      if (e.key === 'Tab') {
                        e.preventDefault();
                        const el = e.currentTarget;
                        const start = el.selectionStart;
                        const end = el.selectionEnd;
                        const next = `${code.slice(0, start)}    ${code.slice(end)}`;
                        handleEditCode(next);
                        window.requestAnimationFrame(() => {
                          el.selectionStart = el.selectionEnd = start + 4;
                        });
                      }
                    }}
                    spellCheck={false}
                    autoCapitalize="off"
                    autoCorrect="off"
                    aria-label="Code editor"
                    className="flex-1 min-w-0 h-full p-4 bg-[#05070c] text-[#f1f5f9] font-mono-tabular text-xs sm:text-sm leading-6 resize-none focus:outline-none overflow-auto"
                  />
                </div>

                <div
                  className={`${
                    mobileTab === 'output' ? 'flex-1' : 'hidden'
                  } lg:flex lg:flex-none lg:max-h-[38%] flex-col border-t border-white/12 bg-[#090d16] min-h-0 overflow-hidden`}
                >
                  <div className="shrink-0 flex items-center justify-between px-4 py-1.5 bg-[#0e131e] border-b border-white/10 text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-[#8e97a8]">
                    <span>Test Console</span>
                    <span>
                      {evalResult
                        ? `${evalResult.passedCount}/${evalResult.totalCount} Passed`
                        : `${challenge.tests.length} Tests Ready`}
                    </span>
                  </div>
                  <div className="flex-1 min-h-0 overflow-y-auto px-4 py-2.5">
                    {renderTestOutput()}
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          renderQuizBody()
        )}

        {/* Pinned Bottom Action Bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-[#0f131d] border-t border-white/12">
          <span className="text-[11px] font-mono-tabular text-[#8e97a8]">
            {isSolvedState
              ? 'Terminal cleared — grab the next key inside this building!'
              : isCodingMode
                ? `Pass all ${challenge.tests.length} automated tests to clear this stage`
                : `Answer this ${courseDef.shortLabel} ${QUIZ_KIND_LABELS[quizItem.kind].toLowerCase()} question to clear`}
          </span>

          <div className="flex items-center gap-2 ml-auto">
            {isSolvedState && (
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-[#e6e4e0] bg-[#182030] hover:bg-[#222c40] border border-white/15 rounded-md whitespace-nowrap"
              >
                Return to Hall
              </button>
            )}
            {isCodingMode ? (
              <button
                type="button"
                data-submit-code="true"
                onClick={handleRunCode}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 border border-emerald-500 rounded-md transition-colors whitespace-nowrap shadow"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Run &amp; Submit Code</span>
              </button>
            ) : (
              <button
                type="button"
                data-submit-quiz="true"
                disabled={
                  quizItem.kind === 'multiple-choice'
                    ? selectedOption === null
                    : solvingInput.trim().length === 0
                }
                onClick={handleSubmitQuiz}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 disabled:opacity-45 disabled:cursor-not-allowed border border-emerald-500 rounded-md transition-colors whitespace-nowrap shadow"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Submit Answer</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
