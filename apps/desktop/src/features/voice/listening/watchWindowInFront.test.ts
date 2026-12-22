// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

type FocusEvent = { readonly payload: unknown };
type FocusHandler = (event: FocusEvent) => void;

const spies = vi.hoisted(() => ({
  isTauri: vi.fn(() => true),
  onFocusChanged: vi.fn<(handler: FocusHandler) => Promise<() => void>>(),
  isFocused: vi.fn(),
  stop: vi.fn(),
}));

vi.mock('../../../shared/lib/isTauriRuntime', () => ({ isTauriRuntime: spies.isTauri }));
vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({
    onFocusChanged: spies.onFocusChanged,
    isFocused: spies.isFocused,
  }),
}));

import { isWindowInFront } from './isWindowInFront';
import { watchWindowInFront } from './watchWindowInFront';

beforeEach(() => {
  vi.clearAllMocks();
  spies.isTauri.mockReturnValue(true);
  spies.onFocusChanged.mockResolvedValue(spies.stop);
});

describe('whether the window is in front', () => {
  it('follows the window, not the page: a click in the built-in browser changes nothing', () => {
    const onChange = vi.fn();
    watchWindowInFront({ onChange });
    window.dispatchEvent(new Event('blur'));
    expect(onChange).not.toHaveBeenCalled();

    const handler = spies.onFocusChanged.mock.calls[0]?.[0];
    handler?.({ payload: false });
    expect(onChange).toHaveBeenLastCalledWith({ isInFront: false });
    handler?.({ payload: true });
    expect(onChange).toHaveBeenLastCalledWith({ isInFront: true });
  });

  it('stops watching when it is torn down', async () => {
    const stop = watchWindowInFront({ onChange: vi.fn() });
    stop();
    await vi.waitFor(() => expect(spies.stop).toHaveBeenCalledTimes(1));
  });

  it('asks the window, and the page when the window does not answer', async () => {
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    spies.isFocused.mockResolvedValue(true);
    await expect(isWindowInFront()).resolves.toBe(true);

    spies.isFocused.mockRejectedValue(new Error('no window'));
    await expect(isWindowInFront()).resolves.toBe(false);
  });
});
