import {
  brandId,
  type CalendarEvent,
  type CalendarSourceId,
  type Meeting,
  type MeetingId,
} from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { overlapEventOf } from './overlapEventOf';

const SOURCE = brandId<CalendarSourceId>({ value: 'src-northwind' });
const AT = (hour: number, minute: number): number =>
  new Date(2026, 11, 10).getTime() + (hour * 60 + minute) * 60_000;

const callOf = (overrides: Partial<Meeting> = {}): Meeting => ({
  id: brandId<MeetingId>({ value: 'm-call' }),
  sourceId: null,
  eventUid: 'adhoc:discord:1:1',
  occurrenceDate: AT(9, 5),
  titleSnapshot: 'Discord call',
  startAt: AT(9, 5),
  endAt: AT(9, 41),
  createdAt: 1,
  updatedAt: 1,
  ...overrides,
});

const eventOf = (overrides: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: 'ev-standup',
  sourceId: SOURCE,
  calendarId: 'cal-1',
  uid: 'standup@northwind.example',
  title: 'Standup',
  start: AT(9, 0),
  end: AT(9, 30),
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
  ...overrides,
});

describe('overlapEventOf', () => {
  it('offers the event that covers at least half of the call', () => {
    const event = eventOf();
    expect(overlapEventOf({ meeting: callOf(), events: [event], taken: [] })).toBe(event);
  });

  it('offers nothing when the event covers less than half of the call', () => {
    const event = eventOf({ start: AT(9, 30), end: AT(10, 0) });
    expect(overlapEventOf({ meeting: callOf(), events: [event], taken: [] })).toBeNull();
  });

  it('offers the event with the longest overlap', () => {
    const short = eventOf({ id: 'ev-short', uid: 'short', start: AT(9, 0), end: AT(9, 25) });
    const long = eventOf({ id: 'ev-long', uid: 'long', start: AT(9, 0), end: AT(10, 0) });
    expect(overlapEventOf({ meeting: callOf(), events: [short, long], taken: [] })).toBe(long);
  });

  it('skips all day, busy, cancelled and already recorded events', () => {
    const recorded = eventOf({ id: 'ev-recorded', uid: 'recorded' });
    const taken = callOf({
      id: brandId<MeetingId>({ value: 'm-recorded' }),
      sourceId: SOURCE,
      eventUid: 'recorded',
      occurrenceDate: recorded.start,
    });
    const events = [
      eventOf({ isAllDay: true }),
      eventOf({ isBusyOnly: true }),
      eventOf({ status: 'cancelled' }),
      recorded,
    ];
    expect(overlapEventOf({ meeting: callOf(), events, taken: [taken] })).toBeNull();
  });

  it('offers nothing for a meeting that is already an event', () => {
    const meeting = callOf({ sourceId: SOURCE, eventUid: 'standup@northwind.example' });
    expect(overlapEventOf({ meeting, events: [eventOf()], taken: [] })).toBeNull();
  });
});
