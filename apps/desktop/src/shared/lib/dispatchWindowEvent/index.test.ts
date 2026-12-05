// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { dispatchWindowEvent } from './index';

const listener = vi.fn<(event: Event) => void>();

afterEach(() => {
  window.removeEventListener('goodboy:new-session', listener);
  window.removeEventListener('goodboy:open-folder', listener);
  listener.mockClear();
});

const lastDetail = (): unknown => {
  const event = listener.mock.calls.at(-1)?.[0];
  return event instanceof CustomEvent ? event.detail : undefined;
};

describe('dispatchWindowEvent', () => {
  it('sends the named event on the window with no detail', () => {
    window.addEventListener('goodboy:new-session', listener);
    dispatchWindowEvent({ name: 'goodboy:new-session' });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(lastDetail()).toBeNull();
  });

  it('carries the detail it was given', () => {
    window.addEventListener('goodboy:open-folder', listener);
    dispatchWindowEvent({ name: 'goodboy:open-folder', detail: { path: '/work/ledger-core' } });
    expect(lastDetail()).toEqual({ path: '/work/ledger-core' });
  });
});
