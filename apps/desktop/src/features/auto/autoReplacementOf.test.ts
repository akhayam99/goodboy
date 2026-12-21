// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import { brandId, type AutoDelegationId } from '@goodboy/types';
import { aDelegation } from './testing/autoViewFixtures';
import { autoReplacementOf } from './autoReplacementOf';

const retryOf = ({
  origin,
  delegation,
}: {
  origin: AutoDelegation;
  delegation: AutoDelegation;
}) => ({
  ...delegation,
  retryOf: brandId<AutoDelegationId>({ value: origin.id }),
});

describe('autoReplacementOf', () => {
  it('names the agent of the retry that replaced a failed one', () => {
    const failed = aDelegation({
      key: 'first',
      role: 'debugger',
      state: 'settled',
      outcome: 'failed',
    });
    const retry = retryOf({
      origin: failed,
      delegation: aDelegation({ key: 'second', role: 'debugger', state: 'running' }),
    });

    expect(autoReplacementOf({ delegation: failed, delegations: [failed, retry] })).toBe(
      retry.childAgentId,
    );
  });

  it('skips a retry the user declined and names the one after it', () => {
    const failed = aDelegation({
      key: 'first',
      role: 'debugger',
      state: 'settled',
      outcome: 'failed',
    });
    const declined = {
      ...retryOf({
        origin: failed,
        delegation: aDelegation({ key: 'second', role: 'debugger', state: 'running' }),
      }),
      state: 'settled' as const,
      outcome: 'stopped' as const,
      reason: 'declined',
      createdAt: 2_000,
    };
    const real = {
      ...retryOf({
        origin: failed,
        delegation: aDelegation({ key: 'third', role: 'debugger', state: 'running' }),
      }),
      createdAt: 3_000,
    };

    expect(autoReplacementOf({ delegation: failed, delegations: [failed, declined, real] })).toBe(
      real.childAgentId,
    );
    expect(autoReplacementOf({ delegation: failed, delegations: [failed, declined] })).toBeNull();
  });
});
