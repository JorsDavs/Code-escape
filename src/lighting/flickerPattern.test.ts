import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateFlickerChannel } from './flickerPattern';

test('evaluateFlickerChannel returns steady dim level when flicker is disabled and bright daylight when not night', () => {
  const steadyNight = evaluateFlickerChannel(1.5, 0, false, true);
  assert.equal(steadyNight.isOn, true);
  assert.ok(steadyNight.factor > 0.2 && steadyNight.factor < 0.5);

  const daylight = evaluateFlickerChannel(1.5, 0, true, false);
  assert.equal(daylight.isOn, true);
  assert.ok(daylight.factor >= 0.5);
});

test('evaluateFlickerChannel produces genuine patay (dark) and sindi (lit) states over time', () => {
  let darkCount = 0;
  let litCount = 0;

  for (let i = 0; i < 120; i++) {
    const t = i * 0.06;
    const sample = evaluateFlickerChannel(t, 0, true, true);
    assert.ok(Number.isFinite(sample.factor) && sample.factor >= 0);
    if (!sample.isOn) {
      assert.ok(sample.factor < 0.08, `expected dark blackout factor < 0.08, got ${sample.factor}`);
      darkCount++;
    } else {
      assert.ok(sample.factor >= 0.45, `expected lit factor >= 0.45, got ${sample.factor}`);
      litCount++;
    }
  }

  assert.ok(darkCount >= 20, `expected substantial dark frames, got ${darkCount}`);
  assert.ok(litCount >= 20, `expected substantial lit frames, got ${litCount}`);
});

test('different flicker channels stay staggered instead of blinking in unison', () => {
  let identicalOnStates = 0;
  const totalSamples = 80;

  for (let i = 0; i < totalSamples; i++) {
    const t = i * 0.1;
    const a = evaluateFlickerChannel(t, 0, true, true);
    const b = evaluateFlickerChannel(t, 1, true, true);
    const c = evaluateFlickerChannel(t, 2, true, true);
    if (a.isOn === b.isOn && b.isOn === c.isOn) {
      identicalOnStates++;
    }
  }

  assert.ok(
    identicalOnStates < totalSamples * 0.75,
    `expected channels 0, 1, 2 to be staggered, identical count=${identicalOnStates}/${totalSamples}`
  );
});

test('evaluateFlickerChannel handles negative or non-finite elapsed time safely', () => {
  const neg = evaluateFlickerChannel(-4, 2, true, true);
  const nanVal = evaluateFlickerChannel(Number.NaN, 1, true, true);
  assert.ok(Number.isFinite(neg.factor) && neg.factor >= 0);
  assert.ok(Number.isFinite(nanVal.factor) && nanVal.factor >= 0);
});
