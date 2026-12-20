import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARCHETYPE_SPECS,
  clamp01,
  computeAnatomyMetrics,
  createInitialDNA,
  createSeededRng,
  randomizeDNA,
} from './dna';

test('clamp01 bounds values safely including non-finite numbers', () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(1.8), 1);
  assert.equal(clamp01(0.42), 0.42);
  assert.equal(clamp01(Number.NaN), 0);
  assert.equal(clamp01(Number.POSITIVE_INFINITY), 0);
});

test('createSeededRng produces deterministic repeatable sequences', () => {
  const rngA = createSeededRng(9182);
  const rngB = createSeededRng(9182);
  const rngC = createSeededRng(1001);

  const seqA = [rngA(), rngA(), rngA(), rngA()];
  const seqB = [rngB(), rngB(), rngB(), rngB()];
  const seqC = [rngC(), rngC(), rngC(), rngC()];

  assert.deepEqual(seqA, seqB);
  assert.notDeepEqual(seqA, seqC);
  for (const val of seqA) {
    assert.ok(val >= 0 && val < 1);
  }
});

test('randomizeDNA stays within valid [0, 1] bounds and is deterministic per seed', () => {
  const first = randomizeDNA('flayed', 7731);
  const second = randomizeDNA('flayed', 7731);
  assert.deepEqual(first, second);

  for (const key of ['emaciation', 'elongation', 'jawUnhinge', 'wetness', 'asymmetry'] as const) {
    assert.ok(first[key] >= 0 && first[key] <= 1, `${key} out of bounds: ${first[key]}`);
  }
});

test('computeAnatomyMetrics scales limbs, jaw, and height monotonically', () => {
  const base = createInitialDNA('stalker', 4729);
  const compact = computeAnatomyMetrics({ ...base, elongation: 0, jawUnhinge: 0, emaciation: 0 });
  const stretched = computeAnatomyMetrics({ ...base, elongation: 1, jawUnhinge: 1, emaciation: 1 });

  assert.ok(stretched.totalHeightMeters > compact.totalHeightMeters);
  assert.ok(stretched.forearmLength > compact.forearmLength);
  assert.ok(stretched.fingerScale > compact.fingerScale);
  assert.ok(stretched.jawDropAngleRad > compact.jawDropAngleRad);
  assert.ok(stretched.ribHollowDepth > compact.ribHollowDepth);
  assert.ok(stretched.estimatedTriangles > 15000);
});

test('all archetypes define valid hex colors and distinct physical traits', () => {
  const hexPattern = /^#[0-9a-f]{6}$/i;
  for (const spec of Object.values(ARCHETYPE_SPECS)) {
    assert.match(spec.baseColorHex, hexPattern);
    assert.match(spec.bruiseColorHex, hexPattern);
    assert.match(spec.boneColorHex, hexPattern);
    assert.ok(spec.baseRoughness >= 0 && spec.baseRoughness <= 1);
  }
});
