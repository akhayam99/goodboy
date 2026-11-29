import { describe, expect, it } from 'vitest';
import type { ChipCall } from './callChipTypes';
import { autoStopAtOf } from './autoStopAtOf';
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

describe('autoStopAtOf', () => {
  it('stops ten minutes after the meeting ends when nothing follows', () => {
    expect(autoStopAtOf({ endAt: END, nextStart: null })).toBe(END + 10 * MINUTE);
  });

  it('lets the start of the next meeting win over the ten minutes', () => {
    expect(autoStopAtOf({ endAt: END, nextStart: END })).toBe(END);
    expect(autoStopAtOf({ endAt: END, nextStart: END + 5 * MINUTE })).toBe(END + 5 * MINUTE);
  });

  it('keeps the ten minutes when the next meeting starts later than that', () => {
    expect(autoStopAtOf({ endAt: END, nextStart: END + 45 * MINUTE })).toBe(END + 10 * MINUTE);
  });

  it('ignores a meeting that started before this one ended', () => {
    expect(autoStopAtOf({ endAt: END, nextStart: END - 15 * MINUTE })).toBe(END + 10 * MINUTE);
  });
});

describe('nextCallStartOf', () => {
  it('finds the earliest call starting at or after the end', () => {
    const calls = [callAt(END + 40 * MINUTE), callAt(END), callAt(END - 20 * MINUTE)];
    expect(nextCallStartOf({ calls, endAt: END })).toBe(END);
  });

  it('answers nothing when no call follows', () => {
    expect(nextCallStartOf({ calls: [callAt(END - MINUTE)], endAt: END })).toBeNull();
    expect(nextCallStartOf({ calls: [], endAt: END })).toBeNull();
  });
});
