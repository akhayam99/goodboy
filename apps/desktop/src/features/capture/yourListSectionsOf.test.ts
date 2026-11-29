// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type ReminderEntry, type ReminderId, type WorkspaceId } from '@goodboy/types';
import { yourListSectionsOf } from './yourListSectionsOf';

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const NOON = new Date(2026, 11, 2, 12, 0).getTime();
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

type EntryParams = {
  readonly id: string;
  readonly kind: ReminderEntry['kind'];
  readonly dueAt?: number | null;
  readonly doneAt?: number | null;
};

const entry = ({ id, kind, dueAt = null, doneAt = null }: EntryParams): ReminderEntry => ({
  id: brandId<ReminderId>({ value: id }),
  workspaceId: HARBORLINE,
  kind,
  text: `Line ${id}`,
  body: '',
  trigger: kind === 'reminder' ? 'time' : 'none',
  dueAt,
  offsetMs: null,
  target: null,
  meetingId: null,
  repoPath: null,
  snoozedUntil: null,
  doneAt,
  createdAt: 1,
});

describe('yourListSectionsOf', () => {
  it('sorts the lines into Today, Later, No date, Notes and Done, in that order', () => {
    const sections = yourListSectionsOf({
      now: NOON,
      entries: [
        entry({ id: 'overdue', kind: 'reminder', dueAt: NOON - HOUR_MS }),
        entry({ id: 'tonight', kind: 'reminder', dueAt: NOON + HOUR_MS }),
        entry({ id: 'later', kind: 'reminder', dueAt: NOON + 2 * DAY_MS }),
        entry({ id: 'todo', kind: 'todo' }),
        entry({ id: 'note', kind: 'note' }),
        entry({ id: 'done', kind: 'todo', doneAt: NOON - 1 }),
      ],
    });

    expect(sections.map((section) => [section.id, section.entries.map((line) => line.id)])).toEqual(
      [
        ['today', ['overdue', 'tonight']],
        ['later', ['later']],
        ['noDate', ['todo']],
        ['notes', ['note']],
        ['done', ['done']],
      ],
    );
  });

  it('leaves out a section with no line', () => {
    expect(yourListSectionsOf({ now: NOON, entries: [] })).toEqual([]);
  });

  it('files a CI reminder that has not fired under No date', () => {
    const sections = yourListSectionsOf({
      now: NOON,
      entries: [{ ...entry({ id: 'ci', kind: 'reminder' }), trigger: 'ci_green' }],
    });

    expect(sections.map((section) => section.id)).toEqual(['noDate']);
  });
});
