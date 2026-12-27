// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { sinceOf } from './sinceOf';

type AtParams = {
  readonly day: number;
  readonly hour: number;
  readonly month?: number;
};

const at = ({ day, hour, month = 9 }: AtParams): number =>
  new Date(2026, month, day, hour).getTime();

describe('sinceOf', () => {
  it('keeps the night in the morning, and the whole day after noon', () => {
    expect(sinceOf({ now: at({ day: 5, hour: 8 }), lastDayMs: null })).toEqual({
      atMs: at({ day: 4, hour: 0 }),
      words: 'since yesterday',
    });
    expect(sinceOf({ now: at({ day: 5, hour: 15 }), lastDayMs: null })).toEqual({
      atMs: at({ day: 5, hour: 0 }),
      words: 'today',
    });
  });

  it('goes back to the last day you were here, for the whole day you come back', () => {
    const monday = at({ day: 5, hour: 0 });
    expect(sinceOf({ now: at({ day: 9, hour: 9 }), lastDayMs: monday })).toEqual({
      atMs: monday,
      words: 'since Monday',
    });
    expect(sinceOf({ now: at({ day: 9, hour: 17 }), lastDayMs: monday }).words).toBe(
      'since Monday',
    );
    expect(sinceOf({ now: at({ day: 12, hour: 9 }), lastDayMs: monday })).toEqual({
      atMs: monday,
      words: 'since Oct 5',
    });
  });

  it('never calls a weekday the same day one week ago, and keeps yesterday as it is', () => {
    const lastWeek = at({ day: 5, hour: 0 });
    expect(sinceOf({ now: at({ day: 11, hour: 9 }), lastDayMs: lastWeek }).words).toBe(
      'since Monday',
    );
    expect(sinceOf({ now: at({ day: 12, hour: 9 }), lastDayMs: lastWeek }).words).not.toBe(
      'since Monday',
    );
    expect(
      sinceOf({ now: at({ day: 9, hour: 15 }), lastDayMs: at({ day: 8, hour: 0 }) }).words,
    ).toBe('today');
  });

  it('starts at midnight of the clock over a month and over daylight saving', () => {
    expect(sinceOf({ now: at({ day: 1, hour: 0 }), lastDayMs: null }).atMs).toBe(
      at({ month: 8, day: 30, hour: 0 }),
    );
    for (const [month, day] of [
      [9, 26],
      [2, 30],
      [2, 9],
      [10, 2],
    ] as const) {
      const start = new Date(sinceOf({ now: at({ month, day, hour: 9 }), lastDayMs: null }).atMs);
      expect([start.getHours(), start.getDate()]).toEqual([
        0,
        new Date(2026, month, day - 1).getDate(),
      ]);
    }
  });
});
