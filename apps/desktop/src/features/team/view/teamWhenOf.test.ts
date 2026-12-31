// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { teamWhenOf } from './teamWhenOf';

const now = Date.parse('2026-12-28T12:00:00Z');
const tsOf = (at: string) => `${Date.parse(at) / 1000}.000100`;

beforeEach(() => {
  vi.stubEnv('TZ', 'Europe/Rome');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('the time of a row', () => {
  it.each([
    ['2026-12-28T08:05:00Z', '09:05'],
    ['2026-12-27T23:01:00Z', '00:01'],
    ['2026-12-27T22:59:00Z', 'Yesterday'],
    ['2026-12-12T12:00:00Z', 'Dec 12'],
  ])('is the hour today and the day before that', (at, expected) => {
    expect(teamWhenOf({ ts: tsOf(at), now })).toBe(expected);
  });

  it('is only the hour under the heading of its day', () => {
    expect(teamWhenOf({ ts: tsOf('2026-12-27T08:05:00Z'), now, heading: 'Yesterday' })).toBe(
      '09:05',
    );
  });

  it('says the day too when an answer came after the day it is listed under', () => {
    expect(teamWhenOf({ ts: tsOf('2026-12-28T08:05:00Z'), now, heading: 'Yesterday' })).toBe(
      'Today 09:05',
    );
  });
});
