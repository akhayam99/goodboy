import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NO_INBOX_FILTERS } from '../../kindFilter';
import { TASK_VIRTUAL_MIN } from '../../shownTaskRecords';
import type { TaskGroupBy } from '../../taskGroups';
import { OLD_TASKS_KEY } from '../../taskListGroupsOf';
import { anAssignedRecord, anInboxRecord } from '../../testing/anInboxRecord';
import type { InboxRecord } from '../../types';
import { useTaskListGroups } from '.';

const DAY = 86_400_000;
const START = Date.now();

type AgoParams = {
  readonly days: number;
};

const ago = ({ days }: AgoParams): string => new Date(START - days * DAY).toISOString();

type Props = {
  readonly records: ReadonlyArray<InboxRecord>;
  readonly query?: string;
  readonly isLoading?: boolean;
  readonly groupBy?: TaskGroupBy;
};

const NOBODY = () => false;
const NO_NAMES = {};
const NO_ROWS: ReadonlyArray<never> = [];
const NO_LINKS = new Map();

const mount = (initialProps: Props) =>
  renderHook<ReturnType<typeof useTaskListGroups>, Props>(
    (props) =>
      useTaskListGroups({
        records: props.records,
        isLoading: props.isLoading ?? false,
        query: props.query ?? '',
        filters: NO_INBOX_FILTERS,
        view: { scope: 'all', groupBy: props.groupBy ?? 'people' },
        sessionFilter: null,
        projectNames: NO_NAMES,
        starredRows: NO_ROWS,
        isStarred: NOBODY,
        linkedSessions: NO_LINKS,
      }),
    { initialProps },
  );

const A = anAssignedRecord({ key: 'a', updatedAt: ago({ days: 1 }) });
const B = anAssignedRecord({ key: 'b', updatedAt: ago({ days: 2 }) });
const B_CHANGED = { ...B, updatedAt: ago({ days: 0 }) };

describe('useTaskListGroups', () => {
  it('holds the order while the pointer is over the list and lets it go when it leaves', () => {
    const view = mount({ records: [A, B] });
    const shown = () => view.result.current.shownRecords.map((record) => record.key);

    act(() => view.result.current.hold({ isOver: true }));
    view.rerender({ records: [A, B_CHANGED] });
    expect(shown()).toEqual(['a', 'b']);

    act(() => view.result.current.hold({ isOver: false }));
    expect(shown()).toEqual(['b', 'a']);
  });

  it('sorts again when the person types, even with the pointer over the list', () => {
    const view = mount({ records: [A, B] });

    act(() => view.result.current.hold({ isOver: true }));
    view.rerender({ records: [A, B_CHANGED], query: 'ledger' });

    expect(view.result.current.shownRecords.map((record) => record.key)).toEqual(['b', 'a']);
  });

  it('puts yours first while the tools still answer, and holds once they all did', () => {
    const error = anInboxRecord({ key: 'error', updatedAt: ago({ days: 0 }) });
    const view = mount({ records: [] });
    const shown = () => view.result.current.shownRecords.map((record) => record.key);

    act(() => view.result.current.hold({ isOver: true }));
    view.rerender({ records: [], isLoading: true });
    view.rerender({ records: [error], isLoading: true });
    view.rerender({ records: [error, B], isLoading: true });
    view.rerender({ records: [error, B, A], isLoading: false });
    expect(view.result.current.groups.map((group) => group.label)).toEqual([
      'For you',
      'Others in your projects',
    ]);
    expect(shown()).toEqual(['a', 'b', 'error']);

    view.rerender({ records: [error, B_CHANGED, A], isLoading: true });
    view.rerender({ records: [error, B_CHANGED, A], isLoading: false });
    expect(shown()).toEqual(['a', 'b', 'error']);
  });

  it('counts the rows it draws while a row waits in the group it left', () => {
    const [first, second, third] = ['x', 'y', 'z'].map((key) => anAssignedRecord({ key }));
    if (first === undefined || second === undefined || third === undefined) {
      throw new Error('Three tasks were expected.');
    }
    const view = mount({ records: [first, second, third], groupBy: 'status' });

    act(() => view.result.current.hold({ isOver: true }));
    view.rerender({
      records: [first, second, { ...third, state: 'active', stateLabel: 'In Progress' }],
      groupBy: 'status',
    });

    expect(
      view.result.current.groups.map((group) => [
        group.label,
        group.records.length,
        view.result.current.totalOf({ group }),
      ]),
    ).toEqual([['Todo', 3, 3]]);
  });

  it('sorts the list while the window is not in front, even with the pointer left on it', () => {
    const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    const view = mount({ records: [A, B] });
    const shown = () => view.result.current.shownRecords.map((record) => record.key);
    act(() => view.result.current.hold({ isOver: true }));

    hasFocus.mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    view.rerender({ records: [A, B_CHANGED] });
    expect(shown()).toEqual(['b', 'a']);

    hasFocus.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    view.rerender({ records: [{ ...A, updatedAt: ago({ days: -1 }) }, B_CHANGED] });
    expect(shown()).toEqual(['b', 'a']);
    hasFocus.mockRestore();
  });

  it('keeps old rows out of the list until the line opens, with their number on it', () => {
    const old = [1, 2, 3].map((index) =>
      anInboxRecord({ key: `old-${index}`, updatedAt: ago({ days: 60 + index }) }),
    );
    const view = mount({ records: [A, ...old] });
    const line = view.result.current.groups.find((group) => group.key === OLD_TASKS_KEY);
    if (line === undefined) {
      throw new Error('The line of old tasks is not there.');
    }

    expect(view.result.current.totalOf({ group: line })).toBe(3);
    expect(view.result.current.shownRecords.map((record) => record.key)).toEqual(['a']);

    act(() => view.result.current.toggleOld());
    expect(view.result.current.shownRecords.map((record) => record.key)).toEqual([
      'a',
      'old-1',
      'old-2',
      'old-3',
    ]);
  });

  it('opens 1,000 tasks on five rows a group, and every one is counted once', () => {
    const records = Array.from({ length: 1_000 }, (_, index) =>
      index % 2 === 0
        ? anAssignedRecord({ key: `mine-${index}`, updatedAt: ago({ days: index / 8 }) })
        : anInboxRecord({ key: `other-${index}`, updatedAt: ago({ days: index / 8 }) }),
    );
    const { result } = mount({ records });

    expect(result.current.shownRecords).toHaveLength(10);
    expect(result.current.shownRecords.length).toBeLessThan(TASK_VIRTUAL_MIN);
    expect(
      result.current.groups.reduce((sum, group) => sum + result.current.totalOf({ group }), 0),
    ).toBe(1_000);
    expect(new Set(result.current.allRecords.map((record) => record.key)).size).toBe(1_000);
  });
});
