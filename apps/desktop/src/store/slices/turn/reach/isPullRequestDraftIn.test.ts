import { describe, expect, it } from 'vitest';
import { isPullRequestDraftIn } from './isPullRequestDraftIn';

describe('isPullRequestDraftIn', () => {
  it.each([
    'Open a draft PR with TBD / WIP as the body',
    'open a draft pull request',
    'Apri una PR in bozza',
  ])('reads a draft request: %s', (text) => {
    expect(isPullRequestDraftIn({ text })).toBe(true);
  });

  it.each([
    'Open a PR for the ledger export',
    'Draft the notes for Harborline. Open a PR',
    "Don't open a draft PR",
    '',
  ])('does not read a draft otherwise: %s', (text) => {
    expect(isPullRequestDraftIn({ text })).toBe(false);
  });
});
