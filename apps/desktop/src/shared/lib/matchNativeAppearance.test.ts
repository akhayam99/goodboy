// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({
  isTauri: true,
  label: 'main',
  platform: 'darwin',
  setTheme: vi.fn(async () => undefined),
}));

vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({ label: native.label, setTheme: native.setTheme }),
}));
vi.mock('./isTauriRuntime', () => ({ isTauriRuntime: () => native.isTauri }));
vi.mock('../platform', () => ({ currentPlatform: () => native.platform }));

import { matchNativeAppearance } from './matchNativeAppearance';

beforeEach(() => {
  native.isTauri = true;
  native.label = 'main';
  native.platform = 'darwin';
  native.setTheme.mockReset();
  native.setTheme.mockResolvedValue(undefined);
  document.documentElement.setAttribute('data-vibrancy', '');
});

afterEach(() => document.documentElement.removeAttribute('data-vibrancy'));

describe('the native material follows the theme of the app', () => {
  it('asks the window for the theme, and for its own again on System', async () => {
    await matchNativeAppearance({ preference: 'dark' });
    await matchNativeAppearance({ preference: 'system' });

    expect(native.setTheme.mock.calls).toEqual([['dark'], [null]]);
  });

  it('stays out of a browser, another system and every window but the main one', async () => {
    native.isTauri = false;
    await matchNativeAppearance({ preference: 'light' });
    native.isTauri = true;
    native.platform = 'linux';
    await matchNativeAppearance({ preference: 'light' });
    native.platform = 'darwin';
    native.label = 'win-2';
    await matchNativeAppearance({ preference: 'light' });

    expect(native.setTheme).not.toHaveBeenCalled();
  });

  it('gives the title bar of every window on Windows the theme of the app', async () => {
    native.platform = 'win32';
    await matchNativeAppearance({ preference: 'light' });
    native.label = 'win-2';
    await matchNativeAppearance({ preference: 'dark' });

    expect(native.setTheme.mock.calls).toEqual([['light'], ['dark']]);
  });

  it('closes the see-through frame when the window refuses, so no text sits on the wrong material', async () => {
    native.setTheme.mockRejectedValue(new Error('not allowed'));

    await matchNativeAppearance({ preference: 'dark' });

    expect(document.documentElement.hasAttribute('data-vibrancy')).toBe(false);
  });
});
