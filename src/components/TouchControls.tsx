import { useEffect, useRef, useState } from 'react';
import { EyeOff, Flashlight, Footprints, Hand } from 'lucide-react';
import { isTouchDeviceViewport, mapScreenDeltaToLocal } from '../game/mobileViewport';
import type { TouchWalkInput } from './HorrorViewport';

interface TouchControlsProps {
  touchInputRef: React.MutableRefObject<TouchWalkInput>;
  flashlightOn: boolean;
  hasFlashlight: boolean;
  canHide: boolean;
  isHiding: boolean;
  hasInteractPrompt: boolean;
  interactLabel?: string;
  rotatedLandscape?: boolean;
  onToggleFlashlight: () => void;
  onToggleHide: () => void;
  onInteract: () => void;
}

export function TouchControls({
  touchInputRef,
  flashlightOn,
  hasFlashlight,
  canHide,
  isHiding,
  hasInteractPrompt,
  interactLabel,
  rotatedLandscape = false,
  onToggleFlashlight,
  onToggleHide,
  onInteract,
}: TouchControlsProps) {
  const [isTouchEnv, setIsTouchEnv] = useState(false);
  const [sprinting, setSprinting] = useState(false);
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickKnobRef = useRef<HTMLDivElement | null>(null);
  const activeTouchIdRef = useRef<number | null>(null);

  useEffect(() => {
    const checkTouch = () => {
      if (typeof window === 'undefined') return;
      setIsTouchEnv(
        isTouchDeviceViewport({
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
          coarsePointer: Boolean(window.matchMedia?.('(pointer: coarse)').matches),
          maxTouchPoints: navigator.maxTouchPoints ?? 0,
        })
      );
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  if (!isTouchEnv) return null;

  const updateStickFromClient = (clientX: number, clientY: number) => {
    const el = stickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = Math.min(rect.width, rect.height) * 0.34;
    const mapped = mapScreenDeltaToLocal(clientX - cx, clientY - cy, rotatedLandscape);
    let dx = mapped.dx;
    let dy = mapped.dy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0.001) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    if (stickKnobRef.current) {
      stickKnobRef.current.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    }
    touchInputRef.current.moveX = dx / maxR;
    touchInputRef.current.moveY = -dy / maxR;
  };

  const resetStick = () => {
    activeTouchIdRef.current = null;
    if (stickKnobRef.current) {
      stickKnobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
    touchInputRef.current.moveX = 0;
    touchInputRef.current.moveY = 0;
  };

  return (
    <div
      className={`fixed inset-x-0 z-20 flex items-end justify-between pointer-events-none select-none ${
        rotatedLandscape ? 'bottom-11 px-6' : 'bottom-9 sm:bottom-11 px-5 sm:px-6'
      }`}
      data-testid="touch-controls"
    >
      {/* Left Virtual Thumbstick */}
      <div
        ref={stickBaseRef}
        role="group"
        aria-label="Movement thumbstick"
        onTouchStart={(e) => {
          e.stopPropagation();
          const t = e.changedTouches[0];
          if (!t) return;
          activeTouchIdRef.current = t.identifier;
          updateStickFromClient(t.clientX, t.clientY);
        }}
        onTouchMove={(e) => {
          e.stopPropagation();
          const id = activeTouchIdRef.current;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === id) {
              updateStickFromClient(t.clientX, t.clientY);
              break;
            }
          }
        }}
        onTouchEnd={(e) => {
          e.stopPropagation();
          resetStick();
        }}
        onTouchCancel={(e) => {
          e.stopPropagation();
          resetStick();
        }}
        className="pointer-events-auto relative w-[104px] h-[104px] rounded-full bg-[#090c12]/58 border border-white/25 flex items-center justify-center touch-none shadow-lg"
      >
        <div
          ref={stickKnobRef}
          className="w-11 h-11 rounded-full bg-[#e6e4e0]/82 border border-white/90 shadow-md pointer-events-none will-change-transform"
        />
      </div>

      {/* Right Action Cluster */}
      <div className="pointer-events-auto grid grid-cols-2 gap-2 touch-none">
        {hasInteractPrompt && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInteract();
            }}
            aria-label={interactLabel ?? 'Interact'}
            className="col-span-2 min-h-[44px] px-3.5 py-2 rounded-md bg-cyan-400 text-[#08090b] font-semibold text-xs inline-flex items-center justify-center gap-1.5 border border-cyan-300 shadow-lg"
          >
            <Hand className="w-4 h-4" aria-hidden="true" />
            <span>{interactLabel ?? 'Use'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSprinting((prev) => {
              const next = !prev;
              touchInputRef.current.sprint = next;
              return next;
            });
          }}
          aria-pressed={sprinting}
          aria-label="Toggle Sprint"
          className={`min-w-[54px] min-h-[44px] px-2.5 py-2 rounded-md border text-[11px] font-semibold inline-flex items-center justify-center gap-1 ${
            sprinting
              ? 'bg-amber-400/90 text-[#08090b] border-amber-300'
              : 'bg-[#0e121a]/62 text-[#e6e4e0] border-white/22'
          }`}
        >
          <Footprints className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Run</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFlashlight();
          }}
          disabled={!hasFlashlight}
          aria-label="Toggle Flashlight"
          className={`min-w-[54px] min-h-[44px] px-2.5 py-2 rounded-md border text-[11px] font-semibold inline-flex items-center justify-center gap-1 ${
            !hasFlashlight
              ? 'bg-[#0e1015]/52 text-[#7f8592] border-white/12'
              : flashlightOn
                ? 'bg-[#e6e4e0]/90 text-[#08090b] border-white'
                : 'bg-[#0e121a]/62 text-[#e6e4e0] border-white/22'
          }`}
        >
          <Flashlight className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Light</span>
        </button>

        {(canHide || isHiding) && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleHide();
            }}
            aria-label={isHiding ? 'Step out of hiding spot' : 'Hide'}
            className="col-span-2 min-h-[44px] px-3 py-2 rounded-md bg-[#991b1b]/95 text-white border border-red-500 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isHiding ? 'Step Out' : 'Hide'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
