import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { CallEnd } from './callEndOf';
import { isAutoStopDueOf } from './isAutoStopDueOf';

const NOW = 10_000_000;
const KEY = 'harborline-sync';

const FRESH: MeetingRecorderSnapshot = {
  state: 'recording',
  revision: 3,
  meetingKey: KEY,
  elapsedMs: 0,
  mic: 'capturing',
  system: 'capturing',
  failure: null,
  notice: null,
  hasHeardCall: true,
  engine: 'ready',
  segmentCount: 0,
  isCaptureAvailable: true,
  isMicPaused: false,
  pauseCause: null,
  leaveEndAt: null,
  leftAt: null,
  rejoinUntil: null,
  keepGoingUntil: null,
};

const DUE: CallEnd = { reason: 'no-line', warnAt: NOW - 2 * 60_000, stopAt: NOW };

const dueOf = (
  fresh: Partial<MeetingRecorderSnapshot>,
  isLeaveEnd = false,
  callEnd: CallEnd | null = DUE,
): boolean =>
  isAutoStopDueOf({
    fresh: { ...FRESH, ...fresh },
    meetingKey: KEY,
    isLeaveEnd,
    callEnd,
    now: NOW,
  });

describe('isAutoStopDueOf', () => {
  it('stops a live or paused recording of the same meeting', () => {
    expect(dueOf({})).toBe(true);
    expect(dueOf({ state: 'paused', pauseCause: 'me' })).toBe(true);
  });

  it('drops a stop for another meeting or one that is already over', () => {
    expect(dueOf({ meetingKey: 'northwind-review' })).toBe(false);
    expect(dueOf({ state: 'idle', meetingKey: null })).toBe(false);
    expect(dueOf({ state: 'stopping' })).toBe(false);
  });

  it('drops a stop when Keep going landed in Rust before the webview heard of it', () => {
    expect(dueOf({ keepGoingUntil: NOW + 1 })).toBe(false);
    expect(dueOf({ keepGoingUntil: NOW })).toBe(true);
  });

  it('drops a stop when the deadline read again after the await is no longer due', () => {
    expect(dueOf({}, false, { ...DUE, stopAt: NOW + 1 })).toBe(false);
    expect(dueOf({}, false, null)).toBe(false);
    expect(dueOf({ state: 'paused', pauseCause: 'left' }, true, null)).toBe(true);
  });

  it('ends a leave only while the transcript is still paused by the leave', () => {
    expect(dueOf({ state: 'paused', pauseCause: 'left' }, true)).toBe(true);
    expect(dueOf({ state: 'recording', pauseCause: null }, true)).toBe(false);
    expect(dueOf({ state: 'paused', pauseCause: 'me' }, true)).toBe(false);
  });
});
