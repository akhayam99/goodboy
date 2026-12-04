import { describe, expect, it } from 'vitest';
import { changedLinesOfPatch } from './patchLineCount';

const PATCH = [
  'diff --git a/src/retry/policy.ts b/src/retry/policy.ts',
  'index 1111111..2222222 100644',
  '--- a/src/retry/policy.ts',
  '+++ b/src/retry/policy.ts',
  '@@ -1,4 +1,5 @@',
  ' const RETRY_CAP = 3;',
  '-const BACKOFF = 100;',
  '+const BACKOFF = 250;',
  '+const JITTER = 20;',
  ' export const cap = RETRY_CAP;',
  'diff --git a/src/retry/notes.md b/src/retry/notes.md',
  '--- a/src/retry/notes.md',
  '+++ b/src/retry/notes.md',
  '@@ -1 +1 @@',
  '--- an old rule',
  '+++ a new rule',
].join('\n');

describe('the changed lines of a patch', () => {
  it('counts added and removed lines inside hunks and no header', () => {
    expect(changedLinesOfPatch({ patch: PATCH })).toBe(5);
  });

  it('counts a removed or added line that looks like a header once inside a hunk', () => {
    expect(changedLinesOfPatch({ patch: PATCH.split('\n').slice(10).join('\n') })).toBe(2);
  });

  it('is zero for an empty patch', () => {
    expect(changedLinesOfPatch({ patch: '' })).toBe(0);
  });
});
