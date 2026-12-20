import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMPUS_CODE_CHALLENGES } from './codeEscapeEngine';
import {
  evaluateQuizAnswer,
  getCourseQuizMix,
  getCourseQuizzes,
  resolveCourseQuizForStage,
} from './courseQuizzes';
import type { CourseId } from '../network/coopProtocol';

const ALL_COURSES: readonly CourseId[] = [
  'comsci',
  'engineering',
  'education',
  'agriculture',
  'business',
];

test('every campus stage resolves to a strictly course-specific quiz for all 5 courses', () => {
  assert.equal(CAMPUS_CODE_CHALLENGES.length, 24);
  for (const course of ALL_COURSES) {
    const bank = getCourseQuizzes(course);
    assert.equal(bank.length, CAMPUS_CODE_CHALLENGES.length, `Expected 24 quizzes for ${course}`);

    const seenIds = new Set<string>();
    for (const challenge of CAMPUS_CODE_CHALLENGES) {
      const q = resolveCourseQuizForStage(course, challenge);
      assert.equal(q.course, course, `Cross-course leak on ${course}/${challenge.id}`);
      assert.equal(q.challengeId, challenge.id, `Mismatched stage ID on ${course}/${challenge.id}`);
      assert.ok(!seenIds.has(q.id), `Duplicate quiz id ${q.id}`);
      seenIds.add(q.id);
      if (q.kind === 'multiple-choice') {
        assert.equal(q.options.length, 4);
        assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3);
      }
    }
  }
});

test('comsci mixes MCQ + solving + coding while other courses mix MCQ + solving with zero coding', () => {
  const csMix = getCourseQuizMix('comsci');
  assert.ok(csMix.multipleChoiceCount >= 6);
  assert.ok(csMix.solvingCount >= 6);
  assert.ok(csMix.codingCount >= 4);
  assert.equal(csMix.includesCoding, true);

  for (const course of ['engineering', 'education', 'agriculture', 'business'] as const) {
    const mix = getCourseQuizMix(course);
    assert.equal(mix.codingCount, 0, `${course} must not force coding challenges`);
    assert.equal(mix.includesCoding, false);
    assert.ok(mix.multipleChoiceCount >= 10, `${course} should have multiple-choice questions`);
    assert.ok(mix.solvingCount >= 10, `${course} should have solving questions`);
  }
});

test('evaluateQuizAnswer grades multiple-choice accurately', () => {
  const eng = getCourseQuizzes('engineering');
  const mcq = eng.find((q) => q.kind === 'multiple-choice');
  assert.ok(mcq && mcq.kind === 'multiple-choice');

  const ok = evaluateQuizAnswer(mcq, mcq.correctIndex);
  assert.equal(ok.passed, true);

  const wrongIdx = (mcq.correctIndex + 1) % 4;
  const bad = evaluateQuizAnswer(mcq, wrongIdx);
  assert.equal(bad.passed, false);
});

test('evaluateQuizAnswer grades numeric and text solving questions with units and commas', () => {
  const eng = getCourseQuizzes('engineering');
  const ohm = eng.find((q) => q.challengeId === 'ch-annex');
  assert.ok(ohm && ohm.kind === 'solving');
  assert.equal(evaluateQuizAnswer(ohm, '8').passed, true);
  assert.equal(evaluateQuizAnswer(ohm, '8 A').passed, true);
  assert.equal(evaluateQuizAnswer(ohm, '8.02').passed, true);
  assert.equal(evaluateQuizAnswer(ohm, '12').passed, false);
  assert.equal(evaluateQuizAnswer(ohm, '   ').passed, false);

  const agr = getCourseQuizzes('agriculture');
  const profit = agr.find((q) => q.challengeId === 'ch-engineering');
  assert.ok(profit && profit.kind === 'solving');
  assert.equal(evaluateQuizAnswer(profit, '₱16,500').passed, true);
  assert.equal(evaluateQuizAnswer(profit, '16500 PHP').passed, true);

  const cs = getCourseQuizzes('comsci');
  const decToBin = cs.find((q) => q.challengeId === 'ch-graduate-school');
  assert.ok(decToBin && decToBin.kind === 'solving');
  assert.equal(evaluateQuizAnswer(decToBin, '11010').passed, true);
  assert.equal(evaluateQuizAnswer(decToBin, '10110').passed, false);
});
