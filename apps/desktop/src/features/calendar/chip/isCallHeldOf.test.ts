import type { CallPresenceFamily } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { isCallHeldOf } from './isCallHeldOf';

const familyOf = (overrides: Partial<CallPresenceFamily>): CallPresenceFamily => ({
  family: 'zoom',
  label: 'Zoom',
  kind: 'app',
  phase: 'present',
  episode: 1,
  startedAtMs: 1_000,
  goneAtMs: null,
  isMeasured: false,
  canEndByPresence: false,
  canFollowMute: false,
  ...overrides,
});

describe('isCallHeldOf', () => {
  it('holds nothing today: the measured list is empty, so no family may end or hold by presence', () => {
    expect(isCallHeldOf({ families: [] })).toBe(false);
    expect(isCallHeldOf({ families: [familyOf({})] })).toBe(false);
  });

  it('holds a call only while a family the table allows is present', () => {
    const measured = familyOf({ isMeasured: true, canEndByPresence: true });
    expect(isCallHeldOf({ families: [measured] })).toBe(true);
    expect(isCallHeldOf({ families: [{ ...measured, phase: 'gone', goneAtMs: 2_000 }] })).toBe(
      false,
    );
  });
});
