import { describe, expect, it } from 'vitest';
import {
  brandId,
  type CalendarEvent,
  type CalendarRoleEntry,
  type CalendarSourceId,
} from '@goodboy/types';
import { calendarFactsOf } from './calendarFactsOf';
import { calendarRowsOf } from './calendarRowsOf';
import { calendarWeekOf } from './calendarWeekOf';
import { dayStartOf } from './dayStartOf';

const SOURCE = brandId<CalendarSourceId>({ value: 'mac' });
const MINUTE = 60_000;
const NOW = new Date(2026, 10, 26, 10, 18).getTime();

type EventParams = {
  readonly id: string;
  readonly calendarId?: string;
  readonly title?: string;
  readonly start: number;
  readonly minutes: number;
  readonly callLink?: string | null;
  readonly isBusyOnly?: boolean;
};

const eventOf = ({
  id,
  calendarId = 'work',
  title = id,
  start,
  minutes,
  callLink = null,
  isBusyOnly = false,
}: EventParams): CalendarEvent => ({
  id,
  sourceId: SOURCE,
  calendarId,
  uid: id,
  title,
  start,
  end: start + minutes * MINUTE,
  isAllDay: false,
  location: null,
  callLink,
  isCallLinkTrusted: callLink !== null,
  attendees: [],
  status: 'confirmed',
  isBusyOnly,
});

const ROLES: ReadonlyArray<CalendarRoleEntry> = [
  { sourceId: SOURCE, calendarId: 'focus', role: 'focus' },
];

const EVENTS = [
  eventOf({
    id: 'standup',
    start: NOW - 48 * MINUTE,
    minutes: 15,
    callLink: 'https://meet.google.com/a',
  }),
  eventOf({
    id: 'northwind',
    start: NOW + 12 * MINUTE,
    minutes: 30,
    callLink: 'https://meet.google.com/b',
  }),
  eventOf({
    id: 'focus',
    calendarId: 'focus',
    title: 'Focus',
    start: NOW + 102 * MINUTE,
    minutes: 90,
  }),
  eventOf({
    id: 'review',
    start: NOW + 222 * MINUTE,
    minutes: 45,
    callLink: 'https://acme.zoom.us/j/1',
  }),
  eventOf({ id: 'dentist', title: '', start: NOW + 300 * MINUTE, minutes: 45, isBusyOnly: true }),
  eventOf({ id: 'tomorrow', start: NOW + 24 * 60 * MINUTE, minutes: 30 }),
];

describe('calendarRowsOf', () => {
  const rows = calendarRowsOf({ events: EVENTS, roles: ROLES, now: NOW });

  it('lists the events of today only, by start', () => {
    expect(rows.map((row) => row.id)).toEqual([
      'standup',
      'northwind',
      'focus',
      'review',
      'dentist',
    ]);
  });

  it('says Ended, in 12m, or nothing past the next hour, and the length with formatDuration', () => {
    expect(rows.map((row) => [row.length, row.state])).toEqual([
      ['15m', 'Ended'],
      ['30m', 'in 12m'],
      ['1h 30m', null],
      ['45m', null],
      ['45m', null],
    ]);
  });

  it('marks only a call that starts within 30 minutes as soon', () => {
    expect(rows.filter((row) => row.isCallSoon).map((row) => row.id)).toEqual(['northwind']);
  });

  it('titles a busy only event Busy and a focus calendar focus', () => {
    expect(rows.find((row) => row.id === 'dentist')).toMatchObject({ kind: 'busy', title: 'Busy' });
    expect(rows.find((row) => row.id === 'focus')?.kind).toBe('focus');
  });

  it('colours each calendar from the identity palette', () => {
    expect(rows[0]?.color).toMatch(/^var\(--color-identity-\d\)$/);
  });
});

describe('calendarFactsOf', () => {
  it('joins the date, the calls and the focus time', () => {
    const rows = calendarRowsOf({ events: EVENTS, roles: ROLES, now: NOW });
    expect(calendarFactsOf({ rows, now: NOW })).toBe(
      'Thursday 26 November · 3 calls · 1h 30m focus',
    );
  });
});

type AllDayParams = {
  readonly id: string;
  readonly day: number;
  readonly title: string;
};

const allDayOf = ({ id, day, title }: AllDayParams): CalendarEvent => ({
  ...eventOf({ id, title, start: new Date(2026, 10, day).getTime(), minutes: 0 }),
  end: new Date(2026, 10, day, 23, 59, 59).getTime(),
  isAllDay: true,
});

const SHOWN = dayStartOf({ at: NOW });

