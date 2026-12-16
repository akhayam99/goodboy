import { describe, expect, it } from 'vitest';
import {
  AT,
  gAgent,
  gDelegation,
  gResult,
  gView,
  graphOf,
} from '../../../../../auto/testing/runGraphFixtures';
import { startedByTextOf } from './startedByTextOf';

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

type RowParams = {
  readonly number: string;
};

const rowOf = ({ number }: RowParams) => {
  const row = graph.rows.find((candidate) => candidate.number === number);
  if (row === undefined) {
    throw new Error(`no row ${number}`);
  }
  return row;
};

describe('startedByTextOf', () => {
  it('names the result the Lead read and links to that agent', () => {
    const started = startedByTextOf({ row: rowOf({ number: '1.1' }), graph });

    expect(started?.text).toContain('after it read the Implementer 1');
    expect(started?.targetKey).toBe(rowOf({ number: '1' }).key);
    expect(started?.targetLabel).toBe('Show Implementer 1');
  });

  it('says the Lead started a top level agent and links nowhere', () => {
    const started = startedByTextOf({ row: rowOf({ number: '1' }), graph });

    expect(started?.text.startsWith('The Lead at ')).toBe(true);
    expect(started?.targetKey).toBeNull();
  });
});
