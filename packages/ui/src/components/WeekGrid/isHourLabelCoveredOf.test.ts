import { describe, expect, it } from 'vitest';
import { CAL_HOUR_PX } from '../../calendarGeometry';
import { isHourLabelCoveredOf, NOW_LABEL_CLEAR_PX } from './isHourLabelCoveredOf';

describe('isHourLabelCoveredOf', () => {
  it('covers the hour label that the now label would sit on', () => {
    expect(isHourLabelCoveredOf({ hourTop: 260, nowTop: 266 })).toBe(true);
    expect(isHourLabelCoveredOf({ hourTop: 260, nowTop: 260 })).toBe(true);
  });

  it('keeps an hour label that is a full label away', () => {
    expect(isHourLabelCoveredOf({ hourTop: 260, nowTop: 260 + NOW_LABEL_CLEAR_PX })).toBe(false);
    expect(isHourLabelCoveredOf({ hourTop: 260, nowTop: 260 - NOW_LABEL_CLEAR_PX })).toBe(false);
  });

  it('keeps every label when there is no now line', () => {
    expect(isHourLabelCoveredOf({ hourTop: 260, nowTop: null })).toBe(false);
  });

  it('never covers two hours at once', () => {
    const covered = [0, 1, 2, 3].filter((hour) =>
      isHourLabelCoveredOf({ hourTop: hour * CAL_HOUR_PX, nowTop: CAL_HOUR_PX + 6 }),
    );

    expect(covered).toEqual([1]);
  });
});
