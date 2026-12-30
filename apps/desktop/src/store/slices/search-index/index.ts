import { tauriDatabase } from '../../../shared/lib/db';
import { loadSearchWork } from './loadSearchWork';
import { waitForIdle } from './scheduleIdle';
import { searchIndexInitialState } from './state';
import type { GetFn, SearchIndexSlice } from './types';
import type { SliceDeps } from '../../slice-types';

const STATUS_EVERY_STEPS = 10;

let backfillRun: Promise<void> | null = null;

const backfillUntilDone = async (get: GetFn): Promise<void> => {
  const work = await loadSearchWork();
  await work.purgeExcluded({ db: tauriDatabase });
  for (let step = 1; ; step += 1) {
    await waitForIdle();
    const result = await work.fillStep({ db: tauriDatabase, now: Date.now() });
    if (result.isDone) {
      await get().loadSearchIndexStatus();
      return;
    }
    if (step % STATUS_EVERY_STEPS === 0) {
      await get().loadSearchIndexStatus();
    }
  }
};

export const createSearchIndexSlice = ({ set, get }: SliceDeps): SearchIndexSlice => ({
  ...searchIndexInitialState,
  startViewFind: ({ query, target, scope = 'view' }) => {
    set({
      viewFind: {
        query,
        target,
        scope,
        startedAt: Date.now(),
        steps: 0,
        isTyped: false,
        focusSteps: 0,
      },
      lastSearchText: query,
    });
  },
  openViewFind: () => {
    const current = get().viewFind;
    if (current !== null) {
      set({ viewFind: { ...current, focusSteps: current.focusSteps + 1 } });
      return;
    }
    set({
      viewFind: {
        query: get().lastSearchText,
        target: null,
        scope: 'view',
        startedAt: Date.now(),
        steps: 0,
        isTyped: true,
        focusSteps: 1,
      },
    });
  },
  typeViewFind: ({ query }) => {
    const current = get().viewFind;
    if (current === null) {
      return;
    }
    set({
      viewFind: { ...current, query, target: null, steps: 0, isTyped: true },
      lastSearchText: query,
    });
  },
  stepViewFind: ({ delta }) => {
    const current = get().viewFind;
    if (current === null) {
      return;
    }
    set({ viewFind: { ...current, steps: current.steps + delta } });
  },
  stopViewFind: () => {
    set({ viewFind: null });
  },
  rememberSearchText: ({ text }) => {
    set({ lastSearchText: text });
  },
  runSearch: async ({ query }) => {
    const work = await loadSearchWork();
    return work.find({ db: tauriDatabase, query, now: Date.now() });
  },
  loadSearchIndexStatus: async () => {
    const work = await loadSearchWork();
    const status = await work.readStatus({ db: tauriDatabase });
    set({ searchIndexStatus: status });
  },
  backfillSearchIndex: () => {
    if (backfillRun !== null) {
      return backfillRun;
    }
    backfillRun = backfillUntilDone(get).finally(() => {
      backfillRun = null;
    });
    return backfillRun;
  },
  rebuildSearchIndex: async () => {
    set({ isSearchIndexRebuilding: true });
    try {
      await backfillRun;
      const work = await loadSearchWork();
      await work.empty({ db: tauriDatabase });
      await get().loadSearchIndexStatus();
      await get().backfillSearchIndex();
    } finally {
      set({ isSearchIndexRebuilding: false });
    }
  },
  setProjectSearchExcluded: async ({ projectId, isExcluded }) => {
    const work = await loadSearchWork();
    if (isExcluded) {
      await work.exclude({ db: tauriDatabase, projectId, now: Date.now() });
      await get().loadSearchIndexStatus();
      return;
    }
    await work.include({ db: tauriDatabase, projectId });
    await get().loadSearchIndexStatus();
    await get().backfillSearchIndex();
  },
});
