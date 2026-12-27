// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { limitResetWordsOf } from './limitResetWordsOf';

const NOW_MS = new Date(2026, 6, 30, 23, 30, 0).getTime();

describe('limitResetWordsOf', () => {
  it.each([
    ['the same day', new Date(2026, 6, 30, 23, 50, 0), 'at 23:50'],
    ['minutes later but tomorrow', new Date(2026, 6, 31, 0, 10, 0), 'Fri at 00:10'],
    ['a few days ahead', new Date(2026, 7, 3, 9, 0, 0), 'Mon at 09:00'],
    ['the same weekday a week ahead', new Date(2026, 7, 6, 9, 0, 0), 'Aug 6 at 09:00'],
    ['the day before', new Date(2026, 6, 29, 9, 0, 0), 'Wed at 09:00'],
  ])('names a reset on %s', (_when, at, words) => {
    expect(limitResetWordsOf({ resetAtMs: at.getTime(), nowMs: NOW_MS })).toBe(words);
  });
});
