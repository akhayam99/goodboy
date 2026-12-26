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
    expect(sinceOf({ now: at({ day: 5, hour: 8 }) })).toEqual({
      atMs: at({ day: 4, hour: 0 }),
      words: 'since yesterday',
    });
    expect(sinceOf({ now: at({ day: 5, hour: 15 }) })).toEqual({
      atMs: at({ day: 5, hour: 0 }),
      words: 'today',
    });
  });

  it('starts at midnight of the clock over a month and over daylight saving', () => {
    expect(sinceOf({ now: at({ day: 1, hour: 0 }) }).atMs).toBe(at({ month: 8, day: 30, hour: 0 }));
    for (const [month, day] of [
      [9, 26],
      [2, 30],
      [2, 9],
      [10, 2],
    ] as const) {
      const start = new Date(sinceOf({ now: at({ month, day, hour: 9 }) }).atMs);
      expect([start.getHours(), start.getDate()]).toEqual([
        0,
        new Date(2026, month, day - 1).getDate(),
      ]);
    }
  });
});
