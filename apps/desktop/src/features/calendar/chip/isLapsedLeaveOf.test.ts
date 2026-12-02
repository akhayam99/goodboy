import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { isLapsedLeaveOf } from './isLapsedLeaveOf';

const NOW = new Date(2026, 11, 1, 10, 30).getTime();

const PAUSED_LEFT: MeetingRecorderSnapshot = {
  state: 'paused',
  revision: 4,
  meetingKey: 'harborline-sync',
  elapsedMs: 600_000,
  mic: 'off',
  system: 'off',
  failure: null,
  notice: null,
  hasHeardCall: true,
  engine: 'ready',
  segmentCount: 3,
  isCaptureAvailable: true,
  isMicPaused: false,
  pauseCause: 'left',
  leaveEndAt: null,
  leftAt: NOW - 200_000,
  rejoinUntil: NOW - 1,
  keepGoingUntil: null,
};

describe('isLapsedLeaveOf', () => {
  it('is lapsed once a pause from leaving is past its rejoin bound', () => {
    expect(isLapsedLeaveOf({ snapshot: PAUSED_LEFT, now: NOW })).toBe(true);
  });

  it('is not lapsed while the rejoin bound is ahead', () => {
    expect(isLapsedLeaveOf({ snapshot: { ...PAUSED_LEFT, rejoinUntil: NOW + 1 }, now: NOW })).toBe(
      false,
    );
  });

  it('is not lapsed without a bound, on a pause of mine, or when not paused', () => {
    expect(isLapsedLeaveOf({ snapshot: { ...PAUSED_LEFT, rejoinUntil: null }, now: NOW })).toBe(
      false,
    );
    expect(isLapsedLeaveOf({ snapshot: { ...PAUSED_LEFT, pauseCause: 'me' }, now: NOW })).toBe(
      false,
    );
    expect(isLapsedLeaveOf({ snapshot: { ...PAUSED_LEFT, state: 'recording' }, now: NOW })).toBe(
      false,
    );
  });
});
