import { describe, expect, it } from 'vitest';
import { openPullRequestLineOf, type MountPullRequestFact } from './openPullRequestLine';

const fact = (overrides: Partial<MountPullRequestFact['pullRequest']>): MountPullRequestFact => ({
  mountId: 'mount-payments-api',
  mountName: 'payments-api',
  pullRequest: {
    number: 421,
    url: 'https://github.com/northwind/payments-api/pull/421',
    state: 'open',
    checks: 'pending',
    ...overrides,
  },
});

describe('the pull request line of a delivery', () => {
  it('names the number, state and checks of an open pull request', () => {
    const line = openPullRequestLineOf({ facts: [fact({})] });
    expect(line).toContain('mount-payments-api (payments-api): #421 open, checks pending');
    expect(line).toContain('https://github.com/northwind/payments-api/pull/421');
  });

  it('says the checks are unknown when the app does not know them', () => {
    expect(openPullRequestLineOf({ facts: [fact({ checks: null })] })).toContain(
      '#421 open, checks unknown',
    );
  });

  it('writes nothing for a merged or closed pull request or no pull request', () => {
    expect(
      openPullRequestLineOf({ facts: [fact({ state: 'merged' }), fact({ state: 'closed' })] }),
    ).toBe('');
    expect(openPullRequestLineOf({ facts: [] })).toBe('');
  });
});
