export interface FlickerSample {
  factor: number;
  isOn: boolean;
}

const CHANNEL_SEEDS = [
  { speedA: 1.0, speedB: 1.0, phase: 0.0, dutyBias: 0.0 },
  { speedA: 1.13, speedB: 0.91, phase: 1.73, dutyBias: -0.05 },
  { speedA: 0.87, speedB: 1.19, phase: 3.41, dutyBias: 0.04 },
  { speedA: 1.27, speedB: 0.83, phase: 5.12, dutyBias: -0.03 },
  { speedA: 0.95, speedB: 1.09, phase: 2.64, dutyBias: 0.02 },
  { speedA: 1.18, speedB: 0.97, phase: 4.35, dutyBias: -0.04 },
] as const;

/**
 * Evaluates a realistic dying-fluorescent / "patay-sindi" horror flicker state.
 * Combines slow ballast blackout windows with rapid starter stutter bursts so
 * rooms spend meaningful time plunged in near-darkness before sputtering back on.
 */
export function evaluateFlickerChannel(
  elapsed: number,
  channel: number,
  flickerEnabled: boolean,
  isNight = true
): FlickerSample {
  const t = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
  if (!isNight) {
    return { factor: 0.65, isOn: true };
  }
  if (!flickerEnabled) {
    return { factor: 0.36, isOn: true };
  }

  const idx = Math.abs(Math.floor(channel)) % CHANNEL_SEEDS.length;
  const seed = CHANNEL_SEEDS[idx];
  const localT = t + seed.phase;

  // Macro envelope (~4.6s cycle): switches between dead blackout, unstable stutter, and dim hum
  const cycle = (localT * (0.21 * seed.speedA)) % 1;
  const stutterGate =
    Math.sin(localT * 17.5 * seed.speedB) * 0.55 +
    Math.cos(localT * 31.3 * seed.speedA) * 0.45 +
    seed.dutyBias;
  const microDrop = Math.sin(localT * 43.0 + seed.phase) * Math.sin(localT * 6.4);

  // Dead blackout stretch (~30% of macro cycle) -> complete "patay"
  if (cycle < 0.28 + seed.dutyBias) {
    // Rare brief spark flash inside blackout
    if (microDrop > 0.88) {
      return { factor: 0.68, isOn: true };
    }
    return { factor: 0.025, isOn: false };
  }

  // Unstable ballast stutter window (~38% of cycle) -> rapid "patay-sindi-patay-sindi"
  if (cycle < 0.66) {
    if (stutterGate < -0.04 || microDrop < -0.52) {
      return { factor: 0.03, isOn: false };
    }
    const burst = stutterGate > 0.62 ? 1.12 : 0.78;
    return { factor: burst, isOn: true };
  }

  // Dim failing-tube hum (~34% of cycle) with occasional quick dropout dips
  if (microDrop < -0.62 || stutterGate < -0.58) {
    return { factor: 0.04, isOn: false };
  }

  const hum = 0.64 + Math.sin(localT * 12.0) * 0.08;
  return { factor: Math.max(0.45, hum), isOn: true };
}
