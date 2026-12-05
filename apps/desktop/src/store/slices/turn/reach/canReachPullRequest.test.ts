import { describe, expect, it } from 'vitest';
import { canReachPullRequest } from './canReachPullRequest';

describe('canReachPullRequest', () => {
  it.each([
    ['Add the ledger export to Harborline and open a pull request', ''],
    ['Fix the notify-relay retry', 'then raise a PR for it'],
    ['', 'Open a merge request for payments-api'],
    ['Ship the Northwind fix. Open the pull-request when green.', ''],
  ])('reaches when the words ask for it: %s / %s', (goal, content) => {
    expect(canReachPullRequest({ goal, content })).toBe(true);
  });

  it.each([
    ['Fix the notify-relay retry', 'go'],
    ['Explain how the ledger-core export works', 'what does the prompt say'],
    ['Fix the bug. Do not open a pull request.', ''],
    ['Refactor Cascadia without a PR', 'never open a pull request'],
    ['', ''],
  ])('stays on its own branch otherwise: %s / %s', (goal, content) => {
    expect(canReachPullRequest({ goal, content })).toBe(false);
  });
});
