// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

type Platform = 'darwin' | 'linux';

type PlatformBox = {
  readonly platform: { current: Platform };
};

const { platform } = vi.hoisted((): PlatformBox => ({ platform: { current: 'darwin' } }));

vi.mock('../platform', () => ({ currentPlatform: () => platform.current }));

import { shortcutKeysOf } from './shortcutKeysOf';

afterEach(() => {
  platform.current = 'darwin';
});

describe('shortcutKeysOf', () => {
  it('splits the voice shortcut into the control glyph and the word Space on darwin', () => {
    expect(shortcutKeysOf({ id: 'voice.talk' })).toEqual(['⌃', 'Space']);
  });

  it('names every key off darwin', () => {
    platform.current = 'linux';

    expect(shortcutKeysOf({ id: 'voice.talk' })).toEqual(['Ctrl', 'Shift', 'Alt', 'Space']);
  });
});
