// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { HeldMode } from './heldMode';
import { useHeldSlots } from '.';

type Row = {
  readonly id: string;
  readonly title: string;
};

type Props = {
  readonly items: ReadonlyArray<Row>;
  readonly mode: HeldMode;
};

const useRows = ({ items, mode }: Props) =>
  useHeldSlots({ items, keyOf: ({ item }) => item.id, mode });

const REBASE: Row = { id: 'rebase', title: 'Rebase payments-api' };
const PUSH: Row = { id: 'push', title: 'Push ledger-core' };
const OPEN: ReadonlyArray<Row> = [REBASE, PUSH];

describe('useHeldSlots', () => {
  it('follows the items while nothing holds them', () => {
    const view = renderHook(useRows, { initialProps: { items: OPEN, mode: 'free' } });

    view.rerender({
      items: [{ id: 'notify', title: 'Open notify-relay' }, ...OPEN],
      mode: 'free',
    });

    expect(view.result.current.slots.map((slot) => slot.item.id)).toEqual([
      'notify',
      'rebase',
      'push',
    ]);
  });

  it('keeps the order and defers a slot that lands during the hold', () => {
    const view = renderHook(useRows, { initialProps: { items: OPEN, mode: 'frozen' } });

    view.rerender({
      items: [{ id: 'notify', title: 'Open notify-relay' }, ...OPEN],
      mode: 'frozen',
    });

    expect(view.result.current.slots.map((slot) => slot.item.id)).toEqual(['rebase', 'push']);
    expect(view.result.current.hasDeferred).toBe(true);
  });

  it('lets the text of a held slot update', () => {
    const view = renderHook(useRows, { initialProps: { items: OPEN, mode: 'frozen' } });

    view.rerender({
      items: [{ id: 'rebase', title: 'Rebase payments-api onto main' }, PUSH],
      mode: 'frozen',
    });

    expect(view.result.current.slots[0]?.item.title).toBe('Rebase payments-api onto main');
  });

  it('keeps a slot that went away, marked gone, until the hold ends', () => {
    const view = renderHook(useRows, { initialProps: { items: OPEN, mode: 'frozen' } });

    view.rerender({ items: [PUSH], mode: 'frozen' });

    expect(view.result.current.slots.map((slot) => [slot.item.id, slot.isGone])).toEqual([
      ['rebase', true],
      ['push', false],
    ]);
  });

  it('draws the live items again once the hold ends', () => {
    const view = renderHook(useRows, { initialProps: { items: OPEN, mode: 'frozen' } });
    view.rerender({ items: [{ id: 'notify', title: 'Open notify-relay' }], mode: 'frozen' });

    view.rerender({ items: [{ id: 'notify', title: 'Open notify-relay' }], mode: 'free' });

    expect(view.result.current.slots.map((slot) => [slot.item.id, slot.isGone])).toEqual([
      ['notify', false],
    ]);
    expect(view.result.current.hasDeferred).toBe(false);
  });

  it('puts an arrival last while the pointer is in the list itself, and never defers it', () => {
    const view = renderHook(useRows, { initialProps: { items: OPEN, mode: 'own' } });

    view.rerender({ items: [{ id: 'notify', title: 'Open notify-relay' }, ...OPEN], mode: 'own' });

    expect(view.result.current.slots.map((slot) => slot.item.id)).toEqual([
      'rebase',
      'push',
      'notify',
    ]);
    expect(view.result.current.hasDeferred).toBe(false);
  });

  it('keeps an arrival it already drew when a press freezes the list', () => {
    const view = renderHook(useRows, { initialProps: { items: OPEN, mode: 'own' } });
    const grown = [{ id: 'notify', title: 'Open notify-relay' }, ...OPEN];
    view.rerender({ items: grown, mode: 'own' });

    view.rerender({ items: grown, mode: 'frozen' });

    expect(view.result.current.slots.map((slot) => slot.item.id)).toEqual([
      'rebase',
      'push',
      'notify',
    ]);
  });
});
