import { describe, expect, it } from 'vitest';
import {
  CAL_COL_MIN_PX,
  CAL_GUTTER_PX,
  CAL_RAIL_GAP_PX,
  CAL_RAIL_PX,
  calendarFitOf,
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

const columnOf = ({ contentWidth, fit }: ColumnParams): number => {
  const railWidth = fit.hasRail ? CAL_RAIL_PX + CAL_RAIL_GAP_PX : 0;
  return (contentWidth - railWidth - CAL_GUTTER_PX) / fit.days;
};

describe('calendarFitOf', () => {
  it('keeps every column at the floor from 360 to 1600 wide', () => {
    const narrow: Array<number> = [];
    for (let contentWidth = 360; contentWidth <= 1600; contentWidth += 4) {
      const fit = calendarFitOf({ contentWidth, span: 'week' });
      if (columnOf({ contentWidth, fit }) < CAL_COL_MIN_PX) {
        narrow.push(contentWidth);
      }
    }

    expect(narrow).toEqual([]);
  });

  it.each(WINDOW_CONTENT_WIDTHS)('fits %s without a column under the floor', (_name, width) => {
    const fit = calendarFitOf({ contentWidth: width, span: 'week' });

    expect(columnOf({ contentWidth: width, fit })).toBeGreaterThanOrEqual(CAL_COL_MIN_PX);
  });

  it.each([
    [1546, 7, true],
    [1052, 7, true],
    [1051, 7, false],
    [836, 7, false],
    [835, 5, false],
    [612, 5, false],
    [611, 3, false],
    [400, 3, false],
    [399, 1, false],
  ] as const)('shows %i wide as %i days with the rail %s', (contentWidth, days, hasRail) => {
    const fit = calendarFitOf({ contentWidth, span: 'week' });

    expect(fit.days).toBe(days);
    expect(fit.hasRail).toBe(hasRail);
  });

  it('shows one day in the day view at any width and allows more lanes', () => {
    const fit = calendarFitOf({ contentWidth: 1500, span: 'day' });

    expect(fit.days).toBe(1);
    expect(fit.lanesMax).toBe(4);
  });
});
