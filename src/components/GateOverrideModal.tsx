import { useState } from 'react';
import { CheckCircle2, Cpu, KeyRound, Lock, Power, ShieldAlert, Unlock, X } from 'lucide-react';
import {
  getSectorStatuses,
  validateGateOverride,
} from '../game/paperClues';

interface GateOverrideModalProps {
  hasMasterKey: boolean;
  solvedChallengeIds: ReadonlySet<string>;
  onOverrideSuccess: () => void;
  onOverrideFail: () => void;
  onClose: () => void;
}

export function GateOverrideModal({
  hasMasterKey,
  solvedChallengeIds,
  onOverrideSuccess,
  onOverrideFail,
  onClose,
}: GateOverrideModalProps) {
  const sectors = getSectorStatuses(solvedChallengeIds);
  const [armedSectors, setArmedSectors] = useState<Record<'A' | 'B' | 'C' | 'D', boolean>>({
    A: false,
    B: false,
    C: false,
    D: false,
  });
  const [enteredCode, setEnteredCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const toggleSector = (id: 'A' | 'B' | 'C' | 'D', complete: boolean) => {
    if (!complete) return;
    setErrorMsg(null);
    setArmedSectors((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleDigit = (d: string) => {
    setErrorMsg(null);
    setEnteredCode((prev) => (prev.length < 4 ? prev + d : prev));
  };

  const handleAttemptOverride = () => {
    const check = validateGateOverride({
      hasMasterKey,
      solvedChallengeIds,
      armedSectors,
      enteredCode,
    });
    if (!check.ok) {
      setErrorMsg(check.reason ?? 'Override sequence rejected.');
      onOverrideFail();
      return;
    }
    onOverrideSuccess();
  };

  const totalCollected = sectors.reduce((acc, s) => acc + s.collectedCount, 0);
  const totalRequired = sectors.reduce((acc, s) => acc + s.requiredCount, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#04060a]/96 pointer-events-auto"
      role="dialog"
      aria-label="Main Gate Security Override System"
      data-testid="gate-override-modal"
    >
      <div className="w-full max-w-4xl max-h-[92vh] bg-[#0a0e15] border border-red-500/40 rounded-lg shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-5 py-3.5 bg-[#121018] border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded bg-red-500/15 border border-red-500/45 flex items-center justify-center shrink-0">
              <Cpu className="w-4 h-4 text-red-400" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-semibold text-[#f8f4ec] truncate">
                Main Gate Security Override Console
              </h2>
              <p className="text-[11px] font-mono-tabular text-[#9ca3af]">
                Blueprint Fragments: {totalCollected}/{totalRequired} · Master Key:{' '}
                <span className={hasMasterKey ? 'text-emerald-300' : 'text-red-300'}>
                  {hasMasterKey ? 'INSERTED' : 'MISSING (3F HOUSE)'}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close gate override console"
            className="p-1.5 text-[#a8b0bf] hover:text-white bg-[#171c28] hover:bg-[#232b3d] border border-white/12 rounded"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-[1.25fr_0.9fr] gap-5">
          {/* Left: 4 Sector Relay Breakers */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-cyan-300">
                1. Assemble Fragments &amp; Arm 4 Relay Breakers
              </h3>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-mono-tabular px-2 py-0.5 rounded ${
                  hasMasterKey
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'bg-red-500/20 text-red-200'
                }`}
              >
                <KeyRound className="w-3 h-3" aria-hidden="true" />
                {hasMasterKey ? 'Key Ready' : 'Need 3F Key'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {sectors.map((st) => {
                const armed = armedSectors[st.sector.id];
                return (
                  <div
                    key={st.sector.id}
                    className={`rounded-md border p-3.5 flex items-center justify-between gap-3 ${
                      st.complete
                        ? armed
                          ? 'bg-emerald-950/35 border-emerald-500/50'
                          : 'bg-[#0e1522] border-cyan-500/40'
                        : 'bg-[#080b11] border-white/10'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#f1f5f9]">
                        <span>{st.sector.label}</span>
                        <span className="text-[10px] font-mono-tabular px-1.5 py-0.5 rounded bg-white/8 text-[#cbd5e1]">
                          {st.collectedCount}/{st.requiredCount}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#8f98a8]">{st.sector.subtitle}</p>
                      <div className="text-[11px] font-mono-tabular">
                        {st.complete ? (
                          <span className="text-amber-300">
                            Unlocked Relay Digit: <strong>{st.sector.digit}</strong>
                          </span>
                        ) : (
                          <span className="text-[#64748b]">
                            Clear remaining sector terminals to reveal relay digit.
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!st.complete}
                      onClick={() => toggleSector(st.sector.id, st.complete)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono-tabular font-semibold rounded border shrink-0 transition-colors ${
                        !st.complete
                          ? 'bg-[#0d1018] text-[#4b5563] border-white/10 cursor-not-allowed'
                          : armed
                            ? 'bg-emerald-600 text-white border-emerald-400'
                            : 'bg-[#1a2438] text-cyan-200 hover:bg-[#23324f] border-cyan-400/50'
                      }`}
                    >
                      {st.complete ? (
                        armed ? (
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Power className="w-3.5 h-3.5" aria-hidden="true" />
                        )
                      ) : (
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{armed ? 'ON' : st.complete ? 'ARM' : 'LOCKED'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: 4-Digit Override Keypad */}
          <div className="flex flex-col gap-3">
            <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-amber-300">
              2. Enter A → B → C → D Override Code
            </h3>

            <div className="rounded-md bg-[#05080f] border border-white/14 p-4 text-center space-y-1.5">
              <div
                data-testid="override-code-display"
                className="font-mono-tabular text-3xl tracking-[0.42em] text-cyan-300"
              >
                {enteredCode.padEnd(4, '_')}
              </div>
              <p className="text-[11px] text-[#8f98a8]">
                Matches the 4 relay digits from Sectors A, B, C, and D (or Sheet D).
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-md bg-red-950/60 border border-red-500/45 px-3 py-2 text-xs text-red-200 flex items-start gap-2"
              >
                <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleDigit(d)}
                  className="py-2.5 text-sm font-mono-tabular font-semibold text-white bg-[#151c29] hover:bg-[#222d42] border border-white/12 rounded-md"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setEnteredCode('');
                  setErrorMsg(null);
                }}
                className="py-2.5 text-xs font-medium text-[#cbd5e1] bg-[#151c29] hover:bg-[#222d42] border border-white/12 rounded-md"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="py-2.5 text-sm font-mono-tabular font-semibold text-white bg-[#151c29] hover:bg-[#222d42] border border-white/12 rounded-md"
              >
                0
              </button>
              <button
                type="button"
                data-override-submit="true"
                onClick={handleAttemptOverride}
                className="py-2.5 text-xs font-semibold text-white bg-[#991b1b] hover:bg-[#b91c1c] border border-[#dc2626] rounded-md inline-flex items-center justify-center gap-1"
              >
                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
