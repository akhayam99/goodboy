import { describe, expect, it } from 'vitest';
import type { ChipCall } from './callChipTypes';
import { nextCallStartOf } from './nextCallStartOf';

const MINUTE = 60_000;
const END = Date.UTC(2026, 10, 27, 11, 0);

const callAt = (start: number): ChipCall => ({
  id: `call-${start}`,
  title: 'Harborline review',
  start,
  end: start + 30 * MINUTE,
  key: { sourceId: null, eventUid: `call-${start}`, occurrenceDate: start },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
});

describe('nextCallStartOf', () => {
  it('finds the earliest call starting at or after the end', () => {
    const calls = [callAt(END + 40 * MINUTE), callAt(END), callAt(END - 20 * MINUTE)];
    expect(nextCallStartOf({ calls, endAt: END })).toBe(END);
  });

  it('never counts a call I declined as the next call', () => {
    const declined = { ...callAt(END), isDeclined: true };
    expect(nextCallStartOf({ calls: [declined], endAt: END })).toBeNull();
    expect(nextCallStartOf({ calls: [declined, callAt(END + 40 * MINUTE)], endAt: END })).toBe(
      END + 40 * MINUTE,
    );
    expect(nextCallStartOf({ calls: [{ ...callAt(END), isDeclined: false }], endAt: END })).toBe(
      END,
    );
  });

  it('answers nothing when no call follows', () => {
    expect(nextCallStartOf({ calls: [callAt(END - MINUTE)], endAt: END })).toBeNull();
    expect(nextCallStartOf({ calls: [], endAt: END })).toBeNull();
  });
});
