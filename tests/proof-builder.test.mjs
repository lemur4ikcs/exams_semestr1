import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateProofOrder,
  getNextHintStep,
  shuffleProofIndices,
} from '../src/lib/proofBuilder.ts';

test('shuffleProofIndices returns a non-identity permutation for length >= 2', () => {
  for (let len = 2; len <= 8; len++) {
    // Always returns 0 -> forces identity permutation if not corrected
    const shuffled = shuffleProofIndices(len, () => 0.9999);
    assert.equal(shuffled.length, len);
    assert.deepEqual([...shuffled].sort((a, b) => a - b), Array.from({ length: len }, (_, i) => i));
    assert.notDeepEqual(shuffled, Array.from({ length: len }, (_, i) => i));
  }
  assert.deepEqual(shuffleProofIndices(1), [0]);
  assert.deepEqual(shuffleProofIndices(0), []);
});

test('evaluateProofOrder checks completeness and per-slot correctness', () => {
  assert.deepEqual(evaluateProofOrder([0, 2, 1], 3), {
    isComplete: true,
    allCorrect: false,
    correctPositions: [true, false, false],
    correctCount: 1,
  });
  assert.deepEqual(evaluateProofOrder([0, 1, 2], 3), {
    isComplete: true,
    allCorrect: true,
    correctPositions: [true, true, true],
    correctCount: 3,
  });
  assert.deepEqual(evaluateProofOrder([0, 1], 3), {
    isComplete: false,
    allCorrect: false,
    correctPositions: [true, true],
    correctCount: 2,
  });
});

test('getNextHintStep returns the first misplaced or missing step index', () => {
  assert.equal(getNextHintStep([], 4), 0);
  assert.equal(getNextHintStep([0, 1], 4), 2);
  assert.equal(getNextHintStep([0, 2, 1], 4), 1);
  assert.equal(getNextHintStep([0, 1, 2, 3], 4), null);
});
