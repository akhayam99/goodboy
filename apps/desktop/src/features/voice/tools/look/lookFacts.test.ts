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
import { warmLooks } from '../warmLooks';
import { lookStorage } from './lookStorage';
import { lookUsage } from './lookUsage';
import { lookWorkflows } from './lookWorkflows';

const NOW = Date.parse('2026-12-26T10:00:00.000Z');
const GB = 1024 ** 3;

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

    store.setState({
      storageStats: {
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
      },
    });
    expect(lookStorage({ state: store.getState(), now: NOW })).toMatchObject({
      coverage: 'loaded',
      diskFree: '198 GB',
      database: '1.0 GB',
    });
  });
});
