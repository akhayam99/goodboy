import { describe, expect, it } from 'vitest';
import { agentRowFactLinesOf } from './agentRowFactLinesOf';
import { aDelegation } from '../testing/autoViewFixtures';

const RESULT = {
  verified: {
    changedFiles: [],
    changedTotals: { files: 4, added: 30, removed: 2 },
    checks: [],
    checksRun: { verdict: 'green', reason: null, commit: 'a1b2c3d' },
    publish: { mode: 'push', state: 'pushed', branch: 'fix/pay-142', sha: 'a1b2c3d' },
    pullRequest: {
      state: 'opened',
      mountId: 'payments-api',
      grantId: null,
      textVersion: 'v1',
      title: 'Keep survey answers',
      body: null,
      number: 214,
      url: null,
      message: null,
      startedAt: null,
    },
  },
};

describe('agentRowFactLinesOf', () => {
  it('prints start, commit, push and pull request with no Lead turn', () => {
    const delegation = aDelegation({
      key: 'one',
      role: 'implementer',
      state: 'settled',
      outcome: 'completed',
      result: RESULT,
    });

    expect(agentRowFactLinesOf({ delegation, state: 'done' })).toEqual([
      'Started on payments-api',
      'Committed 4 files',
      'Pushed the branch',
      'Opened pull request #214',
    ]);
  });

  it('prints nothing for a job that has not started', () => {
    const delegation = aDelegation({ key: 'two', role: 'implementer', state: 'accepted' });

    expect(agentRowFactLinesOf({ delegation, state: 'queued' })).toEqual([]);
  });

  it('prints only the start while the job runs', () => {
    const delegation = aDelegation({ key: 'three', role: 'implementer', state: 'running' });

    expect(agentRowFactLinesOf({ delegation, state: 'running' })).toEqual([
      'Started on payments-api',
    ]);
  });
});
