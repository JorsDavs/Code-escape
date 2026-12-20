import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPortraitViewport,
  isTouchDeviceViewport,
  mapScreenDeltaToLocal,
  shouldPromptRotateLandscape,
} from './mobileViewport';

test('mapScreenDeltaToLocal preserves screen delta when unrotated and maps 90deg clockwise rotation accurately', () => {
  assert.deepEqual(mapScreenDeltaToLocal(12, -8, false), { dx: 12, dy: -8 });
  assert.deepEqual(mapScreenDeltaToLocal(0, 20, true), { dx: 20, dy: 0 });
  assert.deepEqual(mapScreenDeltaToLocal(15, 0, true), { dx: 0, dy: -15 });
});

test('isTouchDeviceViewport detects portrait phones, landscape phones, and touch pointers without flagging desktop', () => {
  assert.equal(
    isTouchDeviceViewport({
      innerWidth: 1440,
      innerHeight: 900,
      coarsePointer: false,
      maxTouchPoints: 0,
    }),
    false
  );
  assert.equal(
    isTouchDeviceViewport({
      innerWidth: 390,
      innerHeight: 844,
      coarsePointer: false,
      maxTouchPoints: 0,
    }),
    true
  );
  assert.equal(
    isTouchDeviceViewport({
      innerWidth: 844,
      innerHeight: 390,
      coarsePointer: true,
      maxTouchPoints: 5,
    }),
    true
  );
  assert.equal(
    isTouchDeviceViewport({
      innerWidth: 844,
      innerHeight: 390,
      coarsePointer: false,
      maxTouchPoints: 0,
    }),
    true
  );
});

test('shouldPromptRotateLandscape only prompts on touch portrait when not dismissed', () => {
  assert.equal(isPortraitViewport(390, 844), true);
  assert.equal(isPortraitViewport(844, 390), false);

  assert.equal(
    shouldPromptRotateLandscape({
      isTouchDevice: true,
      innerWidth: 390,
      innerHeight: 844,
      dismissed: false,
    }),
    true
  );
  assert.equal(
    shouldPromptRotateLandscape({
      isTouchDevice: true,
      innerWidth: 390,
      innerHeight: 844,
      dismissed: true,
    }),
    false
  );
  assert.equal(
    shouldPromptRotateLandscape({
      isTouchDevice: true,
      innerWidth: 844,
      innerHeight: 390,
      dismissed: false,
    }),
    false
  );
  assert.equal(
    shouldPromptRotateLandscape({
      isTouchDevice: false,
      innerWidth: 1440,
      innerHeight: 900,
      dismissed: false,
    }),
    false
  );
});
