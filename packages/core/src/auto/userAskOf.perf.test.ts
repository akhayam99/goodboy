import { describe, expect, it } from 'vitest';
import { isModelNamedIn, isPullNamedIn, isReviewAskedIn } from './userAskOf';

const BUDGET_MS = 1000;

describe('what the user asked for on hostile input', () => {
  it('reads a long run of slashes inside the budget', () => {
    const text = `${'/'.repeat(200_000)}pull${'/'.repeat(200_000)}x ${'#'.repeat(50_000)}`;
    const started = performance.now();

    isPullNamedIn({ text });
    isReviewAskedIn({ text });
    isModelNamedIn({ text, model: 'Fable 5.2' });

    expect(performance.now() - started).toBeLessThan(BUDGET_MS);
  });
});
