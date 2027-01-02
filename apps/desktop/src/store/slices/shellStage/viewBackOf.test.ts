import { describe, expect, it } from 'vitest';
import type { PaneNode } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import { viewBackOf } from './viewBackOf';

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

describe('viewBackOf', () => {
  it('names the session that came back in place of the open one', () => {
    expect(
      viewBackOf({
        currentId: PAYMENTS,
        from: rowOf({ ids: [LEDGER, PAYMENTS] }),
        to: rowOf({ ids: [LEDGER, NOTIFY] }),
      }),
    ).toBe(NOTIFY);
  });

  it('names one that stayed when the open one only left', () => {
    expect(
      viewBackOf({
        currentId: PAYMENTS,
        from: rowOf({ ids: [LEDGER, NOTIFY, PAYMENTS] }),
        to: rowOf({ ids: [LEDGER, NOTIFY] }),
      }),
    ).toBe(LEDGER);
  });

  it('moves nobody whose session is still on the page, or was never in the grid', () => {
    const to = rowOf({ ids: [LEDGER, NOTIFY] });
    expect(
      viewBackOf({ currentId: LEDGER, from: rowOf({ ids: [LEDGER, PAYMENTS] }), to }),
    ).toBeNull();
    expect(
      viewBackOf({ currentId: PAYMENTS, from: rowOf({ ids: [LEDGER, 'acme-billing'] }), to }),
    ).toBeNull();
  });

  it('names a session, never the page beside it', () => {
    expect(
      viewBackOf({
        currentId: PAYMENTS,
        from: rowOf({ ids: ['@board', LEDGER, PAYMENTS] }),
        to: rowOf({ ids: ['@board', LEDGER] }),
      }),
    ).toBe(LEDGER);
  });

  it('names a page when no session comes back', () => {
    expect(
      viewBackOf({
        currentId: PAYMENTS,
        from: rowOf({ ids: ['@board', PAYMENTS] }),
        to: rowOf({ ids: ['@board', '@mail'] }),
      }),
    ).toBe('@mail');
    expect(
      viewBackOf({
        currentId: PAYMENTS,
        from: rowOf({ ids: ['@board', '@mail', PAYMENTS] }),
        to: rowOf({ ids: ['@board', '@mail'] }),
      }),
    ).toBe('@board');
  });

  it('names the page that came back in place of the open one', () => {
    expect(
      viewBackOf({
        currentId: '@team',
        from: rowOf({ ids: ['@team', '@chat'] }),
        to: rowOf({ ids: ['@mail', '@chat'] }),
      }),
    ).toBe('@mail');
  });

  it('names the one that was alone when no grid comes back', () => {
    expect(
      viewBackOf({
        currentId: PAYMENTS,
        from: rowOf({ ids: [LEDGER, PAYMENTS] }),
        to: null,
      }),
    ).toBe(LEDGER);
    expect(
      viewBackOf({
        currentId: PAYMENTS,
        from: rowOf({ ids: ['@mail', PAYMENTS] }),
        to: null,
      }),
    ).toBe('@mail');
  });

  it('names the session beside a tool when it is the only one that comes back', () => {
    expect(
      viewBackOf({
        currentId: PAYMENTS,
        from: rowOf({ ids: [LEDGER, PAYMENTS] }),
        to: { kind: 'leaf', id: LEDGER },
      }),
    ).toBe(LEDGER);
  });

  it('names the one that was alone when the grid that waited comes back', () => {
    expect(
      viewBackOf({
        currentId: PAYMENTS,
        from: rowOf({ ids: ['@board', PAYMENTS] }),
        to: rowOf({ ids: [LEDGER, NOTIFY] }),
      }),
    ).toBe('@board');
  });
});
