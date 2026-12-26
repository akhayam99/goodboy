import { describe, expect, it } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { dueEverywhereOf } from './dueEverywhereOf';
import { noteSectionsOf } from './noteSectionsOf';
import { noteEntryOf } from './testing/noteEntryOf';

const NOW = new Date(2026, 11, 26, 16, 40).getTime();
const HOUR = 3_600_000;
const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const { workspaceId } = noteEntryOf({ id: 'here' });

const ENTRIES = [
  noteEntryOf({ id: 'late-here', dueAt: NOW - HOUR }),
  noteEntryOf({ id: 'today-here', dueAt: NOW + HOUR }),
  noteEntryOf({ id: 'late-there', dueAt: NOW - 2 * HOUR, workspaceId: NORTHWIND }),
  noteEntryOf({ id: 'today-there', dueAt: NOW + 2 * HOUR, workspaceId: NORTHWIND }),
  noteEntryOf({ id: 'put-off', dueAt: NOW - HOUR, snoozedUntil: NOW + 24 * HOUR }),
  noteEntryOf({ id: 'done', dueAt: NOW - HOUR, doneAt: NOW }),
  noteEntryOf({ id: 'no-date', workspaceId: NORTHWIND }),
];

type IdsParams = {
  readonly entries: ReadonlyArray<{ readonly id: string }>;
};

const idsOf = ({ entries }: IdsParams): ReadonlyArray<string> => entries.map(({ id }) => id);

describe('dueEverywhereOf', () => {
  it('counts every workspace, and says which ones are not here', () => {
    const { late, today, elsewhere } = dueEverywhereOf({ entries: ENTRIES, workspaceId, now: NOW });

    expect(idsOf({ entries: late })).toEqual(['late-here', 'late-there']);
    expect(idsOf({ entries: today })).toEqual(['today-here', 'today-there']);
    expect(idsOf({ entries: elsewhere.late })).toEqual(['late-there']);
    expect(idsOf({ entries: elsewhere.today })).toEqual(['today-there']);
  });

  it('is the same number as the lines the panel shows', () => {
    const due = dueEverywhereOf({ entries: ENTRIES, workspaceId, now: NOW });
    const mine = ENTRIES.filter((entry) => entry.workspaceId === workspaceId);
    const sections = noteSectionsOf({ entries: mine, now: NOW });

    expect(due.late).toHaveLength(sections.late.length + due.elsewhere.late.length);
    expect(due.today).toHaveLength(sections.today.length + due.elsewhere.today.length);
  });
});
