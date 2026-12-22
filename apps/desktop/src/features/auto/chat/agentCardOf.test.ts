// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aDelegation } from '../testing/autoViewFixtures';
import { agentCardOf } from './agentCardOf';
import { delegationCardOf } from './delegationCardOf';

type ResultParams = {
  readonly envelope?: Record<string, unknown> | null;
  readonly files?: ReadonlyArray<string>;
  readonly preexisting?: ReadonlyArray<string>;
  readonly checks?: ReadonlyArray<Record<string, unknown>>;
  readonly checksRun?: Record<string, unknown>;
  readonly summary?: string;
};

const resultOf = ({
  envelope = null,
  files = [],
  preexisting = [],
  checks = [],
  checksRun,
  summary = 'Raised the retry limit in ledger-core. 14 passed.',
}: ResultParams = {}) => ({
  schemaVersion: 1,
  declared: {
    completion: 'done',
    summary,
    ...(envelope === null ? {} : { envelope }),
  },
  verified: {
    changedFiles: [
      ...files.map((path) => ({ path, ownership: 'attempt' })),
      ...preexisting.map((path) => ({ path, ownership: 'preexisting' })),
    ],
    checks,
    ...(checksRun === undefined ? {} : { checksRun }),
  },
  artifacts: [],
  openQuestions: [],
  reason: null,
});

const ENVELOPE = { verdict: 'ok', said: 'Retry limit 3 to 5.', needs: '', notes: [] };

type CardParams = ResultParams & {
  readonly outcome?: 'completed' | 'failed' | 'blocked' | 'stopped' | 'timed_out';
};

const cardOf = ({ outcome = 'completed', ...rest }: CardParams = {}) =>
  agentCardOf({
    card: delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: aDelegation({
        key: 'impl',
        role: 'implementer',
        state: 'settled',
        outcome,
        result: resultOf(rest),
      }),
      childAgent: null,
    }),
  });

describe('agentCardOf verdict', () => {
  it('reads ok from the envelope', () => {
    expect(cardOf({ envelope: ENVELOPE }).verdict).toEqual({ word: 'ok', tone: 'success' });
  });

  it('reads not ok from the envelope even when the agent finished', () => {
    const lines = cardOf({
      envelope: {
        verdict: 'not_ok',
        said: 'The fifth retry test fails.',
        needs: 'backoff.ts',
        notes: [],
      },
    });

    expect(lines.verdict).toEqual({ word: 'not ok', tone: 'danger' });
    expect(lines.said).toBe('The fifth retry test fails.');
    expect(lines.needs).toBe('backoff.ts');
  });

  it('reads blocked from the envelope', () => {
    const lines = cardOf({
      outcome: 'blocked',
      envelope: {
        verdict: 'blocked',
        said: 'The test database is down.',
        needs: 'start it',
        notes: [],
      },
    });

    expect(lines.verdict).toEqual({ word: 'blocked', tone: 'warning' });
  });

  it('turns an ok into not ok when the app saw the checks red', () => {
    const result = resultOf({ envelope: ENVELOPE });
    const delegation = aDelegation({
      key: 'impl',
      role: 'implementer',
      state: 'settled',
      outcome: 'completed',
      result: {
        ...result,
        verified: { ...result.verified, checksRun: { verdict: 'red', reason: null, commit: null } },
      },
    });

    const lines = agentCardOf({
      card: delegationCardOf({
        isReplaced: false,
        isLeadActive: false,
        delegation,
        childAgent: null,
      }),
    });

    expect(lines.verdict?.word).toBe('not ok');
  });

  it('falls back to the outcome when the envelope has no verdict', () => {
    const lines = cardOf({
      outcome: 'failed',
      envelope: { verdict: null, said: 'It stopped early.', needs: '', notes: [] },
    });

    expect(lines.verdict?.word).toBe('not ok');
  });

  it('gives a stopped agent no verdict', () => {
    expect(cardOf({ outcome: 'stopped', envelope: ENVELOPE }).verdict).toBeNull();
  });

  it('keeps today card text and no verdict when the envelope is missing', () => {
    const lines = cardOf({ summary: 'Retry keys are built once per credit.' });

    expect(lines.verdict).toBeNull();
    expect(lines.said).toBe('Retry keys are built once per credit.');
    expect(lines.needs).toBeNull();
  });

  it('keeps today card text for a malformed envelope', () => {
    const lines = cardOf({
      envelope: { verdict: 'fine', said: 3, needs: '', notes: 'x' },
      summary: 'Retry keys are built once per credit.',
    });

    expect(lines.verdict).toBeNull();
    expect(lines.said).toBe('Retry keys are built once per credit.');
  });

  it('gives no verdict when the envelope has no verdict key, as the Lead reads it', () => {
    const lines = cardOf({ envelope: { said: 'Retry limit 3 to 5.', needs: '', notes: [] } });

    expect(lines.verdict).toBeNull();
    expect(lines.said).toBe('Raised the retry limit in ledger-core. 14 passed.');
  });

  it('hides what an ok agent needs', () => {
    const lines = cardOf({ envelope: { ...ENVELOPE, needs: 'nothing really' } });

    expect(lines.needs).toBeNull();
  });
});

