import { describe, expect, it } from 'vitest';
import { attributeChanges } from './attribution';
import { patchLineCountsOf } from './patchLineCounts';
import { buildDelegationResult } from './result';

const PATCH = [
  'diff --git a/src/retry/policy.ts b/src/retry/policy.ts',
  'index 1..2 100644',
  '--- a/src/retry/policy.ts',
  '+++ b/src/retry/policy.ts',
  '@@ -1,3 +1,4 @@',
  ' keep',
  '-export const MAX_RETRIES = 3;',
  '+export const MAX_RETRIES = 5;',
  '+export const BACKOFF = 2;',
  '--- a line that starts with dashes',
  'diff --git a/assets/logo.png b/assets/logo.png',
  'Binary files a/assets/logo.png and b/assets/logo.png differ',
  'diff --git a/src/retry/policy.test.ts b/src/retry/policy.test.ts',
  '--- a/src/retry/policy.test.ts',
  '+++ b/src/retry/policy.test.ts',
  '@@ -0,0 +1,2 @@',
  '+one',
  '+two',
].join('\n');

describe('the lines a patch adds and removes per path', () => {
  it('counts hunk lines and marks a binary file', () => {
    const counts = patchLineCountsOf({ patch: PATCH });
    expect(counts.get('src/retry/policy.ts')).toEqual({ added: 2, removed: 2, isBinary: false });
    expect(counts.get('assets/logo.png')).toEqual({ added: 0, removed: 0, isBinary: true });
    expect(counts.get('src/retry/policy.test.ts')).toEqual({
      added: 2,
      removed: 0,
      isBinary: false,
    });
  });

  it('reaches the changed files and their total, binary files counted as files only', () => {
    const snapshot = (hash: string) => ({
      head: 'a',
      isPartial: false,
      entries: [
        { path: 'src/retry/policy.ts', hash },
        { path: 'assets/logo.png', hash },
        { path: 'src/retry/policy.test.ts', hash },
      ],
    });
    const attributed = attributeChanges({
      baseline: snapshot('x'),
      result: snapshot('y'),
      isWriter: true,
      patch: PATCH,
    });
    const png = attributed.changedFiles.find((file) => file.path === 'assets/logo.png');
    expect(png).toEqual({ path: 'assets/logo.png', ownership: 'attempt' });
    const built = buildDelegationResult({
      delegationId: 'd',
      attemptId: 'a',
      treeId: 't',
      generation: 1,
      childAgentId: 'c',
      role: 'implementer',
      routing: { provider: 'anthropic', model: 'sonnet', effort: 'medium', reason: '' },
      exit: 'ok',
      isTimedOut: false,
      turns: 1,
      durationMs: 1,
      closing: null,
      summary: null,
      summarySource: 'child',
      changedFiles: attributed.changedFiles,
      checks: [],
      artifacts: [],
      artifactPersistence: 'not_applicable',
      isArtifactExpected: false,
      openQuestions: [],
      costUsd: null,
    });
    expect(built.verified.changedTotals).toEqual({ files: 3, added: 4, removed: 2 });
  });
});
