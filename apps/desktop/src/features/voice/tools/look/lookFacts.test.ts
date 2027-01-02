vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { brandId, type IsoDateTime, type Workflow, type WorkflowId } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { StorageFolder } from '../../../../store/slices/storage/types';
import { warmLooks } from '../warmLooks';
import { lookStorage } from './lookStorage';
import { lookUsage } from './lookUsage';
import { lookWorkflows } from './lookWorkflows';

const NOW = Date.parse('2026-12-26T10:00:00.000Z');
const GB = 1024 ** 3;

const STORAGE_STATS = {
  databaseBytes: GB,
  archivedSessionCount: 0,
  archivedTranscriptRows: 0,
  archivedTranscriptBytes: 0,
  snapshotBytes: 0,
  snapshotCount: 0,
  savedVersionsBytes: 0,
  appDataFolder: null,
  diskFreeBytes: 198 * GB,
  checkedAt: NOW,
};

type FolderParams = Pick<StorageFolder, 'path' | 'origin' | 'sizeBytes'>;

const folderOf = ({ path, origin, sizeBytes }: FolderParams): StorageFolder => ({
  path,
  repoRoot: '/repos/ledger-core',
  branch: 'ak/retry',
  origin,
  why: origin === 'in-use' ? 'active-session' : 'archived-session',
  sessionId: null,
  sessionGoal: null,
  mountId: null,
  revision: null,
  ledgerId: null,
  workspaceId: null,
  sessionActivityAt: null,
  sizeBytes,
  sizedAt: sizeBytes === null ? null : NOW,
  facts: null,
  keptAt: null,
  keptUntil: null,
});

let store: StoryStore;
let fx: ReturnType<typeof northwindFixture>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
  store.setState(fx.state);
});

describe('look.workflows', () => {
  it('counts the saved workflows and leaves out deleted ones and drafts of a run', () => {
    const at = brandId<IsoDateTime>({ value: '2026-12-20T09:00:00.000Z' });
    const workflowOf = (patch: Partial<Workflow>): Workflow => ({
      id: brandId<WorkflowId>({ value: patch.name ?? 'workflow' }),
      workspaceId: fx.workspace.id,
      name: 'Feature',
      description: 'Plan, build and review',
      steps: [],
      isPreset: true,
      createdAt: at,
      updatedAt: at,
      ...patch,
    });
    store.setState({
      phaseTemplates: {
        [fx.workspace.id]: [
          workflowOf({}),
          workflowOf({ name: 'Old one', deletedAt: at }),
          workflowOf({ name: 'Run copy', isPreset: false }),
        ],
      },
    });

    expect(lookWorkflows({ state: store.getState(), workspaceId: fx.workspace.id })).toEqual({
      count: 1,
      workflows: [{ name: 'Feature', about: 'Plan, build and review' }],
      concluded: '1 workflow',
    });
  });
});

describe('look.usage', () => {
  it('says how much of each limit is used and names a provider that shares nothing', () => {
    const [first] = store.getState().providers;
    if (first === undefined) {
      throw new Error('no provider in the store');
    }
    store.setState({
      providers: [
        { ...first, id: 'codex', connection: 'connected' },
        { ...first, id: 'cursor', connection: 'connected' },
      ],
      providerLimits: {
        codex: {
          providerId: 'codex',
          plan: null,
          status: 'ok',
          windows: [
            { kind: 'weekly', model: null, status: 'ok', usedFraction: 0.4, resetsAt: null },
          ],
          observedAt: brandId<IsoDateTime>({ value: '2026-12-26T09:00:00.000Z' }),
        },
      },
    });

    expect(lookUsage({ state: store.getState(), now: NOW })).toMatchObject({
      windows: [{ provider: 'Codex', window: 'Weekly', used: '40%' }],
      withoutUsage: ['Cursor'],
    });
  });
});

describe('look.storage', () => {
  it('reads the free space and what Goodboy uses, and loads it when nothing was measured', async () => {
    const loadStorage = vi.fn(async () => undefined);
    store.setState({ loadStorage });

    await warmLooks({
      looks: [{ tool: 'look.storage' }],
      state: store.getState(),
      workspaceId: fx.workspace.id,
    });
    expect(loadStorage).toHaveBeenCalledWith({ shouldMeasureAll: false });
    expect(lookStorage({ state: store.getState(), now: NOW })).toMatchObject({
      coverage: 'notLoaded',
    });

    store.setState({ storageStats: STORAGE_STATS });
    expect(lookStorage({ state: store.getState(), now: NOW })).toMatchObject({
      coverage: 'loaded',
      diskFree: '198 GB',
      database: '1.0 GB',
    });
  });

  it('names the folders nobody measured and never calls their total or the biggest complete', () => {
    store.setState({
      storageStats: STORAGE_STATS,
      storageFolders: [
        folderOf({ path: '/wt/ledger-core', origin: 'in-use', sizeBytes: null }),
        folderOf({ path: '/wt/notify-relay', origin: 'archived', sizeBytes: 2 * GB }),
      ],
    });

    const look = lookStorage({ state: store.getState(), now: NOW });

    expect(look).toMatchObject({
      worktreeFolders: 2,
      worktreeFoldersMeasured: 1,
      worktreeFoldersNotMeasured: ['ledger-core'],
      measuredWorktreesUse: '2.0 GB',
      biggestMeasured: [{ folder: 'notify-relay', size: '2.0 GB' }],
      concluded: expect.stringContaining('1 worktree folder not measured yet'),
    });
    expect(look.concluded).toContain('Open Storage to measure');
    expect(look).not.toHaveProperty('worktreesUse');
    expect(look).not.toHaveProperty('biggest');
  });

  it('gives the whole total and the biggest one once every folder is measured', () => {
    store.setState({
      storageStats: STORAGE_STATS,
      storageFolders: [
        folderOf({ path: '/wt/ledger-core', origin: 'in-use', sizeBytes: 6 * GB }),
        folderOf({ path: '/wt/notify-relay', origin: 'archived', sizeBytes: 2 * GB }),
      ],
    });

    const look = lookStorage({ state: store.getState(), now: NOW });

    expect(look).toMatchObject({
      worktreesUse: '8.0 GB',
      biggest: [{ folder: 'ledger-core' }, { folder: 'notify-relay' }],
    });
    expect(look).not.toHaveProperty('worktreeFoldersNotMeasured');
    expect(look.concluded).not.toContain('not measured');
  });
});
