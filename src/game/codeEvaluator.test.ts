import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateUserCode } from './codeEvaluator';

const SUM_TESTS = [
  { args: [[2, 4, 6]], expected: 12 },
  { args: [[-3, 10, 5]], expected: 12 },
  { args: [[0]], expected: 0 },
];

test('evaluateUserCode runs real Python code with loops, built-ins, and failure diagnostics', () => {
  const validPy = `
def solve(nums):
    total = 0
    for x in nums:
        total += x
    return total
`;
  const ok = evaluateUserCode('python', validPy, SUM_TESTS);
  assert.equal(ok.compiled, true);
  assert.equal(ok.allPassed, true);
  assert.equal(ok.passedCount, 3);

  const buggyPy = `
def solve(nums):
    return nums[0]
`;
  const fail = evaluateUserCode('python', buggyPy, SUM_TESTS);
  assert.equal(fail.compiled, true);
  assert.equal(fail.allPassed, false);
  assert.equal(fail.results[0].passed, false);
  assert.equal(fail.results[0].actualDisplay, '2');
  assert.equal(fail.results[0].expectedDisplay, '12');

  const infPy = `
def solve(nums):
    while True:
        nums[0] += 1
`;
  const timedOut = evaluateUserCode('python', infPy, SUM_TESTS);
  assert.equal(timedOut.allPassed, false);
  assert.ok(timedOut.results[0].error?.includes('timed out'));
});

test('evaluateUserCode runs real C++, C, and PHP solutions', () => {
  const validCpp = `
int solve(vector<int>& nums) {
    int total = 0;
    for (int x : nums) {
        total += x;
    }
    return total;
}
`;
  const cppRes = evaluateUserCode('cpp', validCpp, SUM_TESTS);
  assert.equal(cppRes.allPassed, true);

  const validC = `
int solve(int arr[], int n) {
    int total = 0;
    for (int i = 0; i < n; i++) {
        total += arr[i];
    }
    return total;
}
`;
  const cRes = evaluateUserCode('c', validC, SUM_TESTS);
  assert.equal(cRes.allPassed, true);

  const validPhp = `<?php
function solve($nums) {
    $total = 0;
    foreach ($nums as $x) {
        $total += $x;
    }
    return $total;
}
`;
  const phpRes = evaluateUserCode('php', validPhp, SUM_TESTS);
  assert.equal(phpRes.allPassed, true);
});

test('evaluateUserCode handles integer division in C/C++ and Python //', () => {
  const tests = [
    { args: [1234], expected: 10 },
    { args: [905], expected: 14 },
  ];
  const cppDigits = `
int solve(int n) {
    int s = 0;
    while (n > 0) {
        s += n % 10;
        n /= 10;
    }
    return s;
}
`;
  assert.equal(evaluateUserCode('cpp', cppDigits, tests).allPassed, true);

  const pyDigits = `
def solve(n):
    s = 0
    while n > 0:
        s += n % 10
        n //= 10
    return s
`;
  assert.equal(evaluateUserCode('python', pyDigits, tests).allPassed, true);
});
