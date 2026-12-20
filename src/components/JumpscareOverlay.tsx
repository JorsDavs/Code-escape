interface JumpscareOverlayProps {
  active: boolean;
  onDismiss?: () => void;
}

const MONSTER_JUMPSCARE_IMG = '/assets/aistudio/file_00000000db9882118178052d615f8bb3_14c2dd67.png';

export function JumpscareOverlay({ active }: JumpscareOverlayProps) {
  if (!active) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#060202] overflow-hidden pointer-events-none"
      data-testid="jumpscare-overlay"
      role="alert"
      aria-live="assertive"
    >
      <img
        src={MONSTER_JUMPSCARE_IMG}
        alt="The Hollow Keeper caught you"
        className="w-full h-full object-cover scale-110 opacity-95 brightness-110 contrast-125"
      />
      <div className="fixed inset-0 bg-gradient-to-t from-[#3b0404]/90 via-red-900/20 to-[#140202]/85" />
      <div className="fixed bottom-10 left-1/2 -translate-x-1/2 text-center px-6 py-3 bg-[#100404]/92 border border-red-500/60 rounded-md shadow-2xl">
        <div className="font-display text-xl sm:text-3xl font-bold tracking-[0.22em] text-red-400">
          CAUGHT BY 3F KEEPER
        </div>
        <div className="text-xs font-mono-tabular text-red-100 mt-1">
          Respawning at Main Gate safe checkpoint — all keys, clues &amp; solved code kept!
        </div>
      </div>
    </div>
  );
}
