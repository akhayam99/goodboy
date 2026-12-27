// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { AgentStoppedBy } from '@goodboy/types';
import { AT, gAgent, gDelegation, gView, graphOf } from '../../../../auto/testing/runGraphFixtures';
import { agentLineOf } from './agentLineOf';

type LineParams = {
  readonly stoppedBy: AgentStoppedBy;
};

const lineOf = ({ stoppedBy }: LineParams): string | null | undefined => {
  const view = gView({
    delegations: [
      gDelegation({ key: 'a', role: 'tester', at: AT + 1, runId: 'run-1', outcome: 'stopped' }),
    ],
  });
  const graph = graphOf({
    view,
    agents: [{ ...gAgent({ key: 'a', status: 'stopped' }), stoppedBy }],
  });
  const [row] = graph.rows;
  if (row === undefined) {
    throw new Error('one agent was expected');
  }
  return agentLineOf({
    row,
    graph,
    delegation: null,
    question: null,
    stoppedBy,
    repairedByKey: null,
  })
    ?.parts.map((part) => part.text)
    .join('');
};

describe('agentLineOf', () => {
  it.each([
    ['you', 'You stopped it.'],
    ['app', 'by a restart of the app.'],
    ['blocked', 'because it was blocked.'],
    ['auto', 'by the Lead.'],
  ] as const)('says who stopped an agent: %s', (stoppedBy, text) => {
    expect(lineOf({ stoppedBy })).toBe(text);
  });
});
