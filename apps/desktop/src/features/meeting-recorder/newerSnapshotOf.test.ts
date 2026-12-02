import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { newerSnapshotOf } from './newerSnapshotOf';

const snapshotOf = (revision: number): MeetingRecorderSnapshot => ({
  state: 'recording',
  revision,
  meetingKey: 'harborline-standup-2026-11-30',
  elapsedMs: 0,
  mic: 'capturing',
  system: 'capturing',
  failure: null,
  notice: null,
  engine: 'ready',
  segmentCount: 0,
  hasHeardCall: false,
  isCaptureAvailable: true,
  isMicPaused: false,
  pauseCause: null,
  leaveEndAt: null,
  leftAt: null,
  rejoinUntil: null,
  keepGoingUntil: null,
});

describe('newerSnapshotOf', () => {
  it('takes the first snapshot it sees', () => {
    const incoming = snapshotOf(3);
    expect(newerSnapshotOf({ current: null, incoming })).toBe(incoming);
  });

  it('takes a higher revision', () => {
    const incoming = snapshotOf(5);
    expect(newerSnapshotOf({ current: snapshotOf(4), incoming })).toBe(incoming);
  });

  it('keeps the current one for an older or equal revision', () => {
    const current = snapshotOf(5);
    expect(newerSnapshotOf({ current, incoming: snapshotOf(4) })).toBe(current);
    expect(newerSnapshotOf({ current, incoming: snapshotOf(5) })).toBe(current);
  });
});
