export type ArchetypeId = 'stalker' | 'flayed' | 'mire';
export type PoseId = 'twitch' | 'stalk' | 'lunge' | 'bind';
export type LightingPresetId = 'daylight' | 'morgue' | 'ritual' | 'flashlight';
export type CameraPresetId = 'full' | 'head' | 'torso' | 'claws';
export type RoomPresetId = 'bedroom' | 'void';

export interface CharacterDNA {
  archetype: ArchetypeId;
  seed: number;
  emaciation: number; // 0..1: flesh retraction & rib protrusion
  elongation: number; // 0..1: limb, finger & neck stretching
  jawUnhinge: number; // 0..1: mandible drop & stretch
  wetness: number; // 0..1: specular clearcoat & slick viscera
  asymmetry: number; // 0..1: crooked spine, shoulder droop, cranial tilt
}

export interface ArchetypeSpec {
  id: ArchetypeId;
  name: string;
  subtitle: string;
  baseColorHex: string;
  bruiseColorHex: string;
  veinColorHex: string;
  boneColorHex: string;
  eyeScleraHex: string;
  eyeIrisHex: string;
  eyeEmissiveHex: string;
  eyeEmissiveIntensity: number;
  baseRoughness: number;
  clearcoatBase: number;
  hasBoneSpurs: boolean;
  hasShroud: boolean;
  hasExposedFascia: boolean;
  defaultDNA: Omit<CharacterDNA, 'archetype' | 'seed'>;
}

export interface AnatomyMetrics {
  totalHeightMeters: number;
  neckLength: number;
  torsoHeight: number;
  upperArmLength: number;
  forearmLength: number;
  fingerScale: number;
  thighLength: number;
  shinLength: number;
  ribHollowDepth: number;
  jawDropAngleRad: number;
  jawStretchY: number;
  hunchForwardRad: number;
  shoulderAsymmetryRad: number;
  headTiltRad: number;
  toothJitterSeed: number;
  estimatedTriangles: number;
}

export const ARCHETYPE_SPECS: Record<ArchetypeId, ArchetypeSpec> = {
  stalker: {
    id: 'stalker',
    name: 'BUG // Kernel Stalker',
    subtitle: 'Corrupted PC Husk',
    baseColorHex: '#54504a',
    bruiseColorHex: '#1f2229',
    veinColorHex: '#2e070a',
    boneColorHex: '#948874',
    eyeScleraHex: '#cfc0b9',
    eyeIrisHex: '#0a0202',
    eyeEmissiveHex: '#330606',
    eyeEmissiveIntensity: 0.16,
    baseRoughness: 0.72,
    clearcoatBase: 0.24,
    hasBoneSpurs: false,
    hasShroud: true,
    hasExposedFascia: true,
    defaultDNA: {
      emaciation: 0.88,
      elongation: 0.78,
      jawUnhinge: 0.72,
      wetness: 0.74,
      asymmetry: 0.72,
    },
  },
  flayed: {
    id: 'flayed',
    name: 'BUG // Raw Bus',
    subtitle: 'Exposed Hardware Sinew',
    baseColorHex: '#470c0e',
    bruiseColorHex: '#1c0406',
    veinColorHex: '#0e0203',
    boneColorHex: '#ab987d',
    eyeScleraHex: '#d6b6b0',
    eyeIrisHex: '#240202',
    eyeEmissiveHex: '#4a0808',
    eyeEmissiveIntensity: 0.22,
    baseRoughness: 0.42,
    clearcoatBase: 0.62,
    hasBoneSpurs: false,
    hasShroud: false,
    hasExposedFascia: true,
    defaultDNA: {
      emaciation: 0.94,
      elongation: 0.66,
      jawUnhinge: 0.86,
      wetness: 0.94,
      asymmetry: 0.58,
    },
  },
  mire: {
    id: 'mire',
    name: 'BUG // Dead Sector',
    subtitle: 'Rusted Mainframe Corpse',
    baseColorHex: '#23221e',
    bruiseColorHex: '#0e100d',
    veinColorHex: '#1c0707',
    boneColorHex: '#877c66',
    eyeScleraHex: '#9c9b8e',
    eyeIrisHex: '#080806',
    eyeEmissiveHex: '#2b3019',
    eyeEmissiveIntensity: 0.14,
    baseRoughness: 0.76,
    clearcoatBase: 0.22,
    hasBoneSpurs: true,
    hasShroud: true,
    hasExposedFascia: false,
    defaultDNA: {
      emaciation: 0.84,
      elongation: 0.88,
      jawUnhinge: 0.64,
      wetness: 0.64,
      asymmetry: 0.86,
    },
  },
};

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

