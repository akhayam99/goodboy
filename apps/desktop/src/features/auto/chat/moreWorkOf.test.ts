// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import { aStep } from '../testing/traceFixtures';
import { moreWorkOf } from './moreWorkOf';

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

describe('moreWorkOf', () => {
  const first = aStep({ key: 'a', step: '1', at: 1_000 });

  it('says the work the Lead handed to an agent that ran before', () => {
    const next = continuedOf({ first, from: 'auto' });

    expect(moreWorkOf({ delegation: next, delegations: [first, next] })).toBe(
      'Make the notify-relay retry idempotent',
    );
  });

  it('says nothing for a first run or for words typed by the user', () => {
    const next = continuedOf({ first, from: 'user' });

    expect(moreWorkOf({ delegation: first, delegations: [first] })).toBeNull();
    expect(moreWorkOf({ delegation: next, delegations: [first, next] })).toBeNull();
  });

  it('says nothing when the attempt it continues failed on infrastructure', () => {
    const failed = {
      ...first,
      outcome: 'failed' as const,
      reason: 'model_not_available',
    };
    const next = { ...continuedOf({ first: failed, from: 'auto' }), retryOf: failed.id };

    expect(moreWorkOf({ delegation: next, delegations: [failed, next] })).toBeNull();
  });

  it('keeps the work for a failure that is not infrastructure', () => {
    const failed = {
      ...first,
      outcome: 'failed' as const,
      reason: 'no_closing_envelope',
    };
    const next = { ...continuedOf({ first: failed, from: 'auto' }), retryOf: failed.id };

    expect(moreWorkOf({ delegation: next, delegations: [failed, next] })).not.toBeNull();
  });
});
