// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../store/storyHarness';
import { brandId, type MountId } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import {
  EVERY_PROJECT_EVERY_MS,
  LIVE_MOUNTS_EVERY_MS,
  liveMounts,
  OVERLAP_READ_FAILED,
} from './liveMounts';

let useAppStore: StoryStore;

type Pending = {
  resolve: (value: unknown) => void;
};

type RowParams = {
  readonly mountId: string;
  readonly projectId?: string;
};

const row = ({ mountId, projectId = 'p-1' }: RowParams) => ({
  mountId,
  sessionId: 's-1',
  projectId,
  branch: `hl/${mountId}`,
  createdAt: 1,
  port: 41000,
  hasFixedPort: false,
  paths: ['src/retry/state.ts'],
});

type WatchParams = {
  readonly mountId: string;
};

const flush = (): Promise<unknown> => vi.advanceTimersByTimeAsync(0);

const watch = ({ mountId }: WatchParams): (() => void) =>
  liveMounts.subscribe({
    listener: () => undefined,
    mountId: brandId<MountId>({ value: mountId }),
  });

const askedFor = (): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls.map(([, args]) => (isRecord(args) ? args.mountIds : undefined));

type AnswerParams = {
  readonly index: number;
  readonly rows: ReadonlyArray<ReturnType<typeof row>>;
};

const answer = async ({ index, rows }: AnswerParams): Promise<void> => {
  pending[index]?.resolve(rows);
  await vi.advanceTimersByTimeAsync(0);
};

const shownIds = (): ReadonlyArray<string> =>
  liveMounts.snapshot().mounts.map((mount) => mount.mountId);

const pending: Array<Pending> = [];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  liveMounts.reset();
  pending.length = 0;
  storySpies.tauriInvoke.mockImplementation(
    () =>
      new Promise((resolve) => {
        pending.push({ resolve });
      }),
  );
});

afterEach(() => {
  liveMounts.reset();
  storySpies.tauriInvoke.mockReset();
  vi.useRealTimers();
});

