import { describe, expect, it } from 'vitest';
import type { RunGraphRow, RunGraphStateKey } from '../../../../auto/graph/runGraphTypes';
import { rowKindOf } from './rowKindOf';
import { rowToneOf } from './rowToneOf';

const EXPECTED = {
  done: 'success',
  running: 'info',
  needs_you: 'warning',
  needs_approval: 'warning',
  blocked: 'warning',
  refused: 'danger',
  failed: 'danger',
  timed_out: 'danger',
  stopped: 'danger',
  skipped: 'neutral',
  queued: 'neutral',
} as const satisfies Readonly<Record<RunGraphStateKey, string>>;

const STORY: RunGraphRow['story'] = {
  firstLine: null,
  verdict: null,
  made: {
    changedFileCount: 0,
    changedTotals: null,
    isPushed: false,
    pullRequest: null,
    reportCount: 0,
    questionCount: 0,
  },
  startedBy: {
    source: 'lead',
    runId: null,
    atMs: 0,
    readResultNumbers: [],
    parentNumber: null,
    replacesNumber: null,
    isAfterMessage: false,
  },
  provider: null,
  model: null,
  effort: null,
  spendUsd: null,
  tries: [],
};

const STATE_KEYS = Object.keys(EXPECTED).filter((key): key is RunGraphStateKey => key in EXPECTED);

describe('rowToneOf', () => {
  it.each(STATE_KEYS)('gives %s its one colour', (stateKey) => {
    expect(rowToneOf({ row: { stateKey, story: STORY } })).toBe(EXPECTED[stateKey]);
  });

  it('never leaves a verdict of not ok under green', () => {
    expect(rowToneOf({ row: { stateKey: 'done', story: { ...STORY, verdict: 'not_ok' } } })).toBe(
      'danger',
    );
  });
});

describe('rowKindOf', () => {
  it('keeps the kind of an old agent and falls back to the generalist', () => {
    expect(rowKindOf({ role: 'reviewer' })).toBe('reviewer');
    expect(rowKindOf({ role: 'debugger' })).toBe('debugger');
    expect(rowKindOf({ role: 'a role of last year' })).toBe('generic');
    expect(rowKindOf({ role: 'constructor' })).toBe('generic');
  });
});
