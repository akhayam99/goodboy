import { describe, expect, it } from 'vitest';
import { calendarStepDaysOf } from './calendarStepDaysOf';

describe('how far a palette step moves the calendar', () => {
  it('steps the days on screen when the page has drawn them', () => {
    expect(calendarStepDaysOf({ shown: 3, span: 'week' })).toBe(3);
    expect(calendarStepDaysOf({ shown: 5, span: 'week' })).toBe(5);
  });

  it('falls back to the span when no page is drawn', () => {
    expect(calendarStepDaysOf({ shown: null, span: 'week' })).toBe(7);
    expect(calendarStepDaysOf({ shown: null, span: 'day' })).toBe(1);
  });
});
