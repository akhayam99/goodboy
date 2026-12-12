import { describe, expect, it } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import { aDelegation } from '../testing/autoViewFixtures';
import { agentRailsOf } from './agentRailsOf';

type Params = {
  readonly key: string;
  readonly retryOf?: AutoDelegation['id'];
};

const delegationOf = ({ key, retryOf }: Params): AutoDelegation => {
  const base = aDelegation({ key, role: 'implementer', state: 'running' });
  return retryOf === undefined ? base : { ...base, retryOf };
};

describe('agentRailsOf', () => {
  it('joins no agents that are unrelated', () => {
    const rails = agentRailsOf({
      delegations: [delegationOf({ key: 'a' }), delegationOf({ key: 'b' })],
    });

    expect(rails).toEqual(['only', 'only']);
  });

  it('joins an agent to the one it retries, first to last', () => {
    const first = delegationOf({ key: 'a' });
    const second = delegationOf({ key: 'b', retryOf: first.id });
    const third = delegationOf({ key: 'c', retryOf: second.id });

    expect(agentRailsOf({ delegations: [first, second, third] })).toEqual([
      'first',
      'middle',
      'last',
    ]);
  });

  it('leaves an unrelated agent out of a chain beside it', () => {
    const first = delegationOf({ key: 'a' });
    const second = delegationOf({ key: 'b', retryOf: first.id });
    const alone = delegationOf({ key: 'c' });

    expect(agentRailsOf({ delegations: [first, second, alone] })).toEqual([
      'first',
      'last',
      'only',
    ]);
  });
});
