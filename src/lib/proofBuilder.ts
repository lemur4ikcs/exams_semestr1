export interface ProofEvaluation {
  isComplete: boolean;
  allCorrect: boolean;
  correctPositions: boolean[];
  correctCount: number;
}

export function shuffleProofIndices(
  length: number,
  random: () => number = Math.random,
): number[] {
  const arr = Array.from({ length: Math.max(0, length) }, (_, i) => i);
  if (arr.length <= 1) return arr;
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const isIdentity = arr.every((v, i) => v === i);
  if (isIdentity) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

export function evaluateProofOrder(
  placedIndices: readonly number[],
  totalSteps: number,
): ProofEvaluation {
  const safeTotal = Math.max(0, totalSteps);
  const correctPositions = placedIndices.map((stepIdx, pos) => stepIdx === pos);
  const correctCount = correctPositions.filter(Boolean).length;
  const isComplete = placedIndices.length === safeTotal;
  const allCorrect = isComplete && correctCount === safeTotal;
  return { isComplete, allCorrect, correctPositions, correctCount };
}

export function getNextHintStep(
  placedIndices: readonly number[],
  totalSteps: number,
): number | null {
  if (totalSteps <= 0) return null;
  for (let i = 0; i < totalSteps; i++) {
    if (placedIndices[i] !== i) return i;
  }
  return null;
}
