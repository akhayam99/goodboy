import { describe, expect, it } from 'vitest';
import { scrollMinuteOf } from './scrollMinuteOf';

const FROM = 7 * 60;

describe('scrollMinuteOf', () => {
  it('starts the hour before the first timed event so the card shows whole', () => {
    expect(
      scrollMinuteOf({ firstStartMinute: 9 * 60 + 30, nowMinute: 13 * 60 + 43, fromMinute: FROM }),
    ).toBe(8 * 60);
  });

  it('prefers the first event over now', () => {
    expect(scrollMinuteOf({ firstStartMinute: 15 * 60, nowMinute: 9 * 60, fromMinute: FROM })).toBe(
      14 * 60,
    );
  });

  it('never scrolls above the first hour of the grid', () => {
    expect(
      scrollMinuteOf({ firstStartMinute: 7 * 60 + 15, nowMinute: null, fromMinute: FROM }),
    ).toBe(FROM);
  });

  it('lands on the current hour when nothing is timed', () => {
    expect(
      scrollMinuteOf({ firstStartMinute: null, nowMinute: 13 * 60 + 43, fromMinute: FROM }),
    ).toBe(13 * 60);
  });

  it('lands on the start of the working day with no event and no now line', () => {
    expect(scrollMinuteOf({ firstStartMinute: null, nowMinute: null, fromMinute: FROM })).toBe(
      8 * 60,
    );
  });

  it('keeps the grid start when the current hour is before it', () => {
    expect(scrollMinuteOf({ firstStartMinute: null, nowMinute: 5 * 60, fromMinute: 5 * 60 })).toBe(
      5 * 60,
    );
  });
});
