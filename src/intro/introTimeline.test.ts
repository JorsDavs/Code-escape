import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateIntroFrame,
  INTRO_ACTS,
  INTRO_TOTAL_SEC,
} from './introTimeline';

test('story intro defines 3 continuous acts leading up to Main Menu reveal', () => {
  assert.equal(INTRO_ACTS.length, 3);
  assert.equal(INTRO_ACTS[0].startSec, 0);
  assert.equal(INTRO_ACTS[2].endSec, INTRO_TOTAL_SEC);
});

test('Act I: Peter drives dark road, hits brake failure, and crashes to blackout', () => {
  const drive = evaluateIntroFrame(1.8);
  assert.equal(drive.phase, 'driving');
  assert.equal(drive.actIndex, 0);
  assert.ok(drive.speedKmh >= 54 && drive.speedKmh <= 65);
  assert.equal(drive.brakeWarning, false);
  assert.equal(drive.bugVisible, false);

  const fail = evaluateIntroFrame(4.6);
  assert.equal(fail.phase, 'brake_fail');
  assert.equal(fail.brakeWarning, true);
  assert.ok(fail.speedKmh > 65, 'Speed climbs dangerously during brake failure');
  assert.ok(fail.cameraShake > drive.cameraShake);

  const crash = evaluateIntroFrame(6.2);
  assert.equal(crash.phase, 'crash_blackout');
  assert.equal(crash.blackoutAlpha, 1);
  assert.equal(crash.speedKmh, 0);
});

test('Act II: Peter regains blurred vision while being carried by Bug', () => {
  const carriedMid = evaluateIntroFrame(8.8);
  assert.equal(carriedMid.phase, 'carried_by_bug');
  assert.equal(carriedMid.actIndex, 1);
  assert.equal(carriedMid.bugVisible, true);
  assert.ok(carriedMid.eyelidOpen < 1 && carriedMid.eyelidOpen > 0.1, 'Half-conscious blinking eyelids');

  const carriedLate = evaluateIntroFrame(10.2);
  assert.ok(carriedLate.subtitle?.includes('Bug'));
});

test('Act III: Bug drops Peter inside locked room before revealing Code Escape Main Menu', () => {
  const dropped = evaluateIntroFrame(14.0);
  assert.equal(dropped.phase, 'dropped_in_room');
  assert.equal(dropped.actIndex, 2);
  assert.equal(dropped.doorShutProgress, 1);
  assert.equal(dropped.menuVisible, false);

  const menu = evaluateIntroFrame(INTRO_TOTAL_SEC + 1.0);
  assert.equal(menu.phase, 'menu');
  assert.equal(menu.progress01, 1);
  assert.equal(menu.menuVisible, true);
  assert.equal(menu.menuOpacity, 1);
});
