import { describe, expect, it } from 'vitest';
import {
  CAL_COL_MIN_PX,
  CAL_GUTTER_PX,
  CAL_LANE_MIN_PX,
  CAL_MORE_PX,
  CAL_RAIL_GAP_PX,
  CAL_RAIL_PX,
  calendarFitOf,
  calendarLanesOf,
  type CalendarFit,
} from './calendarGeometry';

const WINDOW_CONTENT_WIDTHS: ReadonlyArray<readonly [string, number]> = [
  ['1024 closed', 874],
  ['1024 terminal', 474],
  ['1280 closed', 1098],
  ['1280 terminal', 698],
  ['1280 browser', 562],
  ['1440 closed', 1258],
  ['1440 terminal', 858],
  ['1440 browser', 562],
  ['1440 two tool panes', 470],
  ['1728 closed', 1546],
  ['1728 terminal', 1146],
  ['1728 browser', 826],
  ['1728 two tool panes', 766],
];

type ColumnParams = {
  readonly contentWidth: number;
  readonly fit: CalendarFit;
};

const weekdayColumnOf = ({ contentWidth, fit }: ColumnParams): number => {
  const railWidth = fit.hasRail ? CAL_RAIL_PX + CAL_RAIL_GAP_PX : 0;
  const grid = contentWidth - railWidth - CAL_GUTTER_PX;
  const weekdays = Math.min(fit.days, 5);
  const weekends = fit.days === 7 ? 2 * fit.weekendShare : 0;
  return grid / (weekdays + weekends);
};

describe('calendarFitOf', () => {
  it('keeps every weekday column at the floor from 360 to 1600 wide', () => {
    const narrow: Array<string> = [];
    for (let contentWidth = 360; contentWidth <= 1600; contentWidth += 4) {
      for (const hasWeekendEvents of [false, true]) {
        const fit = calendarFitOf({ contentWidth, hasWeekendEvents, span: 'week' });
        if (weekdayColumnOf({ contentWidth, fit }) < CAL_COL_MIN_PX) {
          narrow.push(`${contentWidth} ${String(hasWeekendEvents)}`);
        }
      }
    }

    expect(narrow).toEqual([]);
  });

  it.each(WINDOW_CONTENT_WIDTHS)('fits %s without a column under the floor', (_name, width) => {
    const fit = calendarFitOf({ contentWidth: width, hasWeekendEvents: false, span: 'week' });

    expect(weekdayColumnOf({ contentWidth: width, fit })).toBeGreaterThanOrEqual(CAL_COL_MIN_PX);
  });

  it.each([
    [1546, 7, true],
    [1052, 7, true],
    [1051, 7, false],
    [836, 7, false],
    [724, 7, false],
    [723, 5, false],
    [612, 5, false],
    [611, 3, false],
    [400, 3, false],
    [399, 1, false],
  ] as const)('shows %i wide as %i days with the rail %s', (contentWidth, days, hasRail) => {
    const fit = calendarFitOf({ contentWidth, hasWeekendEvents: false, span: 'week' });

    expect(fit.days).toBe(days);
    expect(fit.hasRail).toBe(hasRail);
  });

  it('widens a weekend that has meetings and halves an empty one when there is room', () => {
    const empty = calendarFitOf({ contentWidth: 900, hasWeekendEvents: false, span: 'week' });
    const used = calendarFitOf({ contentWidth: 900, hasWeekendEvents: true, span: 'week' });
    const tight = calendarFitOf({ contentWidth: 760, hasWeekendEvents: true, span: 'week' });

    expect(empty.weekendShare).toBe(0.5);
    expect(used.weekendShare).toBe(1);
    expect(tight.weekendShare).toBe(0.5);
  });

  it('folds the weekend into a note when five days show and the weekend has meetings', () => {
    const fit = calendarFitOf({ contentWidth: 650, hasWeekendEvents: true, span: 'week' });

    expect(fit.days).toBe(5);
    expect(fit.isWeekendFolded).toBe(true);
    expect(
      calendarFitOf({ contentWidth: 650, hasWeekendEvents: false, span: 'week' }).isWeekendFolded,
    ).toBe(false);
  });

  it('shows one day in the day view at any width and allows more lanes', () => {
    const fit = calendarFitOf({ contentWidth: 1500, hasWeekendEvents: true, span: 'day' });

    expect(fit.days).toBe(1);
    expect(fit.lanesMax).toBe(4);
  });
});

describe('calendarLanesOf', () => {
  it('gives one lane and a chip at the floor and two lanes from 136', () => {
    expect(calendarLanesOf({ columnWidth: CAL_COL_MIN_PX, lanesMax: 2 })).toBe(1);
    expect(calendarLanesOf({ columnWidth: CAL_MORE_PX + 2 * CAL_LANE_MIN_PX, lanesMax: 2 })).toBe(
      2,
    );
    expect(calendarLanesOf({ columnWidth: 135, lanesMax: 2 })).toBe(1);
  });

  it('never goes under one lane or over the maximum', () => {
    expect(calendarLanesOf({ columnWidth: 10, lanesMax: 2 })).toBe(1);
    expect(calendarLanesOf({ columnWidth: 2000, lanesMax: 2 })).toBe(2);
    expect(calendarLanesOf({ columnWidth: 2000, lanesMax: 4 })).toBe(4);
  });
});