describe('calendarWeekOf', () => {
  it('draws seven days from today with today first, the weekend flagged, and every timed event as a block', () => {
    const week = calendarWeekOf({ events: EVENTS, roles: ROLES, now: NOW, shown: SHOWN, days: 7 });
    expect(week.days.map((day) => day.weekday)).toEqual([
      'Thu',
      'Fri',
      'Sat',
      'Sun',
      'Mon',
      'Tue',
      'Wed',
    ]);
    expect(week.days.map((day) => day.isWeekend)).toEqual([
      false,
      false,
      true,
      true,
      false,
      false,
      false,
    ]);
    expect(week.days[0]).toMatchObject({ label: 'Thu Nov 26', date: '26', isToday: true });
    expect(week.days[0]?.blocks.map((block) => block.title)).toEqual([
      'standup',
      'northwind',
      'Focus',
      'review',
      'Busy',
    ]);
    expect(week.days[1]?.blocks.map((block) => block.key)).toEqual(['tomorrow']);
  });

  it('leaves the days before the shown day out', () => {
    const earlier = eventOf({ id: 'earlier', start: NOW - 24 * 60 * MINUTE, minutes: 60 });
    const week = calendarWeekOf({
      events: [earlier],
      roles: ROLES,
      now: NOW,
      shown: SHOWN,
      days: 7,
    });
    expect(week.days.flatMap((day) => day.blocks)).toEqual([]);
    expect(week.isEmpty).toBe(true);
  });

  it('fades what already ended and labels each block with its start', () => {
    const week = calendarWeekOf({ events: EVENTS, roles: ROLES, now: NOW, shown: SHOWN, days: 7 });
    const blocks = week.days[0]?.blocks ?? [];
    expect(blocks.some((block) => block.phase === 'past')).toBe(true);
    expect(blocks.every((block) => /^\d\d:\d\d$/.test(block.timeLabel))).toBe(true);
  });

  it('follows the shown day to another range', () => {
    const next = dayStartOf({ at: NOW, dayOffset: 7 });
    const week = calendarWeekOf({ events: EVENTS, roles: ROLES, now: NOW, shown: next, days: 7 });
    expect(week.days[0]?.label).toBe('Thu Dec 3');
    expect(week.days.some((day) => day.isToday)).toBe(false);
  });

  it('keeps a weekend event in its own column', () => {
    const saturday = eventOf({ id: 'sat', start: NOW + 2 * 24 * 60 * MINUTE, minutes: 60 });
    const week = calendarWeekOf({
      events: [saturday],
      roles: ROLES,
      now: NOW,
      shown: SHOWN,
      days: 7,
    });
    expect(week.days[2]?.blocks.map((block) => block.key)).toEqual(['sat']);
  });

  it('puts an all-day event in the strip of its day and keeps it out of the grid', () => {
    const birthday = allDayOf({ id: 'birthday', day: 27, title: 'Ana Acme birthday' });
    const week = calendarWeekOf({
      events: [birthday],
      roles: ROLES,
      now: NOW,
      shown: SHOWN,
      days: 7,
    });
    expect(week.isEmpty).toBe(false);
    expect(week.days[1]?.allDay?.map((item) => item.title)).toEqual(['Ana Acme birthday']);
    expect(week.days[1]?.allDay?.[0]?.ariaLabel).toBe('All day Ana Acme birthday');
    expect(week.days[1]?.blocks).toEqual([]);
    expect(week.days[0]?.allDay).toEqual([]);
  });

  it('spreads a multi-day all-day event over each day it covers', () => {
    const trip = {
      ...allDayOf({ id: 'trip', day: 24, title: 'Cascadia offsite' }),
      end: new Date(2026, 10, 26, 23, 59, 59).getTime(),
    };
    const tuesday = dayStartOf({ at: NOW, dayOffset: -2 });
    const week = calendarWeekOf({
      events: [trip],
      roles: ROLES,
      now: NOW,
      shown: tuesday,
      days: 7,
    });
    expect(week.days.map((day) => day.allDay?.length)).toEqual([1, 1, 1, 0, 0, 0, 0]);
  });

  it('keeps an all-day event on the weekend in its column, and not empty', () => {
    const holiday = allDayOf({ id: 'holiday', day: 28, title: 'Harborline day off' });
    const week = calendarWeekOf({
      events: [holiday],
      roles: ROLES,
      now: NOW,
      shown: SHOWN,
      days: 7,
    });
    expect(week.days[2]?.allDay?.length).toBe(1);
    expect(week.isEmpty).toBe(false);
  });

  it('says the week is empty only when nothing is timed or all day', () => {
    expect(
      calendarWeekOf({ events: [], roles: ROLES, now: NOW, shown: SHOWN, days: 7 }).isEmpty,
    ).toBe(true);
    expect(
      calendarWeekOf({ events: EVENTS, roles: ROLES, now: NOW, shown: SHOWN, days: 7 }).isEmpty,
    ).toBe(false);
  });

  it('titles a busy only all-day event Busy', () => {
    const busy = { ...allDayOf({ id: 'away', day: 25, title: '' }), isBusyOnly: true };
    const wednesday = dayStartOf({ at: NOW, dayOffset: -1 });
    const week = calendarWeekOf({
      events: [busy],
      roles: ROLES,
      now: NOW,
      shown: wednesday,
      days: 7,
    });
    expect(week.days[0]?.allDay?.[0]).toMatchObject({ title: 'Busy', isQuiet: true });
  });
});
