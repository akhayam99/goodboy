import { describe, expect, it } from 'vitest';
import { formatRecordingClock } from './formatRecordingClock';
import { recordingClockMsOf } from './recordingClockMsOf';

describe('recordingClockMsOf', () => {
  it('adds the time since the snapshot arrived while the capture runs', () => {
    expect(recordingClockMsOf({ elapsedMs: 60_000, runningSince: 1_000, now: 4_000 })).toBe(63_000);
  });

  it('stands still when nothing runs and never goes backwards', () => {
    expect(recordingClockMsOf({ elapsedMs: 60_000, runningSince: null, now: 99_000 })).toBe(60_000);
    expect(recordingClockMsOf({ elapsedMs: 60_000, runningSince: 5_000, now: 1_000 })).toBe(60_000);
  });
});

describe('formatRecordingClock', () => {
  it('writes minutes and seconds, and hours from the first hour', () => {
    expect(formatRecordingClock({ ms: 0 })).toBe('00:00');
    expect(formatRecordingClock({ ms: 724_900 })).toBe('12:04');
    expect(formatRecordingClock({ ms: 3_725_000 })).toBe('1:02:05');
  });

  it('reads a broken number as zero', () => {
    expect(formatRecordingClock({ ms: Number.NaN })).toBe('00:00');
    expect(formatRecordingClock({ ms: -5 })).toBe('00:00');
  });
});
