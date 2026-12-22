// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useHeldSlots } from '.';

type Row = {
  readonly id: string;
  readonly title: string;
};

type Props = {
  readonly items: ReadonlyArray<Row>;
  readonly isHeld: boolean;
};

const hookOf = ({ items, isHeld }: Props) =>
  useHeldSlots({ items, keyOf: ({ item }) => item.id, isHeld });

const REBASE: Row = { id: 'rebase', title: 'Rebase payments-api' };
const PUSH: Row = { id: 'push', title: 'Push ledger-core' };
const OPEN: ReadonlyArray<Row> = [REBASE, PUSH];

describe('useHeldSlots', () => {
  it('follows the items while nothing holds them', () => {
    const view = renderHook(hookOf, { initialProps: { items: OPEN, isHeld: false } });

    view.rerender({
      items: [{ id: 'notify', title: 'Open notify-relay' }, ...OPEN],
      isHeld: false,
    });

    expect(view.result.current.slots.map((slot) => slot.item.id)).toEqual([
      'notify',
      'rebase',
      'push',
    ]);
  });

  it('keeps the order and defers a slot that lands during the hold', () => {
    const view = renderHook(hookOf, { initialProps: { items: OPEN, isHeld: true } });

    view.rerender({ items: [{ id: 'notify', title: 'Open notify-relay' }, ...OPEN], isHeld: true });

    expect(view.result.current.slots.map((slot) => slot.item.id)).toEqual(['rebase', 'push']);
    expect(view.result.current.hasDeferred).toBe(true);
  });

  it('lets the text of a held slot update', () => {
    const view = renderHook(hookOf, { initialProps: { items: OPEN, isHeld: true } });

    view.rerender({
      items: [{ id: 'rebase', title: 'Rebase payments-api onto main' }, PUSH],
      isHeld: true,
    });

    expect(view.result.current.slots[0]?.item.title).toBe('Rebase payments-api onto main');
  });

  it('keeps a slot that went away, marked gone, until the hold ends', () => {
    const view = renderHook(hookOf, { initialProps: { items: OPEN, isHeld: true } });

    view.rerender({ items: [PUSH], isHeld: true });

    expect(view.result.current.slots.map((slot) => [slot.item.id, slot.isGone])).toEqual([
      ['rebase', true],
      ['push', false],
    ]);
  });

  it('draws the live items again once the hold ends', () => {
    const view = renderHook(hookOf, { initialProps: { items: OPEN, isHeld: true } });
    view.rerender({ items: [{ id: 'notify', title: 'Open notify-relay' }], isHeld: true });

    view.rerender({ items: [{ id: 'notify', title: 'Open notify-relay' }], isHeld: false });

    expect(view.result.current.slots.map((slot) => [slot.item.id, slot.isGone])).toEqual([
      ['notify', false],
    ]);
    expect(view.result.current.hasDeferred).toBe(false);
  });
});