/**
 * Deterministic Mulberry32 PRNG returning floats in [0, 1).
 */
export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createInitialDNA(archetype: ArchetypeId = 'stalker', seed = 4729): CharacterDNA {
  const preset = ARCHETYPE_SPECS[archetype];
  return {
    archetype,
    seed: Math.abs(Math.floor(seed)) || 1,
    ...preset.defaultDNA,
  };
}

export function randomizeDNA(archetype: ArchetypeId, seed: number): CharacterDNA {
  const rng = createSeededRng(seed);
  const spec = ARCHETYPE_SPECS[archetype];
  const jitter = (base: number, spread: number) =>
    clamp01(base + (rng() - 0.5) * spread);

  return {
    archetype,
    seed: Math.abs(Math.floor(seed)) || 1,
    emaciation: jitter(spec.defaultDNA.emaciation, 0.28),
    elongation: jitter(spec.defaultDNA.elongation, 0.34),
    jawUnhinge: jitter(spec.defaultDNA.jawUnhinge, 0.42),
    wetness: jitter(spec.defaultDNA.wetness, 0.3),
    asymmetry: jitter(spec.defaultDNA.asymmetry, 0.38),
  };
}

export function computeAnatomyMetrics(rawDNA: CharacterDNA): AnatomyMetrics {
  const emaciation = clamp01(rawDNA.emaciation);
  const elongation = clamp01(rawDNA.elongation);
  const jawUnhinge = clamp01(rawDNA.jawUnhinge);
  const asymmetry = clamp01(rawDNA.asymmetry);

  const rng = createSeededRng(rawDNA.seed);
  const signA = rng() > 0.5 ? 1 : -1;
  const signB = rng() > 0.5 ? 1 : -1;

  const neckLength = 0.16 + elongation * 0.14;
  const torsoHeight = 0.53 + elongation * 0.08;
  const upperArmLength = 0.37 + elongation * 0.21;
  const forearmLength = 0.38 + elongation * 0.26;
  const fingerScale = 1.15 + elongation * 0.95;
  const thighLength = 0.45 + elongation * 0.13;
  const shinLength = 0.46 + elongation * 0.16;

  const ribHollowDepth = 0.018 + emaciation * 0.032;
  const jawDropAngleRad = 0.16 + jawUnhinge * 0.54; // wide unhinged drop without clipping neck
  const jawStretchY = 1.0 + jawUnhinge * 0.34;
  const hunchForwardRad = 0.28 + emaciation * 0.24 + asymmetry * 0.16;
  const shoulderAsymmetryRad = signA * (0.08 + asymmetry * 0.24);
  const headTiltRad = signB * (0.14 + asymmetry * 0.36);

  const legHeight = thighLength + shinLength;
  const craniumHeight = 0.27;
  const totalHeightMeters = Number(
    (legHeight + torsoHeight + neckLength + craniumHeight - hunchForwardRad * 0.22).toFixed(2)
  );

  const spec = ARCHETYPE_SPECS[rawDNA.archetype];
  const baseTris = 24200;
  const extraTris = (spec.hasBoneSpurs ? 1850 : 0) + (spec.hasShroud ? 1200 : 0) + (spec.hasExposedFascia ? 1600 : 0);

  return {
    totalHeightMeters,
    neckLength,
    torsoHeight,
    upperArmLength,
    forearmLength,
    fingerScale,
    thighLength,
    shinLength,
    ribHollowDepth,
    jawDropAngleRad,
    jawStretchY,
    hunchForwardRad,
    shoulderAsymmetryRad,
    headTiltRad,
    toothJitterSeed: Math.floor(rng() * 100000),
    estimatedTriangles: baseTris + extraTris,
  };
}
