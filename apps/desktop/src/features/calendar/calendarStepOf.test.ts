import { describe, expect, it } from 'vitest';
import { calendarStepOf, type StepDirection } from './calendarStepOf';
import { calendarWeekOf } from './calendarWeekOf';
import { dayStartOf } from './dayStartOf';
import { visibleDaysOf } from './visibleDaysOf';

const SUNDAY_SHOWN = new Date(2026, 2, 1).getTime();
const DAYS_TO_WALK = 6;

type WindowParams = {
  readonly shown: number;
};

const windowOf = ({ shown }: WindowParams): ReadonlyArray<number> => {
  const week = calendarWeekOf({ events: [], roles: [], now: shown, shown }).days;
  return visibleDaysOf({ week, count: 3, shown }).map((day) => Number(day.key));
};

type WalkParams = {
  readonly from: number;
  readonly direction: StepDirection;
};

const walk = ({ from, direction }: WalkParams): ReadonlyArray<ReadonlyArray<number>> => {
  const windows: Array<ReadonlyArray<number>> = [windowOf({ shown: from })];
  let shown = from;
  for (let step = 0; step < DAYS_TO_WALK; step += 1) {
    shown = calendarStepOf({ shown, span: 'week', days: 3, direction });
    windows.push(windowOf({ shown }));
  }
  return windows;
};

type GapParams = {
  readonly previous: ReadonlyArray<number>;
  readonly next: ReadonlyArray<number>;
  readonly direction: StepDirection;
};

const isGapBetween = ({ previous, next, direction }: GapParams): boolean => {
  const edge = direction === 1 ? previous[previous.length - 1] : previous[0];
  const reached = direction === 1 ? next[0] : next[next.length - 1];
  if (edge === undefined || reached === undefined) {
    return true;
  }
  const neighbour = dayStartOf({ at: edge, dayOffset: direction });
  return direction === 1 ? reached > neighbour : reached < neighbour;
};

describe('calendarStepOf in the three day view', () => {
  it('shows Monday after a window that ends on Sunday', () => {
    const sunday = SUNDAY_SHOWN;
    expect(new Date(sunday).getDay()).toBe(0);

    const next = calendarStepOf({ shown: sunday, span: 'week', days: 3, direction: 1 });

    expect(windowOf({ shown: next }).map(Number)).toContain(
      dayStartOf({ at: sunday, dayOffset: 1 }),
    );
  });

  it.each([1, -1] as const)('never skips a date when it pages with direction %i', (direction) => {
    for (let offset = 0; offset < 7; offset += 1) {
      const windows = walk({
        from: dayStartOf({ at: SUNDAY_SHOWN, dayOffset: offset }),
        direction,
      });
      windows.slice(1).forEach((next, index) => {
        const previous = windows[index];
        expect(previous).toBeDefined();
        expect(isGapBetween({ previous: previous ?? [], next, direction })).toBe(false);
      });
    }
  });

  it.each([1, -1] as const)('always moves with direction %i', (direction) => {
    for (let offset = 0; offset < 7; offset += 1) {
      const from = dayStartOf({ at: SUNDAY_SHOWN, dayOffset: offset });
      const to = calendarStepOf({ shown: from, span: 'week', days: 3, direction });
      expect(Math.sign(to - from)).toBe(direction);
    }
  });

  it('keeps a week of seven and five days and a single day on their own step', () => {
    const from = dayStartOf({ at: SUNDAY_SHOWN, dayOffset: 2 });
    expect(calendarStepOf({ shown: from, span: 'week', days: 7, direction: 1 })).toBe(
      dayStartOf({ at: from, dayOffset: 7 }),
    );
    expect(calendarStepOf({ shown: from, span: 'week', days: 5, direction: -1 })).toBe(
      dayStartOf({ at: from, dayOffset: -7 }),
    );
    expect(calendarStepOf({ shown: from, span: 'day', days: 3, direction: 1 })).toBe(
      dayStartOf({ at: from, dayOffset: 1 }),
    );
  });
});
