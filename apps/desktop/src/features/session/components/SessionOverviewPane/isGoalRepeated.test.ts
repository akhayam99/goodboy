// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isGoalRepeated } from './isGoalRepeated';

describe('isGoalRepeated', () => {
  it('is true for the title said with other endings', () => {
    expect(
      isGoalRepeated({
        goal: 'Stop retried webhooks posting a second credit',
        said: ['Retried webhooks post a second credit'],
      }),
    ).toBe(true);
  });

  it('is false for a goal that says more than the title', () => {
    expect(
      isGoalRepeated({
        goal: 'Add per-tenant payout limits to payments-api and show them in the settlement view.',
        said: ['Per-tenant limits on payouts'],
      }),
    ).toBe(false);
  });

  it('is false when the goal has no word to compare', () => {
    expect(isGoalRepeated({ goal: 'Fix CI', said: ['Fix CI now'] })).toBe(false);
  });
});
