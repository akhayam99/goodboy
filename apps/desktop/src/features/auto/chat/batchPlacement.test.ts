import { describe, expect, it } from 'vitest';
import { aDelegation, aView, FIXTURE_NOW } from '../testing/autoViewFixtures';
import { batchesOf } from './batchesOf';
import { mergedBatchesOf } from './mergedBatchesOf';

const LAUNCHED_AT = FIXTURE_NOW + 5_000;

type SlotParams = {
  readonly state: 'running' | 'settled';
  readonly settledAt: number | null;
};

const slotsOf = ({ state, settledAt }: SlotParams) => {
  const delegation = {
    ...aDelegation({
      key: 'scout',
      role: 'scout',
      state,
      outcome: state === 'settled' ? 'completed' : null,
    }),
    createdAt: LAUNCHED_AT,
    settledAt,
  };
  const view = aView({ phase: 'waiting', delegations: [delegation] });
  return mergedBatchesOf({ batches: batchesOf({ view }) }).map((batch) => batch.beforeMs);
};

describe('batch placement', () => {
  it('keeps a batch where it was launched, whenever its agents settle', () => {
    expect(slotsOf({ state: 'running', settledAt: null })).toEqual([LAUNCHED_AT]);
    expect(slotsOf({ state: 'settled', settledAt: LAUNCHED_AT + 3_000 })).toEqual([LAUNCHED_AT]);
    expect(slotsOf({ state: 'settled', settledAt: LAUNCHED_AT - 500 })).toEqual([LAUNCHED_AT]);
  });
});
