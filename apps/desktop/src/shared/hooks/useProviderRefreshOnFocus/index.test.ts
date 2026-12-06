// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import {
  INITIAL_EVIDENCE,
  INITIAL_HEALTH,
  INITIAL_HEALTH_MAP,
} from '../../../store/slices/providers/providerHealth';
import { useProviderRefreshOnFocus } from './index';

let useAppStore: StoryStore;
const refreshProviders = vi.fn(async () => undefined);

const setBootPhase = ({ phase }: { readonly phase: 'loading-workspaces' | 'ready' }): void => {
  act(() => {
    useAppStore.setState({ bootPhase: phase });
  });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers();
  await resetStoryStore();
  refreshProviders.mockClear();
  useAppStore.setState({
    refreshProviders,
    bootPhase: 'loading-workspaces',
    providerHealth: INITIAL_HEALTH_MAP,
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useProviderRefreshOnFocus', () => {
  it('runs one provider detection for a cold start followed by a window focus', async () => {
    renderHook(() => useProviderRefreshOnFocus());

    await vi.advanceTimersByTimeAsync(1000);
    expect(refreshProviders).not.toHaveBeenCalled();

    setBootPhase({ phase: 'ready' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(refreshProviders).toHaveBeenCalledOnce();

    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(refreshProviders).toHaveBeenCalledOnce();
  });

  it('does not repeat a focus during boot when the ready kick runs', async () => {
    renderHook(() => useProviderRefreshOnFocus());

    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(refreshProviders).toHaveBeenCalledOnce();

    setBootPhase({ phase: 'ready' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(refreshProviders).toHaveBeenCalledOnce();
  });

  it('waits five minutes to refresh on focus when every provider is healthy', async () => {
    setBootPhase({ phase: 'ready' });
    renderHook(() => useProviderRefreshOnFocus());
    await vi.advanceTimersByTimeAsync(1000);
    expect(refreshProviders).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(2 * 60_000);
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(refreshProviders).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(4 * 60_000);
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(refreshProviders).toHaveBeenCalledTimes(2);
  });

  it('refreshes on focus after a minute when a provider is not healthy', async () => {
    setBootPhase({ phase: 'ready' });
    useAppStore.setState({
      providerHealth: {
        ...INITIAL_HEALTH_MAP,
        cursor: {
          ...INITIAL_HEALTH,
          isBreakerOpen: true,
          standing: 'connected',
          evidence: { ...INITIAL_EVIDENCE, lastGoodAt: 1 },
        },
      },
    });
    renderHook(() => useProviderRefreshOnFocus());
    await vi.advanceTimersByTimeAsync(1000);
    expect(refreshProviders).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(30_000);
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(refreshProviders).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(40_000);
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(refreshProviders).toHaveBeenCalledTimes(2);
  });
});
