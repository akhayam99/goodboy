// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { childAskVerdictOf } from '@goodboy/core/auto';
import { denialReasonOf } from './denialReasonOf';

const ROOT = '/work/payments-api';

const ASKS = [
  ['a read outside the projects', 'Read', { file_path: '/work/ledger-core/src/total.ts' }],
  ['a command its role may run', 'Bash', { command: 'git status' }],
  ['a read of pull requests', 'Bash', { command: 'gh api graphql -f query=reviews' }],
] as const;

describe('denialReasonOf', () => {
  it.each(ASKS)('tells the person about %s, not the Lead', (_, toolName, input) => {
    const verdict = childAskVerdictOf({
      job: 'scout',
      toolName,
      input,
      mountRoots: [ROOT],
      isWindows: false,
    });
    if (verdict.kind === 'card') {
      throw new Error('this ask has no reason of its own');
    }
    expect(verdict.fact).toContain('Continue the agent');

    const words = denialReasonOf({ reason: verdict.fact });

    expect(words).toMatch(/wasn.t (?:run|read)\. .*\btell the Lead\b/i);
    expect(words).not.toMatch(/Continue the agent|grants|mounts/);
  });

  it('keeps a reason a person wrote', () => {
    expect(denialReasonOf({ reason: 'Not on the live ledger' })).toBe('Not on the live ledger');
  });
});
