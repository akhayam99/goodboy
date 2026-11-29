// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type ReminderEntry, type ReminderId, type WorkspaceId } from '@goodboy/types';
import { dueCapturesOf } from './dueCapturesOf';

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const NOW = 10_000;

type EntryParams = {
  readonly id: string;
  readonly workspaceId?: WorkspaceId;
  readonly kind?: ReminderEntry['kind'];
  readonly dueAt?: number | null;
  readonly snoozedUntil?: number | null;
  readonly doneAt?: number | null;
};

const entry = ({
  id,
  workspaceId = HARBORLINE,
  kind = 'reminder',
  dueAt = 5_000,
  snoozedUntil = null,
  doneAt = null,
}: EntryParams): ReminderEntry => ({
  id: brandId<ReminderId>({ value: id }),
  workspaceId,
  kind,
  text: `Line ${id}`,
  body: '',
  trigger: kind === 'reminder' ? 'time' : 'none',
  dueAt,
  offsetMs: null,
  target: null,
  meetingId: null,
  repoPath: null,
  snoozedUntil,
  doneAt,
  createdAt: 1,
});

const idsOf = (entries: ReadonlyArray<ReminderEntry>): ReadonlyArray<string> =>
  entries.map((candidate) => candidate.id);

describe('dueCapturesOf', () => {
  it('lists a reminder only once its time has come', () => {
    const entries = [entry({ id: 'a', dueAt: 9_999 }), entry({ id: 'b', dueAt: 10_001 })];

    expect(idsOf(dueCapturesOf({ entries, now: NOW }))).toEqual(['a']);
  });

  it('leaves out todos, notes, done lines and a snooze that has not ended', () => {
    const entries = [
      entry({ id: 'todo', kind: 'todo', dueAt: null }),
      entry({ id: 'note', kind: 'note', dueAt: null }),
      entry({ id: 'done', doneAt: 9_000 }),
      entry({ id: 'snoozed', snoozedUntil: 20_000 }),
      entry({ id: 'woke', snoozedUntil: 9_000 }),
    ];

    expect(idsOf(dueCapturesOf({ entries, now: NOW }))).toEqual(['woke']);
  });

  it('reads every workspace, so a line of another workspace is due too', () => {
    const entries = [
      entry({ id: 'a', workspaceId: HARBORLINE, dueAt: 6_000 }),
      entry({ id: 'b', workspaceId: NORTHWIND, dueAt: 4_000 }),
    ];

    expect(idsOf(dueCapturesOf({ entries, now: NOW }))).toEqual(['b', 'a']);
  });

  it('gives the same count to Needs you and to Your list', () => {
    const entries = [entry({ id: 'a' }), entry({ id: 'b', dueAt: 99_999 })];

    expect(dueCapturesOf({ entries, now: NOW }).length).toBe(1);
  });
});
