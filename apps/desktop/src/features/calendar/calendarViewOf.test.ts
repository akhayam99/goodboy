import { describe, expect, it } from 'vitest';
import {
  brandId,
  type CalendarEvent,
  type CalendarRoleEntry,
  type CalendarSourceId,
} from '@goodboy/types';
import { calendarViewOf } from './calendarViewOf';
import { calendarWindowOf } from './calendarWindowOf';
import { dayStartOf } from './dayStartOf';
import { monthCellsOf } from './monthCellsOf';
import { calendarWeekOf } from './calendarWeekOf';

const SOURCE = brandId<CalendarSourceId>({ value: 'mac' });
const NOW = new Date(2026, 11, 2, 11, 20).getTime();
const SHOWN = dayStartOf({ at: NOW });
const ROLES: ReadonlyArray<CalendarRoleEntry> = [];
const HOUR_MS = 3_600_000;

type EventParams = {
  readonly id: string;
  readonly day: number;
  readonly hour: number;
  readonly minutes?: number;
};

const eventOf = ({ id, day, hour, minutes = 60 }: EventParams): CalendarEvent => {
  const start = new Date(2026, 11, day, hour).getTime();
  return {
    id,
    sourceId: SOURCE,
    calendarId: 'harborline',
    uid: id,
    title: id,
    start,
    end: start + (minutes * HOUR_MS) / 60,
    isAllDay: false,
    location: null,
    callLink: null,
    isCallLinkTrusted: false,
    attendees: [],
    status: 'confirmed',
    isBusyOnly: false,
  };
};

type DaysParams = {
  readonly count: number;
  readonly shown: number;
};

const daysOf = ({ count, shown }: DaysParams) =>
  calendarWeekOf({
    events: [eventOf({ id: 'sync', day: 2, hour: 10 })],
    roles: ROLES,
    now: NOW,
    shown,
    days: count,
  }).days;

