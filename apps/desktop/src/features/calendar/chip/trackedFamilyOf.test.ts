import type { CallPresenceFamily } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { trackedFamilyOf } from './trackedFamilyOf';

const familyOf = (overrides: Partial<CallPresenceFamily>): CallPresenceFamily => ({
  family: 'zoom',
  label: 'Zoom',
  kind: 'app',
  phase: 'present',
  episode: 1,
  startedAtMs: 1_000,
  goneAtMs: null,
  isMeasured: true,
  canEndByPresence: true,
  canFollowMute: false,
  ...overrides,
});

describe('trackedFamilyOf', () => {
  it('follows nothing while the measured list is empty', () => {
    expect(
      trackedFamilyOf({ families: [familyOf({ isMeasured: false })], isLeft: false }),
    ).toBeNull();
    expect(trackedFamilyOf({ families: [], isLeft: false })).toBeNull();
  });

  it('follows the latest measured app that holds the call and whether it may end it', () => {
    const families = [
      familyOf({ family: 'zoom', startedAtMs: 1_000 }),
      familyOf({ family: 'slack', startedAtMs: 5_000, canEndByPresence: false }),
      familyOf({ family: 'meet', startedAtMs: 9_000, phase: 'gone', goneAtMs: 9_500 }),
    ];
    expect(trackedFamilyOf({ families, isLeft: false })).toEqual({
      family: 'slack',
      canEnd: false,
    });
  });

  it('finds the app I left, by the latest gone one, after a reload', () => {
    const families = [
      familyOf({ family: 'zoom', phase: 'gone', goneAtMs: 2_000 }),
      familyOf({ family: 'slack', phase: 'gone', goneAtMs: 4_000 }),
      familyOf({ family: 'meet', startedAtMs: 9_000 }),
    ];
    expect(trackedFamilyOf({ families, isLeft: true })).toEqual({
      family: 'slack',
      canEnd: true,
    });
  });
});
