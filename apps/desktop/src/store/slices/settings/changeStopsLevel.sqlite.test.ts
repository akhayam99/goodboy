// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

const { announced } = vi.hoisted(() => ({
  announced: new Array<{ readonly kind: string; readonly key?: string }>(),
}));

vi.mock('../../../shared/lib/dataChanged', () => ({
  announceDataChanged: async ({
    change,
  }: {
    readonly change: { readonly kind: string; readonly key?: string };
  }) => {
    announced.push(change);
  },
  listenDataChanged: async () => () => undefined,
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { seedAutoSession } from '@goodboy/db/test-helpers/auto-seeds';
import { DEFAULT_WORKFLOW_RULES, brandId, type WorkspaceId } from '@goodboy/types';
import { EMPTY_OVERRIDES } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import { readAutoLevel } from '../../runtime/auto/level/readAutoLevel';
import { writeAutoLevel } from '../../runtime/auto/level/writeAutoLevel';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const TARGET = { workspaceId: WORKSPACE };

let useAppStore: StoryStore;

const patchCount = () =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === 'patch_workspace_overrides').length;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  announced.length = 0;
  await openStorySqlite();
  await seedAutoSession({ db: storySqlite() });
  await writeAutoLevel({ db: storySqlite(), target: TARGET, level: 3 });
  stubStoryInvoke({ patch_workspace_overrides: null, browser_cover_end: null });
  useAppStore.setState({
    workspaceOverrides: {
      [WORKSPACE]: {
        ...EMPTY_OVERRIDES,
        workflowRules: { ...DEFAULT_WORKFLOW_RULES, spendLimitUsd: 12 },
      },
    },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('changeStopsLevel', () => {
  it('writes one level for the workspace and nothing else', async () => {
    await useAppStore.getState().changeStopsLevel({ workspaceId: WORKSPACE, level: 4 });

    expect(await readAutoLevel({ db: storySqlite(), target: TARGET })).toBe(4);
    expect(patchCount()).toBe(0);
    expect(useAppStore.getState().workspaceOverrides[WORKSPACE]?.workflowRules).toMatchObject({
      spendLimitUsd: 12,
    });
    expect(
      useAppStore.getState().workspaceOverrides[WORKSPACE]?.workflowRules?.autonomy,
    ).toBeUndefined();
    const held = useAppStore.getState().workspaceValues[WORKSPACE]?.['auto.level'] ?? '';
    expect(JSON.parse(held).defaultLevel).toBe(4);
  });

  it('tells the other windows once, after the level is written', async () => {
    await useAppStore.getState().changeStopsLevel({ workspaceId: WORKSPACE, level: 4 });

    expect(announced).toEqual([{ kind: 'workspace', workspaceId: WORKSPACE, key: 'auto.level' }]);
  });

  it('keeps the old level, says nothing and shows the error when the write fails', async () => {
    vi.spyOn(storySqlite(), 'execute').mockRejectedValueOnce(new Error('disk unavailable'));

    await expect(
      useAppStore.getState().changeStopsLevel({ workspaceId: WORKSPACE, level: 4 }),
    ).rejects.toThrow('disk unavailable');

    expect(await readAutoLevel({ db: storySqlite(), target: TARGET })).toBe(3);
    expect(patchCount()).toBe(0);
    expect(announced).toEqual([]);
  });
});
