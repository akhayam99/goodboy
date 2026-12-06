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
import { cleanup, renderHook } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { useProviderLimitsProbe } from './index';

let useAppStore: StoryStore;
const probeProviderLimits = vi.fn(async () => undefined);

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers();
  await resetStoryStore();
  probeProviderLimits.mockClear();
  useAppStore.setState({ probeProviderLimits, bootPhase: 'loading-workspaces' });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useProviderLimitsProbe', () => {
  it('does nothing before boot is ready', async () => {
    renderHook(() => useProviderLimitsProbe());
    await vi.advanceTimersByTimeAsync(20 * 60 * 1000);
    expect(probeProviderLimits).not.toHaveBeenCalled();
  });

  it('probes again after 15 minutes once boot is ready', async () => {
    useAppStore.setState({ bootPhase: 'ready' });
    renderHook(() => useProviderLimitsProbe());

    await vi.advanceTimersByTimeAsync(14 * 60 * 1000);
    expect(probeProviderLimits).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(2 * 60 * 1000);
    expect(probeProviderLimits).toHaveBeenCalledOnce();
  });

  it('does not re-probe on a focus event inside the 15 minute window', async () => {
    useAppStore.setState({ bootPhase: 'ready' });
    renderHook(() => useProviderLimitsProbe());

    await vi.advanceTimersByTimeAsync(5 * 60 * 1000);
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(probeProviderLimits).not.toHaveBeenCalled();
  });

  it('does not double-probe when a focus follows the scheduled probe closely', async () => {
    useAppStore.setState({ bootPhase: 'ready' });
    renderHook(() => useProviderLimitsProbe());

    await vi.advanceTimersByTimeAsync(16 * 60 * 1000);
    expect(probeProviderLimits).toHaveBeenCalledOnce();

    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(probeProviderLimits).toHaveBeenCalledOnce();
  });
});
