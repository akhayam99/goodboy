// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import type { Agent } from '@goodboy/types';
import { aView } from '../testing/autoViewFixtures';
import { aStep } from '../testing/traceFixtures';
import { sentWorkOf } from './sentWorkOf';

type ContinueParams = {
  readonly first: AutoDelegation;
  readonly from: string;
};

const continuedOf = ({ first, from }: ContinueParams): AutoDelegation => {
  const next = aStep({ key: 'b', step: '2', at: 2_000, state: 'running' });
  return {
    ...next,
    childAgentId: first.childAgentId,
    request: {
      ...next.request,
      continueWith: { from, text: 'Make the notify-relay retry idempotent' },
    },
  };
};

describe('sentWorkOf', () => {
  const first = aStep({ key: 'a', step: '1', at: 1_000 });
  const agents: ReadonlyArray<Agent> = [];

  it('says one line for work the Lead handed to an agent', () => {
    const view = aView({ delegations: [first, continuedOf({ first, from: 'auto' })] });

    expect(sentWorkOf({ view, agents })).toMatchObject([
      { name: 'Implementer', task: 'Make the notify-relay retry idempotent', beforeMs: 2_000 },
    ]);
  });

  it('says nothing for a first run, for words typed by the user, or for old data with no stored fact', () => {
    expect(sentWorkOf({ view: aView({ delegations: [first] }), agents })).toEqual([]);
    expect(
      sentWorkOf({
        view: aView({ delegations: [first, continuedOf({ first, from: 'user' })] }),
        agents,
      }),
    ).toEqual([]);
    expect(
      sentWorkOf({
        view: aView({
          delegations: [first, aStep({ key: 'c', step: '2', at: 2_000, state: 'running' })],
        }),
        agents,
      }),
    ).toEqual([]);
  });
});