describe('liveMounts', () => {
  it('keeps only the latest answer when an older read lands late', async () => {
    const first = liveMounts.refresh();
    const second = liveMounts.refresh();
    pending[1]?.resolve([row({ mountId: 'fresh' })]);
    await second;
    pending[0]?.resolve([row({ mountId: 'stale' })]);
    await first;

    expect(liveMounts.snapshot().mounts.map((mount) => mount.mountId)).toEqual(['fresh']);
  });

  it('keeps the last mounts and says the read failed when git cannot be read', async () => {
    const ok = liveMounts.refresh();
    pending[0]?.resolve([row({ mountId: 'kept' })]);
    await ok;
    storySpies.tauriInvoke.mockRejectedValueOnce(new Error('git is gone'));

    await liveMounts.refresh();

    expect(liveMounts.snapshot()).toMatchObject({ hasFailed: true, isLoaded: true });
    expect(liveMounts.snapshot().mounts.map((mount) => mount.mountId)).toEqual(['kept']);
  });

  it('reports a failed read with a Retry that reads again', async () => {
    const reportError = vi.fn(async (_params: { retry?: () => Promise<boolean> }) => undefined);
    useAppStore.setState({ reportError });
    storySpies.tauriInvoke.mockRejectedValueOnce(new Error('git is gone'));

    await liveMounts.refresh();

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: OVERLAP_READ_FAILED, coalesceKey: 'overlap-read' }),
    );
    const retried = reportError.mock.calls[0]?.[0].retry?.();
    pending[0]?.resolve([row({ mountId: 'back' })]);

    expect(await retried).toBe(true);
    expect(liveMounts.snapshot()).toMatchObject({ hasFailed: false, isLoaded: true });
    expect(liveMounts.snapshot().mounts.map((mount) => mount.mountId)).toEqual(['back']);
  });

  it('reads once for many listeners and stops when the last one leaves', async () => {
    vi.useFakeTimers();
    const stopA = watch({ mountId: 'm-1' });
    const stopB = watch({ mountId: 'm-1' });
    await flush();
    await answer({ index: 0, rows: [row({ mountId: 'm-1' })] });

    expect(askedFor()).toHaveLength(1);
    stopA();
    stopB();
    await vi.advanceTimersByTimeAsync(LIVE_MOUNTS_EVERY_MS * 2);
    expect(askedFor()).toHaveLength(1);
    watch({ mountId: 'm-1' });
    await flush();
    expect(askedFor()).toHaveLength(2);
  });

  it('starts no read while one still runs, however slow git is', async () => {
    vi.useFakeTimers();
    watch({ mountId: 'm-1' });
    await vi.advanceTimersByTimeAsync(LIVE_MOUNTS_EVERY_MS * 3);

    expect(askedFor()).toHaveLength(1);
    await answer({ index: 0, rows: [row({ mountId: 'm-1' })] });
    await vi.advanceTimersByTimeAsync(LIVE_MOUNTS_EVERY_MS);
    expect(askedFor()).toHaveLength(2);
  });

  it('reads every project first, then only the one on screen, and every project again later', async () => {
    vi.useFakeTimers();
    watch({ mountId: 'm-1' });
    await flush();
    await answer({ index: 0, rows: [row({ mountId: 'm-1' })] });
    await vi.advanceTimersByTimeAsync(LIVE_MOUNTS_EVERY_MS);
    await answer({ index: 1, rows: [row({ mountId: 'm-1' })] });

    expect(askedFor()).toEqual([null, ['m-1']]);
    await vi.advanceTimersByTimeAsync(EVERY_PROJECT_EVERY_MS);
    pending.slice(2).forEach((_, index) => pending[index + 2]?.resolve([row({ mountId: 'm-1' })]));
    await vi.advanceTimersByTimeAsync(LIVE_MOUNTS_EVERY_MS);
    expect(askedFor().slice(2)).toContain(null);
  });

  it('keeps the mounts of other projects and drops one that left the project on screen', async () => {
    vi.useFakeTimers();
    watch({ mountId: 'm-1' });
    await flush();
    await answer({
      index: 0,
      rows: [
        row({ mountId: 'm-1' }),
        row({ mountId: 'm-2' }),
        row({ mountId: 'n-1', projectId: 'p-2' }),
      ],
    });
    await vi.advanceTimersByTimeAsync(LIVE_MOUNTS_EVERY_MS);
    await answer({ index: 1, rows: [row({ mountId: 'm-1' })] });

    expect(shownIds()).toEqual(['n-1', 'm-1']);
  });

  it('reads for a page that opened during the read of another one', async () => {
    vi.useFakeTimers();
    const leave = watch({ mountId: 'm-1' });
    await flush();
    await answer({ index: 0, rows: [row({ mountId: 'm-1' })] });
    await vi.advanceTimersByTimeAsync(LIVE_MOUNTS_EVERY_MS);
    leave();
    watch({ mountId: 'n-1' });
    await flush();
    await answer({ index: 1, rows: [row({ mountId: 'm-1' })] });

    expect(askedFor()).toEqual([null, ['m-1'], ['n-1']]);
  });

  const TWO_PROJECTS = [row({ mountId: 'm-1' }), row({ mountId: 'n-1', projectId: 'p-2' })];

  it('reads both projects of a page that opens with branches of two', async () => {
    vi.useFakeTimers();
    const leave = watch({ mountId: 'm-1' });
    await flush();
    await answer({ index: 0, rows: TWO_PROJECTS });
    leave();
    watch({ mountId: 'm-1' });
    watch({ mountId: 'n-1' });
    await flush();

    expect(askedFor()).toEqual([null, ['m-1', 'n-1']]);
  });

  it('reads at once for a branch of another project that appears later, and only then', async () => {
    vi.useFakeTimers();
    watch({ mountId: 'm-1' });
    await flush();
    await answer({ index: 0, rows: [...TWO_PROJECTS, row({ mountId: 'm-2' })] });
    await vi.advanceTimersByTimeAsync(LIVE_MOUNTS_EVERY_MS);
    await answer({ index: 1, rows: [row({ mountId: 'm-1' }), row({ mountId: 'm-2' })] });
    watch({ mountId: 'm-2' });
    await flush();
    expect(askedFor()).toHaveLength(2);

    watch({ mountId: 'n-1' });
    await flush();

    expect(askedFor().slice(2)).toEqual([['m-1', 'm-2', 'n-1']]);
  });
});
