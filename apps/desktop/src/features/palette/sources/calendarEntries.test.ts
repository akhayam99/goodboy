// @vitest-environment node

import { describe, expect, it, vi } from 'vitest';
import { calendarEntries } from './calendarEntries';

describe('calendarEntries', () => {
  it('lists nothing away from the Calendar page', () => {
    expect(
      calendarEntries({
        isOnCalendar: false,
        span: 'week',
        onStep: vi.fn(),
        onToday: vi.fn(),
        onSpan: vi.fn(),
      }),
    ).toEqual([]);
  });

  it('lists today, next, previous, day and week, each with its key, and runs them', () => {
    const onStep = vi.fn();
    const onToday = vi.fn();
    const onSpan = vi.fn();
    const entries = calendarEntries({ isOnCalendar: true, span: 'week', onStep, onToday, onSpan });

    expect(entries.map((entry) => [entry.label, entry.shortcut])).toEqual([
      ['Go to today', 'calendar.today'],
      ['Next week', 'calendar.next'],
      ['Previous week', 'calendar.previous'],
      ['Show the day', 'calendar.day'],
      ['Show the week', 'calendar.week'],
    ]);
    entries.forEach((entry) => entry.run());

    expect(onToday).toHaveBeenCalledTimes(1);
    expect(onStep.mock.calls).toEqual([[{ direction: 1 }], [{ direction: -1 }]]);
    expect(onSpan.mock.calls).toEqual([[{ span: 'day' }], [{ span: 'week' }]]);
  });

  it('names the step after the view', () => {
    const labels = calendarEntries({
      isOnCalendar: true,
      span: 'day',
      onStep: vi.fn(),
      onToday: vi.fn(),
      onSpan: vi.fn(),
    }).map((entry) => entry.label);

    expect(labels).toContain('Next day');
    expect(labels).toContain('Previous day');
  });
});
