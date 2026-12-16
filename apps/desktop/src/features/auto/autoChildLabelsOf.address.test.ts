import { describe, expect, it } from 'vitest';
import { brandId, type AgentId } from '@goodboy/types';
import { agentAddressOf } from './graph/agentAddressOf';
import { AT, gAgent, gDelegation, gResult, gView, graphOf } from './testing/runGraphFixtures';
import { autoChildLabelsOf } from './autoChildLabelsOf';

const view = gView({
  delegations: [
    gDelegation({ key: 'a', role: 'implementer', at: AT + 1, runId: 'run-1' }),
    gDelegation({ key: 'b', role: 'implementer', at: AT + 2, runId: 'run-1' }),
    gDelegation({ key: 'c', role: 'implementer', at: AT + 3, runId: 'run-2' }),
  ],
  results: [gResult({ runId: 'run-2', key: 'a' })],
});

const agentOf = (key: string): AgentId => brandId<AgentId>({ value: `agent-${key}` });

describe('the Lead prompt labels and the run graph address', () => {
  it('keeps the role ordinal in the Lead prompt while the graph says 1.1', () => {
    const labels = autoChildLabelsOf({
      delegations: view.delegations.map((delegation) => ({ ...delegation, request: {} })),
    });
    const graph = graphOf({
      view,
      agents: [gAgent({ key: 'a' }), gAgent({ key: 'b' }), gAgent({ key: 'c' })],
    });

    expect(['a', 'b', 'c'].map((key) => labels.get(agentOf(key)))).toEqual([
      'Implementer 1',
      'Implementer 2',
      'Implementer 3',
    ]);
    expect(
      ['a', 'b', 'c'].map((key) => agentAddressOf({ graph, agentId: agentOf(key) })?.label),
    ).toEqual(['Implementer 1', 'Implementer 2', 'Implementer 1.1']);
  });
});
