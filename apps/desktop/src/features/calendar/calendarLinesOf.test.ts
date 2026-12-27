import { describe, expect, it } from 'vitest';
import type { ReminderEntry } from '@goodboy/types';
import { noteEntryOf } from '../capture/testing/noteEntryOf';
import { calendarLinesOf } from './calendarLinesOf';

type AtParams = {
  readonly day: number;
  readonly hour?: number;
  readonly minute?: number;
};

type LinesParams = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly day?: number;
};

const at = ({ day, hour = 0, minute = 0 }: AtParams): number =>
  new Date(2026, 11, day, hour, minute).getTime();

const NOW = at({ day: 28, hour: 10, minute: 30 });

const lines = ({ entries, day = 28 }: LinesParams) =>
  calendarLinesOf({ entries, dayStart: at({ day }), now: NOW });

describe('calendarLinesOf', () => {
  it('draws what still has an hour ahead on that day, by its moved time', () => {
    const entries = [
      noteEntryOf({ id: 'today', text: 'Call Robin', dueAt: at({ day: 28, hour: 17, minute: 5 }) }),
      noteEntryOf({ id: 'late', dueAt: at({ day: 28, hour: 9 }) }),
      noteEntryOf({ id: 'done', dueAt: at({ day: 28, hour: 18 }), doneAt: 1 }),
      noteEntryOf({ id: 'no-hour' }),
      noteEntryOf({ id: 'waits', trigger: 'ci_green' }),
      noteEntryOf({
        id: 'moved',
        text: 'Moved',
        dueAt: at({ day: 27, hour: 9 }),
        snoozedUntil: at({ day: 29, hour: 9 }),
      }),
    ];

    expect(lines({ entries })).toEqual([
      {
        key: 'today',
        title: 'Call Robin',
        minute: 17 * 60 + 5,
        tooltip: 'Call Robin, 17:05',
        ariaLabel: '17:05 Reminder: Call Robin',
        isRepeated: false,
      },
    ]);
    expect(lines({ entries, day: 29 }).map(({ key }) => key)).toEqual(['moved']);
    expect(lines({ entries, day: 27 })).toEqual([]);
  });

  it('stands on each day it comes back, from the next one on', () => {
    const entries = [
      noteEntryOf({
        id: 'weekdays',
        trigger: 'time',
        dueAt: at({ day: 25, hour: 9 }),
        repeatRule: 'weekday@540',
      }),
    ];
    const days = [27, 28, 29, 30, 31].map((day) => lines({ entries, day }).length);

    expect(days).toEqual([0, 0, 1, 1, 1]);
    expect(lines({ entries, day: 29 })[0]?.isRepeated).toBe(true);
  });

  it('stands on the day it was moved to, and on its next days', () => {
    const entries = [
      noteEntryOf({
        id: 'daily',
        trigger: 'time',
        dueAt: at({ day: 28, hour: 9 }),
        snoozedUntil: at({ day: 29, hour: 14 }),
        repeatRule: 'day@540',
      }),
    ];

    expect([29, 30].map((day) => lines({ entries, day }).map(({ minute }) => minute))).toEqual([
      [840],
      [540],
    ]);
  });

  it('makes one line of ten that stand on the same hour, and names the first three', () => {
    const entries = Array.from({ length: 10 }, (_, index) =>
      noteEntryOf({
        id: `line-${index}`,
        text: `Note ${index}`,
        dueAt: at({ day: 29, hour: 9 }),
        createdAt: index,
      }),
    );

    expect(lines({ entries, day: 29 })).toEqual([
      {
        key: 'several:line-0',
        title: '10 reminders',
        minute: 540,
        tooltip: '09:00 Note 0, Note 1, Note 2, and 7 more',
        ariaLabel: '09:00 10 reminders: Note 0, Note 1, Note 2, and 7 more',
        isRepeated: false,
      },
    ]);
  });

  it('keeps a line that is 21 minutes away on its own', () => {
    const entries = [0, 20, 21, 42].map((minute) =>
      noteEntryOf({ id: `m-${minute}`, dueAt: at({ day: 29, hour: 9, minute }) }),
    );

    expect(lines({ entries, day: 29 }).map(({ key, minute }) => [key, minute])).toEqual([
      ['several:m-0', 540],
      ['m-21', 561],
      ['m-42', 582],
    ]);
  });

  it('keeps a line of 23:58 inside the day, and cuts a title of 5,000 letters', () => {
    const [line] = lines({
      entries: [
        noteEntryOf({
          id: 'night',
          text: 'x'.repeat(5_000),
          dueAt: at({ day: 29, hour: 23, minute: 58 }),
        }),
      ],
      day: 29,
    });

    expect(line?.minute).toBe(24 * 60 - 21);
    expect(line?.title).toHaveLength(123);
  });

  it('keeps the hour on the wall on the day the clock changes', () => {
    const dayStart = new Date(2026, 9, 25).getTime();
    const dueAt = new Date(2026, 9, 25, 9).getTime();
    const [line] = calendarLinesOf({
      entries: [noteEntryOf({ id: 'autumn', dueAt })],
      dayStart,
      now: dayStart - 1,
    });

    expect(line?.minute).toBe(540);
  });
});
