import { describe, expect, it } from 'vitest';
import { aDelegation, aView } from './testing/autoViewFixtures';
import { leadAgentCountLineOf } from './leadAgentCountLineOf';

describe('leadAgentCountLineOf', () => {
  it('says 0 agents for a Lead with no delegation', () => {
    expect(leadAgentCountLineOf({ view: aView({ delegations: [] }) })).toBe('0 agents');
  });

  it('counts one agent in the singular', () => {
    const view = aView({
      delegations: [aDelegation({ key: 'a', role: 'scout', state: 'settled' })],
    });
    expect(leadAgentCountLineOf({ view })).toBe('1 agent');
  });

  it('says how many of the agents run while only some do', () => {
    const view = aView({
      delegations: [
        aDelegation({ key: 'a', role: 'scout', state: 'settled', outcome: 'completed' }),
        aDelegation({ key: 'b', role: 'implementer', state: 'running' }),
        aDelegation({ key: 'c', role: 'tester', state: 'settled', outcome: 'completed' }),
      ],
    });
    expect(leadAgentCountLineOf({ view })).toBe('1 of 3 agents');
  });

  it('counts a starting agent as running', () => {
    const view = aView({
      delegations: [
        aDelegation({ key: 'a', role: 'scout', state: 'settled', outcome: 'completed' }),
        aDelegation({ key: 'b', role: 'implementer', state: 'starting' }),
      ],
    });
    expect(leadAgentCountLineOf({ view })).toBe('1 of 2 agents');
  });

  it('counts a retried task once', () => {
    const first = aDelegation({ key: 'a', role: 'scout', state: 'settled', outcome: 'failed' });
    const retry = {
      ...aDelegation({ key: 'b', role: 'scout', state: 'settled', outcome: 'completed' }),
      retryOf: first.id,
    };
    expect(leadAgentCountLineOf({ view: aView({ delegations: [first, retry] }) })).toBe('1 agent');
  });
});
