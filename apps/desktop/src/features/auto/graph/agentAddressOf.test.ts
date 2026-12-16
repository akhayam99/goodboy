import { describe, expect, it } from 'vitest';
import { brandId, type AgentId } from '@goodboy/types';
import { AT, gAgent, gDelegation, gResult, gView, graphOf } from '../testing/runGraphFixtures';
import { agentAddressOf } from './agentAddressOf';

const graph = graphOf({
  view: gView({
    delegations: [
      gDelegation({ key: 'a', role: 'implementer', at: AT + 1, runId: 'run-1' }),
      gDelegation({ key: 'b', role: 'reviewer', at: AT + 2, runId: 'run-2' }),
    ],
    results: [gResult({ runId: 'run-2', key: 'a' })],
  }),
  agents: [gAgent({ key: 'a' }), gAgent({ key: 'b' })],
});

const idOf = (key: string): AgentId => brandId<AgentId>({ value: `agent-${key}` });

describe('agentAddressOf', () => {
  it('reads the role noun and the graph number as one label', () => {
    expect(agentAddressOf({ graph, agentId: idOf('a') })?.label).toBe('Implementer 1');
    expect(agentAddressOf({ graph, agentId: idOf('b') })?.label).toBe('Reviewer 1.1');
  });

  it('returns the row key of the agent so a link can open its story', () => {
    expect(agentAddressOf({ graph, agentId: idOf('b') })?.rowKey).toBe('delegation:delegation-b');
  });

  it('returns null for an agent the graph does not hold', () => {
    expect(agentAddressOf({ graph, agentId: idOf('gone') })).toBeNull();
  });
});
