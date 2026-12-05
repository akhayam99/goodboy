import { describe, expect, it } from 'vitest';
import {
  brandId,
  type CalendarEvent,
  type CalendarRoleEntry,
  type CalendarSourceId,
} from '@goodboy/types';
import { calendarStepOf } from './calendarStepOf';
import { calendarViewOf } from './calendarViewOf';
import { calendarWindowOf } from './calendarWindowOf';
import { dayStartOf } from './dayStartOf';
import { hiddenRowsOf } from './hiddenRowsOf';
import { monthCellsOf } from './monthCellsOf';
import { calendarWeekOf } from './calendarWeekOf';
import { visibleDaysOf } from './visibleDaysOf';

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

const week = () =>
  calendarWeekOf({
    events: [eventOf({ id: 'sync', day: 2, hour: 10 })],
    roles: ROLES,
    now: NOW,
    shown: SHOWN,
  }).days;

describe('visibleDaysOf', () => {
  it('keeps seven, five, three around the shown day, or one', () => {
    expect(visibleDaysOf({ week: week(), count: 7, shown: SHOWN })).toHaveLength(7);
    expect(visibleDaysOf({ week: week(), count: 5, shown: SHOWN }).map((day) => day.date)).toEqual([
      '30',
      '1',
      '2',
      '3',
      '4',
    ]);
    expect(visibleDaysOf({ week: week(), count: 3, shown: SHOWN }).map((day) => day.date)).toEqual([
      '1',
      '2',
      '3',
    ]);
    expect(visibleDaysOf({ week: week(), count: 1, shown: SHOWN }).map((day) => day.date)).toEqual([
      '2',
    ]);
  });

  it('keeps the three days inside the week at either end', () => {
    const monday = dayStartOf({ at: new Date(2026, 10, 30).getTime() });
    const sunday = dayStartOf({ at: new Date(2026, 11, 6).getTime() });

    expect(visibleDaysOf({ week: week(), count: 3, shown: monday }).map((day) => day.date)).toEqual(
      ['30', '1', '2'],
    );
    expect(visibleDaysOf({ week: week(), count: 3, shown: sunday }).map((day) => day.date)).toEqual(
      ['4', '5', '6'],
    );
  });
});

describe('calendarWindowOf', () => {
  it('opens 07:00 to 21:00 and scrolls to an hour before the first timed event', () => {
    const days = visibleDaysOf({ week: week(), count: 7, shown: SHOWN });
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
    }).days;

    expect(calendarWindowOf({ days, now: NOW }).scrollToMinute).toBe(8 * 60);
  });
});

describe('calendarStepOf', () => {
  it('steps a week in Week, three days in a three day window, a day in Day', () => {
    expect(calendarStepOf({ shown: SHOWN, span: 'week', days: 7, direction: 1 })).toBe(
      dayStartOf({ at: SHOWN, dayOffset: 7 }),
    );
    expect(calendarStepOf({ shown: SHOWN, span: 'week', days: 5, direction: -1 })).toBe(
      dayStartOf({ at: SHOWN, dayOffset: -7 }),
    );
    expect(calendarStepOf({ shown: SHOWN, span: 'week', days: 3, direction: 1 })).toBe(
      dayStartOf({ at: SHOWN, dayOffset: 3 }),
    );
    expect(calendarStepOf({ shown: SHOWN, span: 'day', days: 1, direction: 1 })).toBe(
      dayStartOf({ at: SHOWN, dayOffset: 1 }),
    );
  });
});

describe('monthCellsOf', () => {
  it('draws six weeks from the Monday on or before the first, marking today and the shown week', () => {
    const month = new Date(2026, 11, 1).getTime();
    const cells = monthCellsOf({ month, shown: SHOWN, today: SHOWN });

    expect(cells).toHaveLength(42);
    expect(cells[0]).toMatchObject({ date: 30, isOutside: true });
    expect(cells.find((cell) => cell.isToday)?.date).toBe(2);
    expect(cells.filter((cell) => cell.isInShownWeek).map((cell) => cell.date)).toEqual([
      30, 1, 2, 3, 4, 5, 6,
    ]);
  });
});

describe('hiddenRowsOf', () => {
  it('lists the folded meetings by start, titled by their role', () => {
    const rows = hiddenRowsOf({
      events: [eventOf({ id: 'b', day: 2, hour: 15 }), eventOf({ id: 'a', day: 2, hour: 14 })],
      roles: ROLES,
      keys: ['a', 'b'],
    });

    expect(rows.map((row) => row.title)).toEqual(['a', 'b']);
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

  it('names the range on screen, five days included', () => {
    expect(viewOf({ contentWidth: 1546 }).rangeLabel).toBe('Mon Nov 30 to Sun Dec 6');
    expect(viewOf({ contentWidth: 650 }).rangeLabel).toBe('Mon Nov 30 to Fri Dec 4');
    expect(viewOf({ contentWidth: 1546, span: 'day' }).rangeLabel).toBe('Wed Dec 2');
  });

  it('says how many weekend meetings five days leave out', () => {
    expect(viewOf({ contentWidth: 650 }).weekendNote).toBe('+1 on Sat, Sun');
    expect(viewOf({ contentWidth: 1546 }).weekendNote).toBeNull();
  });

  it('keeps the day column at 880 and the grid at the page width minus the rail', () => {
    expect(viewOf({ contentWidth: 1546, span: 'day' }).gridWidth).toBe(52 + 880);
    expect(viewOf({ contentWidth: 1546 }).gridWidth).toBe(1546 - 216);
    expect(viewOf({ contentWidth: 900 }).gridWidth).toBe(900);
  });

  it('changes the scroll key with the days and the view', () => {
    const first = viewOf({ contentWidth: 1546 }).scrollKey;

    expect(viewOf({ contentWidth: 1546, span: 'day' }).scrollKey).not.toBe(first);
    expect(viewOf({ contentWidth: 1546 }).scrollKey).toBe(first);
  });
});

describe('an all day meeting that was cancelled', () => {
  it('stays on its day, quiet and struck, and says it is cancelled', () => {
    const offsite: CalendarEvent = {
      ...eventOf({ id: 'Northwind offsite', day: 2, hour: 0, minutes: 24 * 60 }),
      isAllDay: true,
      status: 'cancelled',
    };
    const days = calendarWeekOf({ events: [offsite], roles: ROLES, now: NOW, shown: SHOWN }).days;
    const item = days.flatMap((day) => day.allDay ?? [])[0];

    expect(item).toMatchObject({
      isQuiet: true,
      isStruck: true,
      ariaLabel: 'All day Northwind offsite, cancelled',
    });
  });
});
