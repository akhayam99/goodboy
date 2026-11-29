// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';

const { platform } = vi.hoisted(() => {
  const platform: { current: 'darwin' | 'linux' | 'win32' } = { current: 'darwin' };
  return { platform };
});

vi.mock('../platform', () => ({ currentPlatform: () => platform.current }));

import { PAGE_KEY_IDS } from '../../features/browser/pageKeyIds';
import { SHORTCUTS, platformCombo, shortcutGlyphs, type ShortcutEntry } from './registry';

afterEach(() => {
  platform.current = 'darwin';
});

describe('the pen shortcut', () => {
  it('is Command Shift K on macOS and Ctrl Shift K elsewhere', () => {
    expect(platformCombo({ entry: SHORTCUTS['capture.open'] })).toBe('cmd+shift+KeyK');
    expect(shortcutGlyphs('capture.open')).toBe('⌘⇧K');

    platform.current = 'linux';

    expect(platformCombo({ entry: SHORTCUTS['capture.open'] })).toBe('ctrl+shift+KeyK');
    expect(shortcutGlyphs('capture.open')).toBe('Ctrl+Shift+K');
  });

  it('is free: no other entry reads the same combo on either platform', () => {
    const all: ReadonlyArray<[string, ShortcutEntry]> = Object.entries(SHORTCUTS);
    const others = all.filter(([id]) => id !== 'capture.open');

    expect(others.filter(([, entry]) => entry.combo === 'cmd+shift+KeyK')).toEqual([]);
    expect(others.filter(([, entry]) => entry.offMacCombo === 'ctrl+shift+KeyK')).toEqual([]);
  });

  it('reaches the app from a browser page', () => {
    expect(PAGE_KEY_IDS).toContain('capture.open');
  });
});
