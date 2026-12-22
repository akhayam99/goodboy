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

  it('says nothing when the attempt it continues failed on infrastructure', () => {
    const failed = {
      ...first,
      state: 'settled' as const,
      outcome: 'failed' as const,
      reason: 'model_not_available',
    };
    const next = { ...continuedOf({ first: failed, from: 'auto' }), retryOf: failed.id };

    expect(sentWorkOf({ view: aView({ delegations: [failed, next] }), agents })).toEqual([]);
  });

  it('keeps the line for a failure that is not infrastructure, with no code in it', () => {
    const failed = {
      ...first,
      state: 'settled' as const,
      outcome: 'failed' as const,
      reason: 'no_closing_envelope',
    };
    const next = {
      ...continuedOf({ first: failed, from: 'auto' }),
      retryOf: failed.id,
      request: {
        task: 'x',
        continueWith: { from: 'auto', text: 'Run it again (model_not_available) on ledger-core' },
      },
    };
    const [work] = sentWorkOf({ view: aView({ delegations: [failed, next] }), agents });

    expect(work?.task).toBe('Run it again on ledger-core');
  });
});
