// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parseUsageLimitResetAt } from './parseUsageLimitResetAt';

const NOW = new Date(2026, 6, 30, 9, 0, 0).getTime();

describe('parseUsageLimitResetAt', () => {
  it('parses a 12 hour reset time later today', () => {
    expect(
      parseUsageLimitResetAt({
        message: "You've hit your usage limit. Upgrade to Pro or try again at 3:10 PM.",
        nowMs: NOW,
      }),
    ).toBe(new Date(2026, 6, 30, 15, 10, 0, 0).getTime());
  });

  it('parses a 24 hour reset time', () => {
    expect(
      parseUsageLimitResetAt({ message: 'usage limit reached, try again at 21:45', nowMs: NOW }),
    ).toBe(new Date(2026, 6, 30, 21, 45, 0, 0).getTime());
  });

  it('moves a reset time that already passed to tomorrow', () => {
    expect(parseUsageLimitResetAt({ message: 'try again at 8:30 AM', nowMs: NOW })).toBe(
      new Date(2026, 6, 31, 8, 30, 0, 0).getTime(),
    );
  });

  it('returns null when the message carries no reset time', () => {
    expect(parseUsageLimitResetAt({ message: 'usage limit reached', nowMs: NOW })).toBeNull();
  });

  it('returns null for an impossible clock reading', () => {
    expect(parseUsageLimitResetAt({ message: 'try again at 25:99', nowMs: NOW })).toBeNull();
    expect(parseUsageLimitResetAt({ message: 'try again at 15:10 PM', nowMs: NOW })).toBeNull();
  });

  it('reads a date a few days away', () => {
    expect(
      parseUsageLimitResetAt({ message: 'or try again at Aug 2nd, 2026 2:48 PM.', nowMs: NOW }),
    ).toBe(new Date(2026, 7, 2, 14, 48).getTime());
  });

  it('reads a clock in the time zone the provider names', () => {
    expect(
      parseUsageLimitResetAt({
        message: "You've hit your limit · resets 3pm (Europe/Rome)",
        nowMs: Date.UTC(2026, 6, 30, 7, 0),
      }),
    ).toBe(Date.UTC(2026, 6, 30, 13, 0));
  });

  it('moves a zoned clock that already passed to the next day', () => {
    expect(
      parseUsageLimitResetAt({
        message: "You've hit your limit · resets 1am (Europe/Rome)",
        nowMs: Date.UTC(2026, 6, 30, 21, 0),
      }),
    ).toBe(Date.UTC(2026, 6, 30, 23, 0));
  });

  it.each([
    ['4am', Date.UTC(2026, 9, 24, 20, 0), Date.UTC(2026, 9, 25, 3, 0)],
    ['12am', Date.UTC(2026, 9, 25, 10, 0), Date.UTC(2026, 9, 25, 23, 0)],
    ['11pm', Date.UTC(2026, 2, 28, 22, 30), Date.UTC(2026, 2, 29, 21, 0)],
  ])('keeps the local hour of %s when the clocks change', (hour, nowMs, expected) => {
    expect(
      parseUsageLimitResetAt({
        message: `You've hit your limit · resets ${hour} (Europe/Rome)`,
        nowMs,
      }),
    ).toBe(expected);
  });

  it('counts the time left when the provider gives a span', () => {
    expect(
      parseUsageLimitResetAt({
        message: '5 hour usage limit reached. It will reset in 2 hours 10 minutes.',
        nowMs: NOW,
      }),
    ).toBe(NOW + 130 * 60 * 1000);
  });

  describe('the reset texts Claude Code documents without a time zone', () => {
    const THURSDAY = new Date(2026, 11, 31, 9, 0, 0).getTime();

    it.each([
      ["You've hit your session limit · resets 3:45pm", new Date(2026, 11, 31, 15, 45, 0, 0)],
      ["You've hit your session limit · resets 3pm", new Date(2026, 11, 31, 15, 0, 0, 0)],
      ["You've hit your session limit · resets 12:30am", new Date(2027, 0, 1, 0, 30, 0, 0)],
      ["You've hit your weekly limit · resets Mon 12:00am", new Date(2027, 0, 4, 0, 0, 0, 0)],
      ["You've hit your weekly limit · resets Thu 3:45pm", new Date(2026, 11, 31, 15, 45, 0, 0)],
      ["You've hit your weekly limit · resets Thu 8:00am", new Date(2027, 0, 7, 8, 0, 0, 0)],
    ])('reads %s', (message, expected) => {
      expect(parseUsageLimitResetAt({ message, nowMs: THURSDAY })).toBe(expected.getTime());
    });

    it.each([
      "You've hit your session limit · resets 13:45pm",
      "You've hit your session limit · resets 3:75pm",
      "You've hit your session limit · resets soon",
      "You've hit your session limit · resets 3pm UTC",
      "You've hit your session limit · resets 3pm (Mock/Zone)",
    ])('reads no time from %s', (message) => {
      expect(parseUsageLimitResetAt({ message, nowMs: THURSDAY })).toBeNull();
    });
  });
});
