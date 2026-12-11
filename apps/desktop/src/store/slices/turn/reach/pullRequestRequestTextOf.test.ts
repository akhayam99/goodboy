import { describe, expect, it } from 'vitest';
import { pullRequestRequestTextOf } from './pullRequestRequestTextOf';

describe('pullRequestRequestTextOf', () => {
  it('picks the latest message that asks for or refuses a pull request', () => {
    expect(
      pullRequestRequestTextOf({
        texts: ['Open a PR for payments-api', 'looks good', 'Is the PR ready?'],
      }),
    ).toBe('Open a PR for payments-api');
    expect(
      pullRequestRequestTextOf({ texts: ['Open a PR for payments-api', 'No PR for now'] }),
    ).toBe('No PR for now');
  });

  it('is empty when no message names a pull request', () => {
    expect(pullRequestRequestTextOf({ texts: ['ship it', 'go on'] })).toBe('');
    expect(pullRequestRequestTextOf({ texts: [] })).toBe('');
  });
});
