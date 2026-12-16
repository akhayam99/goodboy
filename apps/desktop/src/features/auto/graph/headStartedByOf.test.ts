import { describe, expect, it } from 'vitest';
import { AT, gAgent, gDelegation, gResult, gView, graphOf } from '../testing/runGraphFixtures';
import { headStartedByOf } from './headStartedByOf';

const graph = graphOf({
  view: gView({
    delegations: [
      gDelegation({ key: 'a', role: 'implementer', at: AT + 1, runId: 'run-1' }),
      gDelegation({ key: 'b', role: 'reviewer', at: AT + 2, runId: 'run-2' }),
      gDelegation({
        key: 'c',
        role: 'implementer',
        at: AT + 3,
        runId: 'run-2',
        replaces: 'delegation-a',
      }),
    ],
    results: [gResult({ runId: 'run-2', key: 'a' })],
  }),
  agents: [gAgent({ key: 'a' }), gAgent({ key: 'b' }), gAgent({ key: 'c' })],
});

const rowOfAgent = (key: string) => {
  const row = graph.rows.find((candidate) => candidate.agentId === `agent-${key}`);
  if (row === undefined) {
    throw new Error(`no row for ${key}`);
  }
  return row;
};

describe('headStartedByOf', () => {
  it('names the agent whose result the Lead read and keeps the Lead run', () => {
    const started = headStartedByOf({ row: rowOfAgent('b'), graph });

    expect(started?.text).toBe('after Implementer 1 reported');
    expect(started?.targetAgentId).toBe('agent-a');
    expect(started?.runId).toBe('run-2');
  });

  it('says which agent a replacement replaces', () => {
    const started = headStartedByOf({ row: rowOfAgent('c'), graph });

    expect(started?.text).toContain('replaces Implementer 1');
  });

  it('says an agent a message woke the Lead for came from the message and links to no agent', () => {
    const started = headStartedByOf({ row: rowOfAgent('a'), graph });

    expect(started?.text.startsWith('from your message at ')).toBe(true);
    expect(started?.targetAgentId).toBeNull();
    expect(started?.runId).toBe('run-1');
  });
});
