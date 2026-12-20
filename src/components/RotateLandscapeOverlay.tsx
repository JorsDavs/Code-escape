import { Maximize2, RotateCw, Smartphone } from 'lucide-react';

interface RotateLandscapeOverlayProps {
  onRequestFullscreenLandscape: () => void;
  onContinuePortrait: () => void;
}

export function RotateLandscapeOverlay({
  onRequestFullscreenLandscape,
  onContinuePortrait,
}: RotateLandscapeOverlayProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-5 pointer-events-auto"
      data-testid="rotate-landscape-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Rotate phone to landscape"
    >
      <div className="w-full max-w-sm bg-[#0b0e14] border border-cyan-500/35 rounded-lg p-6 text-center space-y-4 shadow-2xl">
        <div className="mx-auto w-14 h-14 rounded-lg bg-[#101826] border border-cyan-400/30 flex items-center justify-center text-cyan-300 relative">
          <Smartphone className="w-7 h-7 -rotate-90" aria-hidden="true" />
          <RotateCw
            className="w-4 h-4 text-amber-300 absolute -bottom-1 -right-1 bg-[#0b0e14] rounded-full p-0.5"
            aria-hidden="true"
          />
        </div>

        <div className="space-y-1.5">
          <h2 className="font-display text-lg font-semibold text-[#f2efe9] tracking-wide">
            Switch to Landscape
          </h2>
          <p className="text-xs text-[#aeb5c2] leading-relaxed">
            Play in widescreen landscape view for wider campus visibility and comfortable dual-thumb controls.
          </p>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            data-fullscreen-landscape-btn="true"
            onClick={onRequestFullscreenLandscape}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold text-[#08090b] bg-cyan-400 hover:bg-cyan-300 border border-cyan-300 rounded-md transition-colors cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" aria-hidden="true" />
            <span>Switch to Landscape &amp; Fullscreen</span>
          </button>

          <button
            type="button"
            data-continue-portrait-btn="true"
            onClick={onContinuePortrait}
            className="inline-flex items-center justify-center px-4 py-2.5 text-xs font-medium text-[#d4d1ca] bg-[#141821] hover:bg-[#1e2430] border border-white/14 rounded-md transition-colors cursor-pointer"
          >
            Continue in Portrait
          </button>
        </div>
      </div>
    </div>
  );
}