describe('calendarWeekOf', () => {
  it('starts on the shown day and runs forward by the count', () => {
    expect(daysOf({ count: 7, shown: SHOWN }).map((day) => day.date)).toEqual([
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
    ]);
    expect(daysOf({ count: 3, shown: SHOWN }).map((day) => day.date)).toEqual(['2', '3', '4']);
    expect(daysOf({ count: 1, shown: SHOWN }).map((day) => day.date)).toEqual(['2']);
  });

  it('marks today and the real weekend wherever the range starts', () => {
    const days = daysOf({ count: 7, shown: SHOWN });

    expect(days.map((day) => day.isToday)).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(days.map((day) => day.isWeekend)).toEqual([
      false,
      false,
      false,
      true,
      true,
      false,
      false,
    ]);
  });

  it('crosses a month boundary without a gap', () => {
    const shown = dayStartOf({ at: new Date(2026, 10, 28).getTime() });

    expect(daysOf({ count: 7, shown }).map((day) => day.date)).toEqual([
      '28',
      '29',
      '30',
      '1',
      '2',
      '3',
      '4',
    ]);
  });

  it('keeps seven distinct days across a daylight saving change', () => {
    const shown = dayStartOf({ at: new Date(2026, 9, 21).getTime() });
    const keys = daysOf({ count: 7, shown }).map((day) => day.key);

    expect(new Set(keys).size).toBe(7);
    expect(keys.map((key) => new Date(Number(key)).getHours())).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
});

describe('calendarWindowOf', () => {
  it('opens 07:00 to 21:00 and scrolls to an hour before the first timed event', () => {
    const days = daysOf({ count: 7, shown: SHOWN });
    const window = calendarWindowOf({ days, now: NOW });

    expect(window).toMatchObject({
      fromMinute: 420,
      toMinute: 1260,
      nowMinute: 11 * 60 + 20,
      scrollToMinute: 9 * 60,
    });
  });

  it('grows to the earliest and latest meeting and to the now line', () => {
    const early = eventOf({ id: 'early', day: 2, hour: 5 });
    const late = eventOf({ id: 'late', day: 2, hour: 22, minutes: 90 });
    const days = calendarWeekOf({
      events: [early, late],
      roles: ROLES,
      now: NOW,
      shown: SHOWN,
      days: 7,
    }).days;

    const window = calendarWindowOf({ days, now: NOW });

    expect(window.fromMinute).toBe(300);
    expect(window.toMinute).toBe(1440);
  });

  it('draws no now line and scrolls to the first meeting when today is not shown', () => {
    const next = dayStartOf({ at: NOW, dayOffset: 7 });
    const days = calendarWeekOf({
      events: [eventOf({ id: 'later', day: 10, hour: 14 })],
      roles: ROLES,
      now: NOW,
      shown: next,
      days: 7,
    }).days;

    const window = calendarWindowOf({ days, now: NOW });

    expect(window.nowMinute).toBeNull();
    expect(window.nowLabel).toBeNull();
    expect(window.scrollToMinute).toBe(13 * 60);
  });

  it('scrolls to the working hours when nothing is planned', () => {
    const days = calendarWeekOf({
      events: [],
      roles: ROLES,
      now: NOW,
      shown: SHOWN + 7 * 86_400_000,
      days: 7,
    }).days;

    expect(calendarWindowOf({ days, now: NOW }).scrollToMinute).toBe(8 * 60);
  });
});

describe('monthCellsOf', () => {
  it('draws six weeks from the Monday on or before the first, marking today, the past and the shown days', () => {
    const month = new Date(2026, 11, 1).getTime();
    const cells = monthCellsOf({ month, shown: SHOWN, days: 7, today: SHOWN });

    expect(cells).toHaveLength(42);
    expect(cells[0]).toMatchObject({ date: 30, isOutside: true });
    expect(cells.find((cell) => cell.isToday)?.date).toBe(2);
    expect(cells.filter((cell) => cell.isPast).map((cell) => cell.date)).toEqual([30, 1]);
    expect(cells.filter((cell) => cell.isInShownRange).map((cell) => cell.date)).toEqual([
      2, 3, 4, 5, 6, 7, 8,
    ]);
  });
});

describe('calendarViewOf', () => {
  const eventsOf = (): ReadonlyArray<CalendarEvent> => [
    eventOf({ id: 'sync', day: 2, hour: 10 }),
    eventOf({ id: 'sat', day: 5, hour: 11 }),
  ];

  type ViewParams = {
    readonly contentWidth: number;
    readonly span?: 'day' | 'week';
  };

  const viewOf = ({ contentWidth, span = 'week' }: ViewParams) =>
    calendarViewOf({
      events: eventsOf(),
      roles: ROLES,
      now: NOW,
      shown: SHOWN,
      span,
      contentWidth,
    });

  it('names the range on screen from the shown day, fewer days when the page is narrow', () => {
    expect(viewOf({ contentWidth: 1546 }).rangeLabel).toBe('Wed Dec 2 to Tue Dec 8');
    expect(viewOf({ contentWidth: 650 }).rangeLabel).toBe('Wed Dec 2 to Sun Dec 6');
    expect(viewOf({ contentWidth: 500 }).rangeLabel).toBe('Wed Dec 2 to Fri Dec 4');
    expect(viewOf({ contentWidth: 1546, span: 'day' }).rangeLabel).toBe('Wed Dec 2');
  });

  it('has a short name for the range, with the second month only when it changes', () => {
    expect(viewOf({ contentWidth: 650 }).shortRange).toEqual({
      month: 'Dec',
      day: '2',
      end: '6',
    });
    expect(viewOf({ contentWidth: 1546, span: 'day' }).shortRange).toEqual({
      month: 'Dec',
      day: '2',
      end: null,
    });
    const acrossMonths = calendarViewOf({
      events: [],
      roles: ROLES,
      now: NOW,
      shown: new Date(2026, 10, 28).getTime(),
      span: 'week',
      contentWidth: 1546,
    });
    expect(acrossMonths.shortRange).toEqual({ month: 'Nov', day: '28', end: 'Dec 4' });
  });

  it('shows the weekend as plain days in the row, never a note', () => {
    const days = viewOf({ contentWidth: 650 }).days;

    expect(days.map((day) => day.weekday)).toEqual(['Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  });

  it('keeps the day column at 880 and the grid at the page width', () => {
    expect(viewOf({ contentWidth: 1546, span: 'day' }).gridWidth).toBe(52 + 880);
    expect(viewOf({ contentWidth: 1546 }).gridWidth).toBe(1546);
    expect(viewOf({ contentWidth: 900 }).gridWidth).toBe(900);
  });

  it('changes the scroll key with the first day and the view', () => {
    const first = viewOf({ contentWidth: 1546 }).scrollKey;

    expect(viewOf({ contentWidth: 1546, span: 'day' }).scrollKey).not.toBe(first);
    expect(viewOf({ contentWidth: 1546 }).scrollKey).toBe(first);
  });

  it('keeps the scroll key when the page narrows and fewer days fit', () => {
    const wide = viewOf({ contentWidth: 1546 });
    const narrow = viewOf({ contentWidth: 620 });

    expect(narrow.days.length).toBeLessThan(wide.days.length);
    expect(narrow.scrollKey).toBe(wide.scrollKey);
  });
});

describe('time you hold for yourself', () => {
  it('marks busy and focus blocks as bands and a meeting as a meeting', () => {
    const roles: ReadonlyArray<CalendarRoleEntry> = [
      { sourceId: SOURCE, calendarId: 'focus', role: 'focus' },
    ];
    const events: ReadonlyArray<CalendarEvent> = [
      eventOf({ id: 'Harborline sync', day: 2, hour: 10 }),
      { ...eventOf({ id: 'Focus time', day: 2, hour: 10 }), calendarId: 'focus' },
      { ...eventOf({ id: 'Dentist', day: 2, hour: 15 }), isBusyOnly: true },
    ];
    const blocks = calendarWeekOf({ events, roles, now: NOW, shown: SHOWN, days: 1 }).days.flatMap(
      (day) => day.blocks,
    );

    expect(blocks.map((block) => [block.key, block.isBand])).toEqual([
      ['Harborline sync', false],
      ['Focus time', true],
      ['Dentist', true],
    ]);
  });
});

describe('an all day meeting that was cancelled', () => {
  it('stays on its day, quiet and struck, and says it is cancelled', () => {
    const offsite: CalendarEvent = {
      ...eventOf({ id: 'Northwind offsite', day: 2, hour: 0, minutes: 24 * 60 }),
      isAllDay: true,
      status: 'cancelled',
    };
    const days = calendarWeekOf({
      events: [offsite],
      roles: ROLES,
      now: NOW,
      shown: SHOWN,
      days: 7,
    }).days;
    const item = days.flatMap((day) => day.allDay ?? [])[0];

    expect(item).toMatchObject({
      isQuiet: true,
      isStruck: true,
      ariaLabel: 'All day Northwind offsite, cancelled',
    });
  });
});
