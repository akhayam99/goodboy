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
