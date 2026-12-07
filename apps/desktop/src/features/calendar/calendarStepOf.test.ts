import { describe, expect, it } from 'vitest';
import { calendarStepOf } from './calendarStepOf';
import { dayStartOf } from './dayStartOf';

const WEDNESDAY = dayStartOf({ at: new Date(2026, 11, 2).getTime() });

describe('calendarStepOf', () => {
  it('steps the days on screen: seven, five or three in Week, one in Day', () => {
    expect(calendarStepOf({ shown: WEDNESDAY, days: 7, direction: 1 })).toBe(
      dayStartOf({ at: WEDNESDAY, dayOffset: 7 }),
    );
    expect(calendarStepOf({ shown: WEDNESDAY, days: 5, direction: -1 })).toBe(
      dayStartOf({ at: WEDNESDAY, dayOffset: -5 }),
    );
    expect(calendarStepOf({ shown: WEDNESDAY, days: 3, direction: 1 })).toBe(
      dayStartOf({ at: WEDNESDAY, dayOffset: 3 }),
    );
    expect(calendarStepOf({ shown: WEDNESDAY, days: 1, direction: -1 })).toBe(
      dayStartOf({ at: WEDNESDAY, dayOffset: -1 }),
    );
  });

  it('returns to the same day after a step forward and a step back', () => {
    const forward = calendarStepOf({ shown: WEDNESDAY, days: 7, direction: 1 });

    expect(calendarStepOf({ shown: forward, days: 7, direction: -1 })).toBe(WEDNESDAY);
  });

  it('crosses a month boundary on a whole day', () => {
    const lastOfNovember = dayStartOf({ at: new Date(2026, 10, 30).getTime() });
    const next = calendarStepOf({ shown: lastOfNovember, days: 1, direction: 1 });

    expect(new Date(next).getMonth()).toBe(11);
    expect(new Date(next).getDate()).toBe(1);
    expect(new Date(next).getHours()).toBe(0);
  });

  it('lands on midnight when the step crosses a daylight saving change', () => {
    const beforeChange = dayStartOf({ at: new Date(2026, 9, 21).getTime() });
    const after = calendarStepOf({ shown: beforeChange, days: 7, direction: 1 });

    expect(new Date(after).getDate()).toBe(28);
    expect(new Date(after).getHours()).toBe(0);
  });
});
