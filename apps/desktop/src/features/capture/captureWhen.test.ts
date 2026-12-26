import { describe, expect, it } from 'vitest';
import { captureDayOf } from './captureDayOf';
import { captureWhenOf } from './captureWhenOf';

const NOW = new Date(2026, 11, 26, 16, 40).getTime();

type AtParams = {
  readonly month?: number;
  readonly day: number;
  readonly year?: number;
};

const at = ({ month = 11, day, year = 2026 }: AtParams): number =>
  new Date(year, month, day, 9, 0).getTime();

describe('the words of a day', () => {
  it.each([
    [at({ day: 25 }), 'Yesterday'],
    [at({ day: 26 }), 'Today'],
    [at({ day: 27 }), 'Tomorrow'],
    [at({ day: 28 }), 'Monday'],
    [at({ day: 32 }), 'Friday'],
    [at({ day: 23 }), 'Wed Dec 23'],
    [at({ month: 1, day: 4, year: 2027 }), 'Thu Feb 4, 2027'],
    [at({ day: 24, year: 2027 }), 'Fri Dec 24, 2027'],
  ])('names %s as %s', (when, word) => {
    expect(captureDayOf({ at: when, now: NOW })).toBe(word);
  });

  it('never calls the same weekday a week away by its bare name', () => {
    expect(captureDayOf({ at: at({ month: 0, day: 2, year: 2027 }), now: NOW })).toBe(
      'Sat Jan 2, 2027',
    );
  });

  it('counts days by the calendar over a clock change', () => {
    const now = new Date(2026, 9, 24, 23, 59).getTime();
    expect(captureDayOf({ at: new Date(2026, 9, 25, 9, 0).getTime(), now })).toBe('Tomorrow');
    expect(captureDayOf({ at: new Date(2026, 9, 26, 0, 0).getTime(), now })).toBe('Monday');
  });

  it('reads in a sentence', () => {
    expect(captureWhenOf({ at: at({ day: 27 }), now: NOW, isInSentence: true })).toBe(
      'tomorrow at 09:00',
    );
    expect(captureWhenOf({ at: at({ day: 28 }), now: NOW, isInSentence: true })).toBe(
      'on Monday at 09:00',
    );
    expect(captureWhenOf({ at: at({ day: 28 }), now: NOW })).toBe('Monday 09:00');
  });
});
