import { describe, expect, it } from 'vitest';
import type { PaneNode } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import { sessionBackOf } from './sessionBackOf';

const LEDGER = brandId<SessionId>({ value: 'ledger-core' });
const NOTIFY = brandId<SessionId>({ value: 'notify-relay' });
const PAYMENTS = brandId<SessionId>({ value: 'payments-api' });

type RowParams = {
  readonly ids: ReadonlyArray<string>;
};

const rowOf = ({ ids }: RowParams): PaneNode => ({
  kind: 'split',
  axis: 'row',
  weights: ids.map(() => 1 / ids.length),
  children: ids.map((id) => ({ kind: 'leaf', id })),
});

describe('sessionBackOf', () => {
  it('names the session that came back in place of the open one', () => {
    expect(
      sessionBackOf({
        currentId: PAYMENTS,
        from: rowOf({ ids: [LEDGER, PAYMENTS] }),
        to: rowOf({ ids: [LEDGER, NOTIFY] }),
      }),
    ).toBe(NOTIFY);
  });

  it('names one that stayed when the open one only left', () => {
    expect(
      sessionBackOf({
        currentId: PAYMENTS,
        from: rowOf({ ids: [LEDGER, NOTIFY, PAYMENTS] }),
        to: rowOf({ ids: [LEDGER, NOTIFY] }),
      }),
    ).toBe(LEDGER);
  });

  it('moves nobody whose session is still on the page, or was never in the grid', () => {
    const to = rowOf({ ids: [LEDGER, NOTIFY] });
    expect(
      sessionBackOf({ currentId: LEDGER, from: rowOf({ ids: [LEDGER, PAYMENTS] }), to }),
    ).toBeNull();
    expect(
      sessionBackOf({ currentId: PAYMENTS, from: rowOf({ ids: [LEDGER, 'acme-billing'] }), to }),
    ).toBeNull();
  });

  it('names a session, never the page beside it', () => {
    expect(
      sessionBackOf({
        currentId: PAYMENTS,
        from: rowOf({ ids: ['@board', LEDGER, PAYMENTS] }),
        to: rowOf({ ids: ['@board', LEDGER] }),
      }),
    ).toBe(LEDGER);
    expect(
      sessionBackOf({
        currentId: PAYMENTS,
        from: rowOf({ ids: ['@board', PAYMENTS] }),
        to: rowOf({ ids: ['@board', '@mail'] }),
      }),
    ).toBeNull();
  });
});
