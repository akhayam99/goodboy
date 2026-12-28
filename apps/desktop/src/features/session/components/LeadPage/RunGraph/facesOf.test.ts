import { describe, expect, it } from 'vitest';
import type { RunGraphStateKey } from '../../../../auto/graph/runGraphTypes';
import { facesOf } from './facesOf';

type RowParams = {
  readonly key: string;
  readonly stateKey: RunGraphStateKey;
};

const rowOf = ({ key, stateKey }: RowParams) => ({
  key,
  stateKey,
  isSettled: false,
  outcome: null,
  closedAs: null,
  story: { verdict: null },
});

describe('facesOf', () => {
  it('keeps up to three agents in the order of their numbers', () => {
    const rows = [
      rowOf({ key: '1', stateKey: 'done' }),
      rowOf({ key: '2', stateKey: 'running' }),
      rowOf({ key: '3', stateKey: 'needs_you' }),
    ];
    expect(facesOf({ rows }).map(({ key }) => key)).toEqual(['1', '2', '3']);
  });

  it('shows of many the ones that need you, went wrong and run', () => {
    const rows = [
      ...Array.from({ length: 40 }, (_, index) => rowOf({ key: `d${index}`, stateKey: 'done' })),
      rowOf({ key: 'runs', stateKey: 'running' }),
      rowOf({ key: 'failed', stateKey: 'failed' }),
      rowOf({ key: 'asks', stateKey: 'needs_you' }),
    ];
    expect(facesOf({ rows }).map(({ key }) => key)).toEqual(['asks', 'failed', 'runs']);
  });

  it('takes the first three when all are done', () => {
    const rows = ['1', '2', '3', '4'].map((key) => rowOf({ key, stateKey: 'done' }));
    expect(facesOf({ rows }).map(({ key }) => key)).toEqual(['1', '2', '3']);
  });
});
