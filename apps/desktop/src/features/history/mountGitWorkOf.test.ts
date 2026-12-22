import { describe, expect, it } from 'vitest';
import { A_REBASE_AGENT_ID, aRebaseRun } from './testing/aRebaseRun';
import { mountGitWorkOf } from './mountGitWorkOf';
import { rebaseJobOf } from './rebaseJob';
import type { HistoryRun } from '../../store/slices/history/types';

type WorkParams = {
  readonly run: HistoryRun;
  readonly now: number;
};

const workOf = ({ run, now }: WorkParams) => {
  const job = rebaseJobOf({
    run,
    projectName: 'payments-api',
    baseBranch: 'main',
    commitCount: run.commitCount,
    dirtyCount: null,
  });
  return job === null ? null : mountGitWorkOf({ job, run, now });
};

describe('mountGitWorkOf', () => {
  it('says the word of the run and keeps the seconds back for the first three', () => {
    const run = aRebaseRun({ phase: 'predicting', startedAt: 10_000 });

    expect(workOf({ run, now: 12_000 })).toMatchObject({
      word: 'Checking',
      step: null,
      seconds: null,
      label: 'Checking',
    });
  });

  it('adds the step and the seconds once the wait is long enough to count', () => {
    const run = aRebaseRun({
      phase: 'trying',
      commitCount: 5,
      startedAt: 10_000,
      progress: { stage: 'step', index: 2, total: 5, sha: 'a1' },
    });

    expect(workOf({ run, now: 18_500 })).toMatchObject({
      word: 'Replaying',
      step: '2 of 5',
      seconds: 8,
      label: 'Replaying 2 of 5 · 8s',
    });
  });

  it('is nothing once the run stopped or finished', () => {
    expect(workOf({ run: aRebaseRun({ phase: 'applied' }), now: 0 })).toBeNull();
    expect(
      workOf({
        run: aRebaseRun({
          phase: 'stopped',
          stop: { reason: 'failed', message: 'nope', files: [], sha: null },
        }),
        now: 0,
      }),
    ).toBeNull();
  });

  it('can be stopped only while an agent holds it', () => {
    const merging = aRebaseRun({ phase: 'rewriting', agentId: A_REBASE_AGENT_ID });
    const replaying = aRebaseRun({ phase: 'trying', commitCount: 3 });

    expect(workOf({ run: merging, now: 0 })?.canStop).toBe(true);
    expect(workOf({ run: replaying, now: 0 })?.canStop).toBe(false);
  });
});
