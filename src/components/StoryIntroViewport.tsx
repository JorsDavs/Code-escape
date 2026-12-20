import { useCallback, useEffect, useRef, useState } from 'react';
import { FastForward, Map as MapIcon, RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { createStoryIntroScene } from '../intro/introScene';
import {
  evaluateIntroFrame,
  INTRO_TOTAL_SEC,
  IntroFrameState,
} from '../intro/introTimeline';

interface StoryIntroViewportProps {
  onExitToCampusInspector: () => void;
}

export function StoryIntroViewport({
  onExitToCampusInspector,
}: StoryIntroViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const introTimeRef = useRef<number>(0);
  const pausedRef = useRef<boolean>(false);

  const blackoutRef = useRef<HTMLDivElement | null>(null);
  const topEyelidRef = useRef<HTMLDivElement | null>(null);
  const bottomEyelidRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const [hudFrame, setHudFrame] = useState<IntroFrameState>(() => evaluateIntroFrame(0));
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);
  const speedRef = useRef<1 | 2>(1);
  speedRef.current = speedMultiplier;

  const handleSkipToMenu = useCallback(() => {
    introTimeRef.current = INTRO_TOTAL_SEC;
    setHudFrame(evaluateIntroFrame(INTRO_TOTAL_SEC));
  }, []);

  const handleReplay = useCallback(() => {
    introTimeRef.current = 0;
    pausedRef.current = false;
    setHudFrame(evaluateIntroFrame(0));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        if (introTimeRef.current < INTRO_TOTAL_SEC) {
          e.preventDefault();
          handleSkipToMenu();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        handleReplay();
      } else if (e.key === 'Escape') {
        onExitToCampusInspector();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleReplay, handleSkipToMenu, onExitToCampusInspector]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.className = 'block w-full h-full';
    container.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const rig = createStoryIntroScene(maxAnisotropy, isSoftwareGl);

    const onResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      rig.camera.aspect = w / h;
      rig.camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    onResize();
    window.addEventListener('resize', onResize);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let lastMs = performance.now();
    const startMs = lastMs;
    let lastHudSyncMs = 0;

    const tick = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const rawDt = Math.max(0.001, (nowMs - lastMs) / 1000);
      const delta = Math.min(isSoftwareGl ? 0.16 : 0.05, rawDt);
      lastMs = nowMs;

      if (!pausedRef.current) {
        introTimeRef.current = Math.min(
          INTRO_TOTAL_SEC + 60,
          introTimeRef.current + delta * speedRef.current
        );
      }

      const elapsedWall = (nowMs - startMs) / 1000;
      const frame = evaluateIntroFrame(introTimeRef.current);

      // Update WebGL scene & camera directly without React re-renders
      rig.update(frame, elapsedWall, delta);
      renderer.render(rig.scene, rig.camera);

      // High-frequency smooth DOM overlay mutations (no React state at 60Hz)
      if (blackoutRef.current) {
        blackoutRef.current.style.opacity = frame.blackoutAlpha.toFixed(3);
      }
      const shutPct = ((1 - frame.eyelidOpen) * 46).toFixed(2);
      if (topEyelidRef.current) {
        topEyelidRef.current.style.height = `${shutPct}%`;
      }
      if (bottomEyelidRef.current) {
        bottomEyelidRef.current.style.height = `${shutPct}%`;
      }
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${frame.progress01.toFixed(4)})`;
      }

      // Sync discrete HUD text/subtitles/menu state at <= 10Hz
      if (nowMs - lastHudSyncMs >= 100) {
        lastHudSyncMs = nowMs;
        setHudFrame(frame);
      }

      if (isSoftwareGl) {
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = window.requestAnimationFrame(tick);
        }, 40);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      window.removeEventListener('resize', onResize);
      rig.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const showMenu = hudFrame.menuVisible;

  return (
    <div
      className="relative w-screen h-screen overflow-hidden bg-[#05070a] select-none"
      data-testid="story-intro-stage"
    >
      {/* WebGL Canvas Mount */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Half-conscious Eyelid Shutters + Crash Blackout */}
      <div
        ref={topEyelidRef}
        className="pointer-events-none fixed top-0 left-0 right-0 z-10 bg-[#040507]"
        style={{ height: '0%' }}
      />
      <div
        ref={bottomEyelidRef}
        className="pointer-events-none fixed bottom-0 left-0 right-0 z-10 bg-[#040507]"
        style={{ height: '0%' }}
      />
      <div
        ref={blackoutRef}
        className="pointer-events-none fixed inset-0 z-20 bg-black"
        style={{ opacity: 0 }}
      />

      {/* Top Cutscene Bar & Campus Return Control */}
      <header className="fixed top-0 left-0 right-0 z-30 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-[#05070a]/92 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xs font-semibold tracking-wider text-[#dc2626] uppercase whitespace-nowrap">
            {hudFrame.actKicker}
          </span>
          <span className="text-[#525660]" aria-hidden="true">·</span>
          <span className="text-xs sm:text-sm text-[#e5e2dc] truncate">
            {showMenu ? 'Code Escape — Main Menu' : hudFrame.actLabel}
          </span>
          {!showMenu && hudFrame.actIndex === 0 && (
            <>
              <span className="text-[#525660] hidden sm:inline" aria-hidden="true">·</span>
              <span
                className={`hidden sm:inline font-mono-tabular text-xs font-semibold ${
                  hudFrame.brakeWarning ? 'text-[#ef4444]' : 'text-[#9ca3af]'
                }`}
              >
                {hudFrame.brakeWarning ? 'BRAKE FAILURE · ' : ''}
                {hudFrame.speedKmh} KM/H
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!showMenu && (
            <>
              <button
                type="button"
                onClick={() => setSpeedMultiplier((s) => (s === 1 ? 2 : 1))}
                className="px-2.5 py-1.5 text-xs font-medium text-[#d4d1ca] bg-[#12151c] hover:text-white border border-white/14 rounded transition-colors whitespace-nowrap"
              >
                {speedMultiplier}x Speed
              </button>
              <button
                type="button"
                onClick={handleSkipToMenu}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1a1d26] hover:bg-[#252a36] border border-white/16 rounded transition-colors whitespace-nowrap"
              >
                <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Skip Intro</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleReplay}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#d4d1ca] bg-[#12151c] hover:text-white border border-white/14 rounded transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Replay</span>
          </button>

          <button
            type="button"
            onClick={onExitToCampusInspector}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#08090b] bg-[#e6e4e0] hover:bg-white rounded transition-colors whitespace-nowrap"
          >
            <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Campus</span>
          </button>
        </div>
      </header>

      {/* Bottom Cutscene Subtitles + Timeline Progress */}
      {!showMenu && (
        <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-30 flex flex-col items-center px-4 pb-6 pt-4 bg-[#05070a]/92 border-t border-white/10">
          <div className="min-h-[28px] flex items-center justify-center mb-3">
            {hudFrame.subtitle && (
              <p className="text-sm sm:text-base font-medium text-[#f3f1ec] text-center max-w-2xl">
                {hudFrame.subtitle}
              </p>
            )}
          </div>
          <div className="w-[min(640px,90vw)] h-1 bg-white/15 overflow-hidden rounded-full">
            <div
              ref={progressBarRef}
              className="h-full w-full bg-[#b91c1c] origin-left"
              style={{ transform: 'scaleX(0)' }}
            />
          </div>
        </div>
      )}

      {/* Code Escape Main Menu Overlay (Revealed After Act III Room Drop) */}
      {showMenu && (
        <div
          className="fixed inset-0 z-30 flex items-center px-6 sm:px-14 pointer-events-none"
          style={{ opacity: hudFrame.menuOpacity }}
        >
          <section
            aria-label="Code Escape Main Menu"
            className="pointer-events-auto max-w-md w-full bg-[#08090b]/90 border border-white/14 rounded-lg p-6 sm:p-8 shadow-2xl"
          >
            {/* Bespoke SVG Title Emblem + Lockup */}
            <div className="flex items-center gap-3 mb-4">
              <svg
                viewBox="0 0 40 40"
                className="w-9 h-9 shrink-0"
                aria-hidden="true"
              >
                <rect x="2" y="2" width="36" height="36" rx="4" fill="#12141a" stroke="#991b1b" strokeWidth="2" />
                <path d="M12 14 L20 10 L28 14 V26 L20 30 L12 26 Z" fill="none" stroke="#f2efe9" strokeWidth="1.8" />
                <circle cx="20" cy="19" r="3" fill="#dc2626" />
                <path d="M20 22 V27" stroke="#dc2626" strokeWidth="2" />
              </svg>
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#dc2626] font-semibold">
                  Survival Horror
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#f2efe9]">
                  CODE ESCAPE
                </h2>
              </div>
            </div>

            <p className="text-sm text-[#c4c0b8] leading-relaxed mb-6">
              After the crash on the dark road, Bug locked you inside. Search the rooms, crack the keypad code, and hide inside cabinets when footsteps get close.
            </p>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleReplay}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#991b1b] hover:bg-[#b91c1c] border border-[#dc2626]/60 rounded-md transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Replay Intro Cutscene</span>
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
