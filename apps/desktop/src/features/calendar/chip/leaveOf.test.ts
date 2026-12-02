import type { CallPresenceFamily } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { leaveOf } from './leaveOf';

const MINUTE = 60_000;
const NOW = 10_000_000;

const familyOf = (overrides: Partial<CallPresenceFamily>): CallPresenceFamily => ({
  family: 'zoom',
  label: 'Zoom',
  kind: 'app',
  phase: 'present',
  episode: 1,
  startedAtMs: NOW - 30 * MINUTE,
  goneAtMs: null,
  isMeasured: true,
  canEndByPresence: true,
  canFollowMute: false,
  ...overrides,
});

const GONE = familyOf({ phase: 'gone', goneAtMs: NOW - MINUTE });

type Overrides = Partial<Parameters<typeof leaveOf>[0]>;

const stepOf = (overrides: Overrides) =>
  leaveOf({
    families: [familyOf({})],
    tracked: { family: 'zoom', canEnd: true },
    isWatching: true,
    state: 'recording',
    pauseCause: null,
    leftAt: null,
    rejoinUntil: NOW + 2 * MINUTE,
    leaveEndAt: null,
    keepGoingUntil: null,
    isWakeHeld: false,
    now: NOW,
    ...overrides,
  });

describe('leaveOf', () => {
  it('does nothing while the app holds the call', () => {
    expect(stepOf({})).toEqual({ kind: 'none' });
  });

  it('does nothing for a call with no measured app', () => {
    expect(stepOf({ tracked: null, families: [GONE] })).toEqual({ kind: 'none' });
  });

  it('pauses with the end allowed when the measured app is gone', () => {
    expect(stepOf({ families: [GONE] })).toEqual({ kind: 'left-call', canEnd: true });
  });

  it('pauses without an end for a pause only app', () => {
    expect(stepOf({ families: [GONE], tracked: { family: 'zoom', canEnd: false } })).toEqual({
      kind: 'left-call',
      canEnd: false,
    });
  });

  it('reads a family the service forgot as gone', () => {
    expect(stepOf({ families: [] })).toEqual({ kind: 'left-call', canEnd: true });
  });

  it('ignores a leave inside the time kept going', () => {
    expect(stepOf({ families: [GONE], keepGoingUntil: NOW + 1 })).toEqual({ kind: 'none' });
    expect(stepOf({ families: [GONE], keepGoingUntil: NOW })).toEqual({
      kind: 'left-call',
      canEnd: true,
    });
  });

  it('resumes when the same app holds the call again after a leave', () => {
    expect(stepOf({ state: 'paused', pauseCause: 'left' })).toEqual({ kind: 'back-in-call' });
  });

  it('never resumes a pause of mine', () => {
    expect(stepOf({ state: 'paused', pauseCause: 'me' })).toEqual({ kind: 'none' });
    expect(stepOf({ state: 'paused', pauseCause: 'me', families: [GONE] })).toEqual({
      kind: 'none',
    });
  });

  it('waits while the app is gone and the held end is ahead', () => {
    expect(
      stepOf({ state: 'paused', pauseCause: 'left', families: [GONE], leaveEndAt: NOW + 1 }),
    ).toEqual({ kind: 'none' });
  });

  it('ends when the held end passes', () => {
    expect(
      stepOf({ state: 'paused', pauseCause: 'left', families: [GONE], leaveEndAt: NOW }),
    ).toEqual({ kind: 'end' });
  });

  it('never ends a pause only app, which holds no end', () => {
    expect(
      stepOf({ state: 'paused', pauseCause: 'left', families: [GONE], leaveEndAt: null }),
    ).toEqual({ kind: 'none' });
  });

  it('holds the end while a wake is being read twice', () => {
    expect(
      stepOf({
        state: 'paused',
        pauseCause: 'left',
        families: [GONE],
        leaveEndAt: NOW - MINUTE,
        isWakeHeld: true,
      }),
    ).toEqual({ kind: 'none' });
  });

  it('ends at once when another measured app started after I left', () => {
    const other = familyOf({ family: 'slack', label: 'Slack', startedAtMs: NOW });
    expect(
      stepOf({ state: 'paused', pauseCause: 'left', families: [GONE, other], leaveEndAt: NOW + 1 }),
    ).toEqual({ kind: 'end' });
  });

  it('ignores another app that was already open, or that is not measured', () => {
    const early = familyOf({ family: 'slack', startedAtMs: NOW - 2 * MINUTE });
    const unmeasured = familyOf({ family: 'teams', startedAtMs: NOW, isMeasured: false });
    expect(
      stepOf({
        state: 'paused',
        pauseCause: 'left',
        families: [GONE, early, unmeasured],
        leaveEndAt: NOW + 1,
      }),
    ).toEqual({ kind: 'none' });
  });

  it('does nothing while the presence watcher is off, whatever the families say', () => {
    expect(stepOf({ isWatching: false, families: [] })).toEqual({ kind: 'none' });
    expect(stepOf({ isWatching: false, families: [GONE] })).toEqual({ kind: 'none' });
    expect(
      stepOf({
        isWatching: false,
        state: 'paused',
        pauseCause: 'left',
        families: [],
        leaveEndAt: NOW - MINUTE,
      }),
    ).toEqual({ kind: 'none' });
  });

  it('rejoins up to the bound and not one millisecond after it', () => {
    const paused = { state: 'paused', pauseCause: 'left' } as const;
    expect(stepOf({ ...paused, rejoinUntil: NOW })).toEqual({ kind: 'back-in-call' });
    expect(stepOf({ ...paused, rejoinUntil: NOW - 1 })).toEqual({ kind: 'none' });
  });

  it('never rejoins a pause only app hours later, and never ends it either', () => {
    const paused = {
      state: 'paused',
      pauseCause: 'left',
      tracked: { family: 'slack', canEnd: false },
      families: [familyOf({ family: 'slack', startedAtMs: NOW - MINUTE })],
      leaveEndAt: null,
      rejoinUntil: NOW - 3 * 60 * MINUTE,
    } as const;
    expect(stepOf(paused)).toEqual({ kind: 'none' });
  });

  it('never rejoins with no bound held', () => {
    expect(stepOf({ state: 'paused', pauseCause: 'left', rejoinUntil: null })).toEqual({
      kind: 'none',
    });
  });

  it('ends a measured app when the held end passes even if the app came back late', () => {
    expect(
      stepOf({
        state: 'paused',
        pauseCause: 'left',
        leaveEndAt: NOW - 1,
        rejoinUntil: NOW - 1,
      }),
    ).toEqual({ kind: 'end' });
  });

  it('with the own family forgotten, counts only an app started after the leave time', () => {
    const open = familyOf({ family: 'slack', startedAtMs: NOW - 20 * MINUTE });
    const fresh = familyOf({ family: 'slack', startedAtMs: NOW - 10_000 });
    const paused = { state: 'paused', pauseCause: 'left', leaveEndAt: NOW + 1 } as const;
    expect(stepOf({ ...paused, families: [open], leftAt: NOW - MINUTE })).toEqual({
      kind: 'none',
    });
    expect(stepOf({ ...paused, families: [fresh], leftAt: NOW - MINUTE })).toEqual({
      kind: 'end',
    });
  });

  it('with the own family forgotten and no leave time held, ends on no other app', () => {
    const open = familyOf({ family: 'slack', startedAtMs: NOW - 20 * MINUTE });
    expect(
      stepOf({
        state: 'paused',
        pauseCause: 'left',
        families: [open],
        leftAt: null,
        leaveEndAt: NOW + 1,
      }),
    ).toEqual({ kind: 'none' });
  });

  it('does nothing in the other states', () => {
    for (const state of ['idle', 'consenting', 'stopping', 'failed'] as const) {
      expect(stepOf({ state, families: [GONE] })).toEqual({ kind: 'none' });
    }
  });
});
