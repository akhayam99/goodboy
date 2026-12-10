// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type IsoDateTime } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import { useProvidersAtLimit } from './index';

const START = Date.parse('2026-12-10T10:00:00.000Z');

const isoAt = (ms: number): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(ms).toISOString() });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.useFakeTimers({ now: START });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useProvidersAtLimit', () => {
  it('gives a provider back once its window resets, with no new reading', () => {
    useAppStore.setState({
      providerLimits: {
        anthropic: {
          providerId: 'anthropic',
          plan: null,
          status: 'reached',
          windows: [
            {
              kind: 'fiveHour',
              model: null,
              status: 'reached',
              usedFraction: 1,
              resetsAt: isoAt(START + 90_000),
            },
          ],
          observedAt: isoAt(START - 60_000),
        },
      },
    });
    const { result } = renderHook(() => useProvidersAtLimit());
    expect(result.current).toEqual(['anthropic']);

    act(() => {
      vi.advanceTimersByTime(180_000);
    });

    expect(result.current).toEqual([]);
  });
});
