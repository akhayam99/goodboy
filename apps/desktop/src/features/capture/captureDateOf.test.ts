// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { captureDateOf } from './captureDateOf';

const NOW = new Date(2026, 11, 26, 10, 0).getTime();

type AtParams = {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute?: number;
};

const at = ({ year, month, day, hour, minute = 0 }: AtParams): number =>
  new Date(year, month - 1, day, hour, minute).getTime();

describe('captureDateOf', () => {
  it.each([
    ['4 February', { year: 2027, month: 2, day: 4, hour: 9 }],
    ['4 February at 9:30', { year: 2027, month: 2, day: 4, hour: 9, minute: 30 }],
    ['il 4 febbraio', { year: 2027, month: 2, day: 4, hour: 9 }],
    ['tomorrow at 11:15', { year: 2026, month: 12, day: 27, hour: 11, minute: 15 }],
  ])('reads %s', (text, date) => {
    expect(captureDateOf({ text, now: NOW })?.dueAt).toBe(at(date));
  });

  it('writes the year when it is another one, so a wrong date is seen', () => {
    expect(captureDateOf({ text: '4 February', now: NOW })?.words).toMatch(/2027/);
    expect(captureDateOf({ text: 'today at 18:00', now: NOW })?.words).toMatch(/^Today, 18:00$/);
  });

  it.each(['', 'some day', 'note: tomorrow', 'remind me'])('finds no date in "%s"', (text) => {
    expect(captureDateOf({ text, now: NOW })).toBeNull();
  });
});
