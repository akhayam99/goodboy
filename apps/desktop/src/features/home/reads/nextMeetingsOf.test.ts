// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type CalendarEvent,
  type CalendarRoleEntry,
  type CalendarSourceId,
} from '@goodboy/types';
import { nextMeetingsOf } from './nextMeetingsOf';

const SOURCE = brandId<CalendarSourceId>({ value: 'cal-harborline' });
const HOUR = 60 * 60_000;
const NOW = new Date(2026, 11, 9, 10, 0, 0).getTime();

const event = (overrides: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'evt-standup',
  sourceId: SOURCE,
  calendarId: 'work',
  uid: 'standup@harborline.test',
  title: 'Ledger standup',
  start: NOW + HOUR,
  end: NOW + 2 * HOUR,
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
  ...overrides,
});

const NO_ROLES: ReadonlyArray<CalendarRoleEntry> = [];

describe('nextMeetingsOf', () => {
  it('lists the next meetings in time order, the one running now first, and stops at the limit', () => {
    const meetings = nextMeetingsOf({
      events: [
        event({
          id: 'evt-review',
          title: 'Cascadia review',
          start: NOW + 3 * HOUR,
          end: NOW + 4 * HOUR,
        }),
        event({
          id: 'evt-sync',
          title: 'Northwind sync',
          start: NOW - HOUR / 2,
          end: NOW + HOUR / 2,
        }),
        event({ id: 'evt-standup' }),
        event({ id: 'evt-retro', title: 'Retro', start: NOW + 5 * HOUR, end: NOW + 6 * HOUR }),
      ],
      roles: NO_ROLES,
      now: NOW,
      limit: 3,
    });

    expect(meetings.map((meeting) => [meeting.id, meeting.isNow])).toEqual([
      ['evt-sync', true],
      ['evt-standup', false],
      ['evt-review', false],
    ]);
    expect(meetings[0]?.when).toBe('Now');
    expect(meetings.every((meeting) => meeting.isToday)).toBe(true);
  });

  it('skips all day events, ended ones and cancelled ones, and marks a later day', () => {
    const tomorrow = NOW + 24 * HOUR;
    const meetings = nextMeetingsOf({
      events: [
        event({ id: 'evt-allday', isAllDay: true }),
        event({ id: 'evt-over', start: NOW - 2 * HOUR, end: NOW - HOUR }),
        event({ id: 'evt-cancelled', status: 'cancelled' }),
        event({ id: 'evt-next-day', start: tomorrow, end: tomorrow + HOUR }),
      ],
      roles: NO_ROLES,
      now: NOW,
      limit: 3,
    });

    expect(meetings.map((meeting) => [meeting.id, meeting.isToday])).toEqual([
      ['evt-next-day', false],
    ]);
  });

  it('gives the join link only when it is trusted, and names a hidden title Busy', () => {
    const meetings = nextMeetingsOf({
      events: [
        event({ id: 'evt-call', callLink: 'https://meet.example/ledger', isCallLinkTrusted: true }),
        event({
          id: 'evt-odd',
          start: NOW + 2 * HOUR,
          end: NOW + 3 * HOUR,
          callLink: 'https://odd.example/x',
          isCallLinkTrusted: false,
          title: '',
        }),
      ],
      roles: NO_ROLES,
      now: NOW,
      limit: 3,
    });

    expect(meetings[0]?.call?.link).toBe('https://meet.example/ledger');
    expect(meetings[1]?.call).toBeNull();
    expect(meetings[1]?.title).toBe('Busy');
  });

  it('returns nothing with a limit of zero', () => {
    expect(nextMeetingsOf({ events: [event({})], roles: NO_ROLES, now: NOW, limit: 0 })).toEqual(
      [],
    );
  });
});
