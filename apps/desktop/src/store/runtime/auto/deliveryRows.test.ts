// @vitest-environment node

import { describe, expect, it } from 'vitest';
import type { AutoOutboxKind, AutoOutboxRow } from '@goodboy/db';
import { brandId, type AutoOutboxId, type AutoTreeId } from '@goodboy/types';
import { chooseDeliveryRows } from './deliveryRows';

type RowParams = {
  readonly id: string;
  readonly kind: AutoOutboxKind;
  readonly createdAt: number;
  readonly generation?: number;
};

const rowOf = ({ id, kind, createdAt, generation = 1 }: RowParams): AutoOutboxRow => ({
  id: brandId<AutoOutboxId>({ value: id }),
  treeId: brandId<AutoTreeId>({ value: 'tree-harborline' }),
  generation,
  kind,
  joinKey: `join-${id}`,
  payload: { kind },
  payloadJson: JSON.stringify({ kind }),
  state: 'pending',
  claimedBy: null,
  claimExpiresAt: null,
  acceptedRunId: null,
  droppedReason: null,
  createdAt,
});

const idsOf = (rows: ReadonlyArray<AutoOutboxRow>): ReadonlyArray<string> =>
  rows.map((row) => String(row.id));

describe('chooseDeliveryRows and refusals', () => {
  it('opens no turn for a refusal while a child still runs', () => {
    const rows = chooseDeliveryRows({
      phase: 'waiting',
      generation: 1,
      pending: [rowOf({ id: 'refusal-ledger-core', kind: 'refusal', createdAt: 1 })],
      isIdle: false,
    });

    expect(rows).toEqual([]);
  });

  it('answers a refusal when no child runs, so nothing else would wake the Lead', () => {
    const rows = chooseDeliveryRows({
      phase: 'waiting',
      generation: 1,
      pending: [rowOf({ id: 'refusal-notify-relay', kind: 'refusal', createdAt: 1 })],
      isIdle: true,
    });

    expect(idsOf(rows)).toEqual(['refusal-notify-relay']);
  });

  it('sends the refusal with the next question while a child runs', () => {
    const rows = chooseDeliveryRows({
      phase: 'waiting',
      generation: 1,
      pending: [
        rowOf({ id: 'refusal-payments-api', kind: 'refusal', createdAt: 1 }),
        rowOf({ id: 'question-northwind', kind: 'question', createdAt: 2 }),
      ],
      isIdle: false,
    });

    expect(idsOf(rows)).toEqual(['question-northwind', 'refusal-payments-api']);
  });

  it('keeps a refusal of an older generation out of the delivery', () => {
    const rows = chooseDeliveryRows({
      phase: 'waiting',
      generation: 1,
      pending: [
        rowOf({ id: 'refusal-old', kind: 'refusal', createdAt: 1, generation: 0 }),
        rowOf({ id: 'question-harborline', kind: 'question', createdAt: 2 }),
      ],
      isIdle: false,
    });

    expect(idsOf(rows)).toEqual(['question-harborline']);
  });

  it('still delivers every row at once once the children are done', () => {
    const rows = chooseDeliveryRows({
      phase: 'done',
      generation: 1,
      pending: [
        rowOf({ id: 'results-ledger-core', kind: 'results', createdAt: 1 }),
        rowOf({ id: 'refusal-ledger-core', kind: 'refusal', createdAt: 2 }),
      ],
    });

    expect(idsOf(rows)).toEqual(['results-ledger-core', 'refusal-ledger-core']);
  });
});
