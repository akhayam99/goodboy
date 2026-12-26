// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type ReminderEntry, type ReminderId, type WorkspaceId } from '@goodboy/types';
import type { NextMeeting } from '../reads/nextMeetingsOf';
import { aheadOf } from './aheadOf';

type AtParams = {
  readonly day: number;
  readonly hour: number;
};

const at = ({ day, hour }: AtParams): number => new Date(2026, 9, day, hour).getTime();

const NOW = at({ day: 5, hour: 10 });

const meetingOf = ({ day, hour }: AtParams): NextMeeting => ({
  id: `m-${day}-${hour}`,
  title: 'Northwind sync',
  startAt: at({ day, hour }),
  when: '',
  day: at({ day, hour: 0 }),
  isToday: day === 5,
  isNow: false,
  call: null,
});

const reminderOf = ({ day, hour, ...rest }: AtParams & Partial<ReminderEntry>): ReminderEntry => ({
  id: brandId<ReminderId>({ value: `r-${day}-${hour}` }),
  workspaceId: brandId<WorkspaceId>({ value: 'ws-harborline' }),
  kind: 'reminder',
  text: 'Call the accountant',
  body: '',
  trigger: 'time',
  dueAt: at({ day, hour }),
  repeatRule: null,
  offsetMs: null,
  target: null,
  meetingId: null,
  repoPath: null,
  snoozedUntil: null,
  doneAt: null,
  createdAt: 1,
  ...rest,
});

describe('aheadOf', () => {
  it('puts the meetings, the reminders and the accounts that come back in one order', () => {
    const { day, rows } = aheadOf({
      now: NOW,
      meetings: [meetingOf({ day: 5, hour: 14 }), meetingOf({ day: 6, hour: 9 })],
      reminders: [
        reminderOf({ day: 5, hour: 16 }),
        reminderOf({ day: 5, hour: 9 }),
        reminderOf({ day: 5, hour: 17, doneAt: 3 }),
        reminderOf({ day: 5, hour: 8, snoozedUntil: at({ day: 5, hour: 12 }) }),
      ],
      returns: [{ providerId: 'codex', atMs: at({ day: 5, hour: 13 }) }],
    });

    expect(day).toBe('today');
    expect(rows.map((row) => row.id)).toEqual([
      'reminder:r-5-8',
      'provider:codex',
      'meeting:m-5-14',
      'reminder:r-5-16',
    ]);
  });

  it('looks at tomorrow once today is over, and no further', () => {
    const { day, rows } = aheadOf({
      now: NOW,
      meetings: [meetingOf({ day: 6, hour: 9 }), meetingOf({ day: 7, hour: 9 })],
      reminders: [],
      returns: [],
    });

    expect(day).toBe('tomorrow');
    expect(rows.map((row) => row.id)).toEqual(['meeting:m-6-9']);
  });
});
