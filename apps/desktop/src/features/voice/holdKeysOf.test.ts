// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

const { platform } = vi.hoisted(() => {
  const state: { current: 'darwin' | 'linux' } = { current: 'darwin' };
  return { platform: state };
});

vi.mock('../../shared/platform', () => ({ currentPlatform: () => platform.current }));

import { holdKeysOf } from './holdKeysOf';
import { LISTEN_NOTES } from './listening/listenNotes';

afterEach(() => {
  platform.current = 'darwin';
});

describe('holdKeysOf', () => {
  it('names fn on a Mac', () => {
    expect(holdKeysOf()).toBe('fn');
  });

  it('names the whole chord off a Mac', () => {
    platform.current = 'linux';

    expect(holdKeysOf()).toBe('Ctrl Shift Alt Space');
  });

  it('puts the hold key in the meeting note, never the old option chord', () => {
    expect(LISTEN_NOTES.meeting).toBe('A meeting is being recorded. Hold fn to talk.');
  });
});
