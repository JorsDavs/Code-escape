export type IntroPhase =
  | 'driving'
  | 'brake_fail'
  | 'crash_blackout'
  | 'carried_by_bug'
  | 'dropped_in_room'
  | 'menu';

export interface IntroActMeta {
  id: 'act1' | 'act2' | 'act3';
  kicker: string;
  label: string;
  startSec: number;
  endSec: number;
}

export const INTRO_ACTS: IntroActMeta[] = [
  { id: 'act1', kicker: 'ACT I', label: 'Dark Road & Brake Failure', startSec: 0, endSec: 6.4 },
  { id: 'act2', kicker: 'ACT II', label: 'Dragged by Bug', startSec: 6.4, endSec: 12.6 },
  { id: 'act3', kicker: 'ACT III', label: 'Locked Room Awakening', startSec: 12.6, endSec: 18.5 },
];

export const INTRO_TOTAL_SEC = 18.5;

export interface IntroFrameState {
  elapsedSec: number;
  progress01: number;
  phase: IntroPhase;
  actIndex: 0 | 1 | 2;
  actKicker: string;
  actLabel: string;
  speedKmh: number;
  brakeWarning: boolean;
  steeringSwerve: number;
  blackoutAlpha: number;
  eyelidOpen: number; // 0 = shut, 1 = wide open
  cameraShake: number;
  bugVisible: boolean;
  doorShutProgress: number; // 0 = open, 1 = slammed closed
  subtitle: string | null;
  menuVisible: boolean;
  menuOpacity: number;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function getIntroSubtitle(t: number): string | null {
  if (t >= 0.45 && t < 3.15) {
    return '11:42 PM — Peter drives down the unlit back road...';
  }
  if (t >= 3.25 && t < 5.75) {
    return 'Peter: "What the— the brakes aren\'t responding! Watch out—!"';
  }
  if (t >= 7.15 && t < 9.65) {
    return 'Something tall and crooked hauls you across the cold concrete...';
  }
  if (t >= 9.75 && t < 12.35) {
    return 'Through blurred vision, you see Bug dragging you toward an isolated room.';
  }
  if (t >= 13.35 && t < 16.45) {
    return 'Heavy steel slams shut. You wake up trapped inside the dark room.';
  }
  return null;
}

export function evaluateIntroFrame(rawElapsedSec: number): IntroFrameState {
  const t = clamp(rawElapsedSec, 0, INTRO_TOTAL_SEC + 10);
  const progress01 = clamp(t / INTRO_TOTAL_SEC, 0, 1);

  let phase: IntroPhase = 'menu';
  let actIndex: 0 | 1 | 2 = 2;

  if (t < 3.2) {
    phase = 'driving';
    actIndex = 0;
  } else if (t < 5.85) {
    phase = 'brake_fail';
    actIndex = 0;
  } else if (t < 6.75) {
    phase = 'crash_blackout';
    actIndex = 0;
  } else if (t < 12.6) {
    phase = 'carried_by_bug';
    actIndex = 1;
  } else if (t < INTRO_TOTAL_SEC) {
    phase = 'dropped_in_room';
    actIndex = 2;
  } else {
    phase = 'menu';
    actIndex = 2;
  }

  // Car speed (km/h): cruises 54 -> 62, surges downhill during brake failure to 88, then 0 at crash
  let speedKmh = 0;
  if (t < 3.2) {
    speedKmh = Math.round(54 + smoothstep(0, 3.2, t) * 10);
  } else if (t < 5.85) {
    speedKmh = Math.round(64 + smoothstep(3.2, 5.85, t) * 24);
  }

  const brakeWarning = t >= 3.2 && t < 6.1;
  const steeringSwerve =
    t >= 3.2 && t < 5.85
      ? Math.sin((t - 3.2) * 5.6) * smoothstep(3.2, 4.1, t) * 0.65
      : 0;

  // Blackout envelope: crash impact (5.75..6.85), room drop transition (12.45..13.2)
  let blackoutAlpha = 0;
  if (t < 0.6) {
    blackoutAlpha = 1 - smoothstep(0, 0.6, t);
  } else if (t >= 5.65 && t < 6.95) {
    if (t < 5.88) blackoutAlpha = smoothstep(5.65, 5.88, t);
    else if (t < 6.55) blackoutAlpha = 1;
    else blackoutAlpha = 1 - smoothstep(6.55, 6.95, t);
  } else if (t >= 12.35 && t < 13.25) {
    if (t < 12.62) blackoutAlpha = smoothstep(12.35, 12.62, t);
    else if (t < 12.88) blackoutAlpha = 1;
    else blackoutAlpha = 1 - smoothstep(12.88, 13.25, t);
  }

  // Blurred blinking eyelids while half-conscious being carried by Bug and waking up
  let eyelidOpen = 1;
  if (t >= 6.55 && t < 12.5) {
    const pulseA = smoothstep(6.75, 7.35, t);
    const blinkDip =
      Math.exp(-Math.pow((t - 8.55) / 0.24, 2)) * 0.68 +
      Math.exp(-Math.pow((t - 10.65) / 0.28, 2)) * 0.55;
    eyelidOpen = clamp(pulseA * (0.86 - blinkDip), 0.14, 1);
  } else if (t >= 12.85 && t < 14.3) {
    eyelidOpen = clamp(0.25 + smoothstep(12.95, 14.2, t) * 0.75, 0.2, 1);
  }

  // Camera shake trauma: vibration on brake fail + impact spike + heavy monster footsteps + door slam
  let cameraShake = 0.008;
  if (t >= 3.2 && t < 5.65) {
    cameraShake = 0.018 + smoothstep(3.2, 5.65, t) * 0.065;
  } else if (t >= 5.65 && t < 6.2) {
    cameraShake = 0.18 * (1 - smoothstep(5.85, 6.2, t));
  } else if (t >= 6.75 && t < 12.5) {
    cameraShake = 0.02 + Math.abs(Math.sin(t * 4.4)) * 0.022;
  } else if (t >= 12.85 && t < 13.45) {
    cameraShake = 0.09 * (1 - smoothstep(12.9, 13.45, t));
  }

  const bugVisible = t >= 6.4 && t < 16.2;
  const doorShutProgress =
    t < 12.6 ? 0 : clamp(smoothstep(12.6, 13.25, t), 0, 1);

  const menuOpacity = t < 16.4 ? 0 : smoothstep(16.4, INTRO_TOTAL_SEC, t);
  const menuVisible = menuOpacity > 0.01;
  const act = INTRO_ACTS[actIndex];

  return {
    elapsedSec: t,
    progress01,
    phase,
    actIndex,
    actKicker: act.kicker,
    actLabel: act.label,
    speedKmh,
    brakeWarning,
    steeringSwerve,
    blackoutAlpha,
    eyelidOpen,
    cameraShake,
    bugVisible,
    doorShutProgress,
    subtitle: getIntroSubtitle(t),
    menuVisible,
    menuOpacity,
  };
}
