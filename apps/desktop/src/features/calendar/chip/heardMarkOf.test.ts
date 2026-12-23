import { describe, expect, it } from 'vitest';
import type { MeetingRecorderSnapshot } from '@goodboy/types';
import { heardMarkOf, type HeardMark } from './heardMarkOf';

const KEY = 'northwind-sync';

const snapshotOf = (overrides: Partial<MeetingRecorderSnapshot>): MeetingRecorderSnapshot => ({
  state: 'recording',
  revision: 1,
  meetingKey: KEY,
  elapsedMs: 0,
  mic: 'capturing',
  system: 'capturing',
  failure: null,
  notice: null,
  hasHeardCall: false,
  engine: 'ready',
  segmentCount: 0,
  isCaptureAvailable: true,
  isMicPaused: false,
  pauseCause: null,
  leaveEndAt: null,
  leftAt: null,
  rejoinUntil: null,
  keepGoingUntil: null,
  ...overrides,
});

const WAITING: HeardMark = { meetingKey: KEY, elapsedMs: null };

describe('heardMarkOf', () => {
  it('waits while the call is not heard', () => {
    expect(heardMarkOf({ held: null, snapshot: snapshotOf({ elapsedMs: 4_000 }) })).toEqual(
      WAITING,
    );
  });

  it('marks the moment the call is first heard and keeps it', () => {
    const heard = heardMarkOf({
      held: WAITING,
      snapshot: snapshotOf({ elapsedMs: 50_000, hasHeardCall: true }),
    });
    expect(heard).toEqual({ meetingKey: KEY, elapsedMs: 50_000 });

    const later = heardMarkOf({
      held: heard,
      snapshot: snapshotOf({ elapsedMs: 90_000, hasHeardCall: true }),
    });
    expect(later).toBe(heard);
  });

  it('does not restart the minute for a transcript first seen long under way', () => {
    const reloaded = heardMarkOf({
      held: null,
      snapshot: snapshotOf({ elapsedMs: 20 * 60_000, hasHeardCall: true }),
    });

    expect(reloaded).toEqual({ meetingKey: KEY, elapsedMs: 0 });
  });

  it('starts over for another meeting and forgets when nothing is recorded', () => {
    const heard: HeardMark = { meetingKey: 'acme-review', elapsedMs: 50_000 };

    expect(heardMarkOf({ held: heard, snapshot: snapshotOf({}) })).toEqual(WAITING);
    expect(
      heardMarkOf({ held: heard, snapshot: snapshotOf({ state: 'idle', meetingKey: null }) }),
    ).toBeNull();
    expect(heardMarkOf({ held: heard, snapshot: null })).toBeNull();
  });
});
