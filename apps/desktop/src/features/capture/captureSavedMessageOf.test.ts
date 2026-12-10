// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type ReminderEntry, type ReminderId, type WorkspaceId } from '@goodboy/types';
import { captureSavedMessageOf } from './captureSavedMessageOf';

const NOW = new Date(2026, 10, 27, 10, 31, 0).getTime();

type EntryParams = {
  readonly kind: ReminderEntry['kind'];
  readonly text: string;
  readonly dueAt: number | null;
};

const entryOf = ({ kind, text, dueAt }: EntryParams): ReminderEntry => ({
  id: brandId<ReminderId>({ value: 'line-1' }),
  workspaceId: brandId<WorkspaceId>({ value: 'ws-harborline' }),
  kind,
  text,
  body: '',
  trigger: kind === 'reminder' ? 'time' : 'none',
  dueAt,
  offsetMs: null,
  target: null,
  meetingId: null,
  repoPath: null,
  snoozedUntil: null,
  doneAt: null,
  createdAt: NOW,
});

describe('captureSavedMessageOf', () => {
  it('names a todo and a note and puts the text under the title', () => {
    expect(
      captureSavedMessageOf({
        entry: entryOf({ kind: 'todo', text: 'Merge ledger-core', dueAt: null }),
        now: NOW,
      }),
    ).toEqual({ title: 'Saved as a todo', message: 'Merge ledger-core' });
    expect(
      captureSavedMessageOf({
        entry: entryOf({ kind: 'note', text: 'Ask Teo about ledger-core', dueAt: null }),
        now: NOW,
      }).title,
    ).toBe('Saved as a note');
  });

  it('gives a reminder its day and its time', () => {
    const at = new Date(2026, 10, 27, 17, 0, 0).getTime();
    expect(
      captureSavedMessageOf({
        entry: entryOf({ kind: 'reminder', text: 'Call Mara', dueAt: at }),
        now: NOW,
      }),
    ).toEqual({ title: 'Saved as a reminder for Today 17:00', message: 'Call Mara' });
  });
});
