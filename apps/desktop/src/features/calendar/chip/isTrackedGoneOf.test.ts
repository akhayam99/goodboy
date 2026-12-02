import type { CallPresenceFamily } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { isTrackedGoneOf } from './isTrackedGoneOf';

const ZOOM: CallPresenceFamily = {
  family: 'zoom',
  label: 'Zoom',
  kind: 'app',
  phase: 'present',
  episode: 1,
  startedAtMs: 1,
  goneAtMs: null,
  isMeasured: true,
  canEndByPresence: true,
  canFollowMute: false,
};

const TRACKED = { family: 'zoom', canEnd: true };

describe('isTrackedGoneOf', () => {
  it('reads a gone or a forgotten family as gone while the watcher is on', () => {
    expect(
      isTrackedGoneOf({
        families: [{ ...ZOOM, phase: 'gone', goneAtMs: 2 }],
        tracked: TRACKED,
        isWatching: true,
      }),
    ).toBe(true);
    expect(isTrackedGoneOf({ families: [], tracked: TRACKED, isWatching: true })).toBe(true);
  });

  it('reads a present family as here', () => {
    expect(isTrackedGoneOf({ families: [ZOOM], tracked: TRACKED, isWatching: true })).toBe(false);
  });

  it('reads nothing as gone while the watcher is off', () => {
    expect(isTrackedGoneOf({ families: [], tracked: TRACKED, isWatching: false })).toBe(false);
  });
});
