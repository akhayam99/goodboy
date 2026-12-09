import type { WeekGridDay } from '@goodboy/ui';
import { describe, expect, it } from 'vitest';
import { moreRowsOf } from './moreRowsOf';

const DAY: WeekGridDay = {
  key: 'thu',
  label: 'Thu 10 Dec',
  weekday: 'Thu',
  date: '10',
  isToday: false,
  isWeekend: false,
  allDay: [
    {
      key: 'offsite',
      title: 'Northwind offsite',
      color: 'var(--color-identity-3)',
      ariaLabel: 'All day Northwind offsite',
    },
  ],
  blocks: [
    {
      key: 'b',
      title: 'Harborline crit',
      startMinute: 615,
      endMinute: 705,
      timeLabel: '10:15',
      color: 'var(--color-identity-2)',
      ariaLabel: '10:15 Harborline crit',
    },
    {
      key: 'a',
      title: 'Acme sync',
      startMinute: 600,
      endMinute: 630,
      timeLabel: '10:00',
      color: 'var(--color-identity-1)',
      ariaLabel: '10:00 Acme sync',
    },
    {
      key: 'c',
      title: 'Discord call',
      startMinute: 605,
      endMinute: 645,
      timeLabel: '10:05',
      color: 'var(--color-faint-foreground)',
      isListened: true,
      ariaLabel: '10:05 Discord call',
    },
  ],
};

describe('moreRowsOf', () => {
  it('lists the meetings of the pile in time order with their duration and heard mark', () => {
    const list = moreRowsOf({ day: DAY, keys: ['a', 'b', 'c'] });

    expect(list?.title).toBe('Thu 10 Dec');
    expect(list?.summary).toBe('3 meetings between 10:00 and 11:45');
    expect(list?.rows.map((row) => row.title)).toEqual([
      'Acme sync',
      'Discord call',
      'Harborline crit',
    ]);
    expect(list?.rows.map((row) => row.durationLabel)).toEqual(['30m', '40m', '1h 30m']);
    expect(list?.rows[1]?.isListened).toBe(true);
  });

  it('puts the all day events first and names them without a time range', () => {
    const list = moreRowsOf({ day: DAY, keys: ['offsite'] });

    expect(list?.summary).toBe('1 meeting all day');
    expect(list?.rows[0]).toMatchObject({ timeLabel: 'All day', durationLabel: null });
  });

  it('returns nothing when the day or its blocks are gone', () => {
    expect(moreRowsOf({ day: undefined, keys: ['a'] })).toBeNull();
    expect(moreRowsOf({ day: DAY, keys: ['gone'] })).toBeNull();
  });
});
