import { describe, expect, it } from 'vitest';
import { toastRowsOf } from './toastRowsOf';
import type { ToastItem } from './types';

const toast = (id: string, over: Partial<ToastItem> = {}): ToastItem => ({
  id,
  kind: 'info',
  message: id,
  persist: false,
  isCalendar: false,
  count: 1,
  revision: 0,
  ...over,
});

const idsOf = (items: ReadonlyArray<ToastItem>): ReadonlyArray<string> =>
  items.map((item) => item.id);

describe('toastRowsOf', () => {
  it('puts every calendar notice under the others, whatever came first', () => {
    const rows = toastRowsOf({
      toasts: [
        toast('c-late', { isCalendar: true, calendarAt: 200, persist: true }),
        toast('a'),
        toast('c-soon', { isCalendar: true, calendarAt: 100, persist: true }),
        toast('b'),
      ],
      isExpanded: false,
      maxTop: null,
    });

    expect(idsOf(rows.visible)).toEqual(['a', 'b', 'c-late', 'c-soon']);
    expect(rows.isCompact).toBe(true);
  });

  it('keeps three normal toasts open, folds persisted ones and drops timed ones', () => {
    const rows = toastRowsOf({
      toasts: [
        toast('p1', { persist: true }),
        toast('t1'),
        toast('n1'),
        toast('n2'),
        toast('n3'),
        toast('c', { isCalendar: true, calendarAt: 1, persist: true }),
      ],
      isExpanded: false,
      maxTop: null,
    });

    expect(idsOf(rows.visible)).toEqual(['n1', 'n2', 'n3', 'c']);
    expect(rows.overflowIds).toEqual(['p1']);
    expect(rows.droppedIds).toEqual(['t1']);
    expect(rows.isCompact).toBe(false);
  });

  it('shows everything while the stack is held', () => {
    const rows = toastRowsOf({
      toasts: ['a', 'b', 'c', 'd', 'e'].map((id) => toast(id, { persist: true })),
      isExpanded: true,
      maxTop: null,
    });

    expect(rows.visible).toHaveLength(5);
    expect(rows.overflowIds).toEqual([]);
  });

  it('never folds a calendar notice into the chip', () => {
    const rows = toastRowsOf({
      toasts: [
        ...['a', 'b', 'c', 'd'].map((id) => toast(id, { persist: true })),
        toast('c1', { isCalendar: true, calendarAt: 1, persist: true }),
        toast('c2', { isCalendar: true, calendarAt: 2, persist: true }),
      ],
      isExpanded: false,
      maxTop: null,
    });

    expect(idsOf(rows.visible)).toEqual(['b', 'c', 'd', 'c2', 'c1']);
    expect(rows.overflowIds).toEqual(['a']);
  });

  it('keeps the lowest rows when the room is short', () => {
    const rows = toastRowsOf({
      toasts: [
        toast('a'),
        toast('b'),
        toast('c', { isCalendar: true, calendarAt: 1, persist: true }),
      ],
      isExpanded: false,
      maxTop: 2,
    });

    expect(idsOf(rows.visible)).toEqual(['b', 'c']);
  });
});