describe('agentCardOf facts', () => {
  it('counts the changed files and keeps their paths for Changes', () => {
    const lines = cardOf({
      envelope: ENVELOPE,
      files: ['src/retry/policy.ts', 'src/retry/policy.test.ts'],
    });

    expect(lines.changedText).toBe('2 files');
    expect(lines.changedPaths).toEqual(['src/retry/policy.ts', 'src/retry/policy.test.ts']);
  });

  it('adds the line counts when the app stored them', () => {
    const result = resultOf({ envelope: ENVELOPE, files: ['src/retry/policy.ts'] });
    const delegation = aDelegation({
      key: 'impl',
      role: 'implementer',
      state: 'settled',
      outcome: 'completed',
      result: {
        ...result,
        verified: { ...result.verified, changedTotals: { files: 1, added: 25, removed: 1 } },
      },
    });

    const lines = agentCardOf({
      card: delegationCardOf({
        isReplaced: false,
        isLeadActive: false,
        delegation,
        childAgent: null,
      }),
    });

    expect(lines.changedText).toBe('1 file +25 -1');
  });

  it('counts only its own files in a dirty worktree and keeps the totals', () => {
    const result = resultOf({
      envelope: ENVELOPE,
      files: ['src/retry/policy.ts'],
      preexisting: ['README.md', 'notes.txt'],
    });
    const delegation = aDelegation({
      key: 'impl',
      role: 'implementer',
      state: 'settled',
      outcome: 'completed',
      result: {
        ...result,
        verified: { ...result.verified, changedTotals: { files: 1, added: 4, removed: 2 } },
      },
    });

    const lines = agentCardOf({
      card: delegationCardOf({
        isReplaced: false,
        isLeadActive: false,
        delegation,
        childAgent: null,
      }),
    });

    expect(lines.changedText).toBe('1 file +4 -2');
    expect(lines.changedPaths).toEqual(['src/retry/policy.ts']);
  });

  it('drops the line counts when they cover another set of files', () => {
    const result = resultOf({
      envelope: ENVELOPE,
      files: ['src/retry/policy.ts', 'src/retry/policy.test.ts'],
    });
    const delegation = aDelegation({
      key: 'impl',
      role: 'implementer',
      state: 'settled',
      outcome: 'completed',
      result: {
        ...result,
        verified: { ...result.verified, changedTotals: { files: 1, added: 4, removed: 2 } },
      },
    });

    const lines = agentCardOf({
      card: delegationCardOf({
        isReplaced: false,
        isLeadActive: false,
        delegation,
        childAgent: null,
      }),
    });

    expect(lines.changedText).toBe('2 files');
  });

  it('gives a reviewer after left over work no count and no files', () => {
    const lines = cardOf({ envelope: ENVELOPE, preexisting: ['src/retry/policy.ts', 'README.md'] });

    expect(lines.changedText).toBeNull();
    expect(lines.changedPaths).toEqual([]);
  });

  it('says nothing changed when no file moved', () => {
    const lines = cardOf({ envelope: ENVELOPE });

    expect(lines.changedText).toBeNull();
    expect(lines.changedPaths).toEqual([]);
  });

  it('says the agent said it when only the agent claimed the check', () => {
    const lines = cardOf({
      envelope: ENVELOPE,
      checks: [{ name: 'test', status: 'pass', source: 'child_claim' }],
    });

    expect(lines.checksText).toBe('Agent said: test passed');
  });

  it('says the app ran the check when the harness did', () => {
    const lines = cardOf({
      envelope: ENVELOPE,
      checks: [{ name: 'lint', status: 'fail', source: 'harness' }],
    });

    expect(lines.checksText).toBe('App ran: lint failed');
  });

  it('says nothing about checks when no script is ticked, and Not checked without App ran when one could not run', () => {
    expect(
      cardOf({
        envelope: ENVELOPE,
        checksRun: { verdict: 'not_checked', reason: 'none_ticked', commit: 'abc123' },
      }).checksText,
    ).toBeNull();
    expect(
      cardOf({
        envelope: ENVELOPE,
        checksRun: { verdict: 'not_checked', reason: 'timed_out', commit: 'abc123' },
      }).checksText,
    ).toBe('Not checked: timed out');
    expect(
      cardOf({
        envelope: ENVELOPE,
        checks: [{ name: 'lint', status: 'pass', source: 'harness' }],
        checksRun: { verdict: 'green', reason: null, commit: 'abc123' },
      }).checksText,
    ).toBe('App ran: Checks green: lint');
  });

  it('has nothing for a child that has not ended', () => {
    const card = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: aDelegation({ key: 'impl', role: 'implementer', state: 'running' }),
      childAgent: null,
    });

    expect(agentCardOf({ card })).toMatchObject({
      verdict: null,
      said: null,
      needs: null,
      changedText: null,
      checksText: null,
    });
  });
});
