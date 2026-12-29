// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tomorrowAtNine } from './tomorrowAtNine';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('tomorrowAtNine', () => {
  it.each([
    ['in the morning', '2026-12-27T06:00:00', '2026-12-28T09:00:00'],
    ['at one past midnight', '2026-12-27T00:01:00', '2026-12-28T09:00:00'],
    ['in the last minute of the year', '2026-12-31T23:59:00', '2027-01-01T09:00:00'],
  ])('is nine of the next day %s', (_when, now, expected) => {
    expect(tomorrowAtNine({ now: Date.parse(now) })).toBe(Date.parse(expected));
  });

  it.each([
    ['forward', '2026-03-28T20:00:00+01:00', '2026-03-29T09:00:00+02:00'],
    ['back', '2026-10-24T20:00:00+02:00', '2026-10-25T09:00:00+01:00'],
  ])('is still nine when the clock goes %s in the night', (_way, now, expected) => {
    vi.stubEnv('TZ', 'Europe/Rome');
    expect(tomorrowAtNine({ now: Date.parse(now) })).toBe(Date.parse(expected));
  });
});
