// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { InboxRecord } from './types';
import { anInboxRecord } from './testing/anInboxRecord';
import { heldTaskGroupsOf } from './heldTaskGroupsOf';
import type { TaskGroup } from './taskGroups';

type GroupParams = {
  readonly key: string;
  readonly keys: ReadonlyArray<string>;
  readonly title?: string;
};

const group = ({ key, keys, title = 'Before' }: GroupParams): TaskGroup => ({
  key,
  label: key,
  name: key,
  provider: null,
  records: keys.map((record): InboxRecord => anInboxRecord({ key: record, title })),
});

const keysOf = (groups: ReadonlyArray<TaskGroup>) =>
  groups.map((entry) => [entry.key, entry.records.map((record) => record.key)]);

describe('heldTaskGroupsOf', () => {
  it('keeps every row in its place and shows its new content', () => {
    const { shown } = heldTaskGroupsOf({
      held: [group({ key: 'you', keys: ['a', 'b'] }), group({ key: 'others', keys: ['c'] })],
      groups: [
        group({ key: 'others', keys: ['c'], title: 'After' }),
        group({ key: 'you', keys: ['b', 'a'], title: 'After' }),
      ],
    });

    expect(keysOf(shown)).toEqual([
      ['you', ['a', 'b']],
      ['others', ['c']],
    ]);
    expect(shown[0]?.records[0]?.title).toBe('After');
  });

  it('puts arrivals after the rows that were there, and keeps them there on the next refresh', () => {
    const first = heldTaskGroupsOf({
      held: [group({ key: 'you', keys: ['a', 'b'] })],
      groups: [group({ key: 'you', keys: ['n1', 'a', 'b'] })],
    });
    const second = heldTaskGroupsOf({
      held: first.held,
      groups: [group({ key: 'you', keys: ['n2', 'n1', 'a', 'b'] })],
    });

    expect(keysOf(first.shown)).toEqual([['you', ['a', 'b', 'n1']]]);
    expect(keysOf(second.shown)).toEqual([['you', ['a', 'b', 'n1', 'n2']]]);
  });

  it('gives a row its place back when a tool answers again', () => {
    const gone = heldTaskGroupsOf({
      held: [group({ key: 'you', keys: ['a', 'b'] })],
      groups: [group({ key: 'you', keys: ['b'] })],
    });
    const back = heldTaskGroupsOf({
      held: gone.held,
      groups: [group({ key: 'you', keys: ['b', 'a'] })],
    });

    expect(keysOf(gone.shown)).toEqual([['you', ['b']]]);
    expect(keysOf(back.shown)).toEqual([['you', ['a', 'b']]]);
  });

  it('lets a row leave the closed line at once, and never shows it twice', () => {
    const left = heldTaskGroupsOf({
      held: [group({ key: 'you', keys: ['a'] }), group({ key: 'old', keys: ['x', 'y'] })],
      groups: [group({ key: 'you', keys: ['x', 'a'] }), group({ key: 'old', keys: ['y'] })],
    });
    const returned = heldTaskGroupsOf({
      held: left.held,
      groups: [group({ key: 'you', keys: ['a'] }), group({ key: 'old', keys: ['x', 'y'] })],
    });

    expect(keysOf(left.shown)).toEqual([
      ['you', ['a', 'x']],
      ['old', ['y']],
    ]);
    expect(keysOf(returned.shown)).toEqual([
      ['you', ['a', 'x']],
      ['old', ['y']],
    ]);
  });

  it('draws a new group above the closed line and drops an empty one', () => {
    const { shown } = heldTaskGroupsOf({
      held: [group({ key: 'you', keys: ['a'] }), group({ key: 'old', keys: ['x'] })],
      groups: [group({ key: 'others', keys: ['c'] }), group({ key: 'old', keys: ['x'] })],
    });

    expect(keysOf(shown)).toEqual([
      ['others', ['c']],
      ['old', ['x']],
    ]);
  });
});
