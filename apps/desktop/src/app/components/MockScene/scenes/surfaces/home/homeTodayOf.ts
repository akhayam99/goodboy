import {
  brandId,
  type CalendarEvent,
  type CalendarSourceId,
  type ReminderEntry,
  type ReminderId,
} from '@goodboy/types';
import { dayStartOf } from '../../../../../../features/calendar/dayStartOf';
import { WORKSPACE_ID } from '../../BoardScene';

type Params = {
  readonly now: number;
};

type HomeToday = Readonly<{
  meeting: CalendarEvent;
  reminder: ReminderEntry;
}>;

const MEETING_MS = 30 * 60_000;

export const homeTodayOf = ({ now }: Params): HomeToday => {
  const left = dayStartOf({ at: now, dayOffset: 1 }) - now;
  const start = now + left / 4;
  return {
    meeting: {
      id: 'scene-northwind',
      sourceId: brandId<CalendarSourceId>({ value: 'scene-source-mac' }),
      calendarId: 'scene-calendar-work',
      uid: 'scene-northwind@scene',
      title: 'Northwind sync: payments-api rollout',
      start,
      end: start + MEETING_MS,
      isAllDay: false,
      location: null,
      callLink: null,
      isCallLinkTrusted: false,
      attendees: [],
      status: 'confirmed',
      isBusyOnly: false,
    },
    reminder: {
      id: brandId<ReminderId>({ value: 'scene-reminder-reply' }),
      workspaceId: WORKSPACE_ID,
      kind: 'reminder',
      text: 'Reply to Mara about the rollout',
      body: '',
      trigger: 'time',
      dueAt: now + left / 2,
      offsetMs: null,
      target: null,
      meetingId: null,
      repoPath: null,
      snoozedUntil: null,
      doneAt: null,
      repeatRule: null,
      createdAt: now,
    },
  };
};
