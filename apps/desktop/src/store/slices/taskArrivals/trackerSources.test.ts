vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { linearTaskOf } from '../../../test/storyHarness/linearTaskOf';
import { TRACKER_REFRESH_TIMEOUT_MS } from './refreshTrackerItems';

let store: StoryStore;

const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const ACME = brandId<WorkspaceId>({ value: 'ws-acme' });

const task = linearTaskOf({
  id: 'lin-1',
  identifier: 'NW-1',
  title: 'Reconcile Harborline payouts',
  updatedAt: '2026-12-15T10:00:00.000Z',
});

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('noteTrackerFetch', () => {
  it('stores the read of one source for the workspace it names, with its time', () => {
    store.getState().noteTrackerFetch({
      workspaceId: NORTHWIND,
      provider: 'linear',
      records: [task],
      fetchedAt: 1_000,
    });

    expect(store.getState().trackerSources[NORTHWIND]?.linear).toEqual({
      records: [task],
      fetchedAt: 1_000,
    });
    expect(store.getState().trackerSources[ACME]).toBeUndefined();
  });

  it('replaces only the source it names', () => {
    const { noteTrackerFetch } = store.getState();
    noteTrackerFetch({ workspaceId: NORTHWIND, provider: 'linear', records: [task], fetchedAt: 1 });
    noteTrackerFetch({ workspaceId: NORTHWIND, provider: 'github', records: [], fetchedAt: 2 });

    expect(store.getState().trackerSources[NORTHWIND]?.linear?.records).toEqual([task]);
    expect(store.getState().trackerSources[NORTHWIND]?.github?.fetchedAt).toBe(2);
  });

  it('drops a late read that is older than the one already held', () => {
    const { noteTrackerFetch } = store.getState();
    noteTrackerFetch({ workspaceId: NORTHWIND, provider: 'linear', records: [task], fetchedAt: 5 });
    noteTrackerFetch({ workspaceId: NORTHWIND, provider: 'linear', records: [], fetchedAt: 3 });

    expect(store.getState().trackerSources[NORTHWIND]?.linear).toEqual({
      records: [task],
      fetchedAt: 5,
    });
  });
});

describe('refreshTrackerItems', () => {
  it('fails at once when no source of the workspace was ever read', async () => {
    const retryTaskFeed = vi.fn();
    store.setState({ retryTaskFeed });

    await expect(store.getState().refreshTrackerItems({ workspaceId: NORTHWIND })).rejects.toThrow(
      'Tasks are not loaded yet',
    );
    expect(retryTaskFeed).not.toHaveBeenCalled();
  });

  it('asks the feed of that workspace again and settles once every source is read again', async () => {
    const { noteTrackerFetch } = store.getState();
    noteTrackerFetch({ workspaceId: NORTHWIND, provider: 'linear', records: [], fetchedAt: 1 });
    const retryTaskFeed = vi.fn(() =>
      noteTrackerFetch({
        workspaceId: NORTHWIND,
        provider: 'linear',
        records: [task],
        fetchedAt: Date.now() + 1,
      }),
    );
    store.setState({ retryTaskFeed });

    await store.getState().refreshTrackerItems({ workspaceId: NORTHWIND });

    expect(retryTaskFeed).toHaveBeenCalledWith({ workspaceId: NORTHWIND });
    expect(store.getState().trackerSources[NORTHWIND]?.linear?.records).toEqual([task]);
  });

  it('gives up and keeps the old read when the feed never answers', async () => {
    store.getState().noteTrackerFetch({
      workspaceId: NORTHWIND,
      provider: 'linear',
      records: [task],
      fetchedAt: 1,
    });
    store.setState({ retryTaskFeed: vi.fn() });
    vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] });

    const pending = store.getState().refreshTrackerItems({ workspaceId: NORTHWIND });
    const settled = expect(pending).rejects.toThrow('Tasks did not answer');
    await vi.advanceTimersByTimeAsync(TRACKER_REFRESH_TIMEOUT_MS + 1_000);
    await settled;

    expect(store.getState().trackerSources[NORTHWIND]?.linear?.records).toEqual([task]);
  });
});
