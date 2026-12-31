import { describe, expect, it } from 'vitest';
import { aDelegation } from '../testing/autoViewFixtures';
import { agentRowFactLinesOf } from './agentRowFactLinesOf';

const PULL_REQUEST = {
  state: 'opened',
  mountId: 'payments-api',
  grantId: null,
  textVersion: 'v1',
  title: 'Credit every event once',
  body: null,
  number: 214,
  url: null,
  message: null,
  startedAt: null,
};

type FactsParams = {
  readonly verified: Readonly<Record<string, unknown>>;
};

const factsOf = ({ verified }: FactsParams) =>
  agentRowFactLinesOf({
    delegation: aDelegation({
      key: 'one',
      role: 'implementer',
      state: 'settled',
      outcome: 'completed',
      result: { verified: { changedFiles: [], checks: [], ...verified } },
    }),
  });

const PUSHED = { mode: 'push', state: 'pushed', branch: 'hl/credit-once', sha: 'a1b2c3d' };

describe('agentRowFactLinesOf', () => {
  it('leaves the project, the commit and green checks to the page of the agent', () => {
    const checksRun = { verdict: 'green', reason: null, commit: 'a1b2c3d' };

    expect(factsOf({ verified: { changedTotals: { files: 4 }, checksRun } })).toEqual([]);
  });

  it('says that the list of changes could not be saved, never that nothing changed', () => {
    expect(factsOf({ verified: { isChangeListUnsaved: true } })).toEqual([
      "The list of changes couldn't be saved",
    ]);
  });

  it('says a push the agent made by itself', () => {
    expect(factsOf({ verified: { publish: PUSHED } })).toEqual(['Pushed']);
  });

  it('leaves a push you confirmed to its own line', () => {
    expect(factsOf({ verified: { publish: { ...PUSHED, isConfirmed: true } } })).toEqual([]);
  });

  it('says the pull request alone when there is one', () => {
    expect(factsOf({ verified: { publish: PUSHED, pullRequest: PULL_REQUEST } })).toEqual([
      'Opened #214',
    ]);
  });
});
