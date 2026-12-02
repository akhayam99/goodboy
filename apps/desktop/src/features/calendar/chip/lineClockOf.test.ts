import { describe, expect, it } from 'vitest';
import { lineClockOf, type LineClock } from './lineClockOf';

const T0 = 1_000_000;
const NOW = T0 + 5 * 60_000;
const KEY = 'harborline-sync';

const clockAt = (overrides: Partial<LineClock>): LineClock => ({
  meetingKey: KEY,
  since: T0,
  count: 4,
  isCounting: true,
  lastLineAt: T0 + 60_000,
  ...overrides,
});

type Overrides = Partial<Parameters<typeof lineClockOf>[0]>;

const advance = (overrides: Overrides) =>
  lineClockOf({
    clock: clockAt({}),
    meetingKey: KEY,
    segmentCount: 4,
    isCounting: true,
    wasAsleep: false,
    now: NOW,
    ...overrides,
  });

describe('lineClockOf', () => {
  it('starts a clock at the first sight of a meeting', () => {
    expect(advance({ clock: null })).toEqual({
      meetingKey: KEY,
      since: NOW,
      count: 4,
      isCounting: true,
      lastLineAt: NOW,
    });
  });

  it('keeps the same clock while no line is written', () => {
    const clock = clockAt({});
    expect(advance({ clock })).toBe(clock);
  });

  it('moves the last line to now when the count of lines changes, and keeps since', () => {
    expect(advance({ segmentCount: 5 })).toEqual({
      meetingKey: KEY,
      since: T0,
      count: 5,
      isCounting: true,
      lastLineAt: NOW,
    });
  });

  it('starts the count again when the recorder resumes, so the pause is not silence', () => {
    const paused = advance({ isCounting: false });
    expect(paused.isCounting).toBe(false);
    expect(advance({ clock: paused, isCounting: true, now: NOW + 60 * 60_000 }).lastLineAt).toBe(
      NOW + 60 * 60_000,
    );
  });

  it('does not count a sleep of the Mac as silence', () => {
    expect(advance({ wasAsleep: true }).lastLineAt).toBe(NOW);
  });

  it('starts again for another meeting', () => {
    const next = advance({ meetingKey: 'northwind-review' });
    expect(next.meetingKey).toBe('northwind-review');
    expect(next.since).toBe(NOW);
  });
});
