// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getWorkspaceById, insertWorkspace } from '@goodboy/db';
import { DEFAULT_WORKFLOW_RULES, type OverrideSettings, type WorkspaceId } from '@goodboy/types';
import { aWorkspace, EMPTY_OVERRIDES } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { workspaceInstructionsOf } from '../../../shared/utils/workspaceInstructionsOf';
import { applyWorkspaceSettings } from './plan';
import { loadFlowSources } from './sources';

const OLD = aWorkspace({
  name: 'Harborline',
  slug: 'harborline',
  profile: { roles: ['Designer'], aboutWork: null, workingRules: 'Ask first.', explainMore: [] },
});
const EDITED = aWorkspace({ name: 'Northwind', slug: 'northwind' });

type PatchArgs = {
  readonly workspaceId: WorkspaceId;
  readonly patch: Partial<OverrideSettings>;
};

type CopyParams = {
  readonly from: WorkspaceId;
  readonly to: WorkspaceId;
};

let useAppStore: StoryStore;
let saved: Record<string, OverrideSettings> = {};

const itemsFor = async ({ from, to }: CopyParams) => {
  const sources = await loadFlowSources({ workspaceId: to, scope: 'all' });
  return (sources.find(({ id }) => id === from)?.plan ?? []).flatMap(({ items }) => items);
};

const copy = async ({ from, to }: CopyParams): Promise<void> => {
  const items = await itemsFor({ from, to });
  await applyWorkspaceSettings({
    state: useAppStore.getState(),
    workspaceId: to,
    writes: items.map(({ write }) => write),
  });
};

const instructionsOf = (workspaceId: WorkspaceId): string =>
  workspaceInstructionsOf({ state: useAppStore.getState(), workspaceId });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await insertWorkspace({ db: storySqlite(), workspace: OLD });
  await insertWorkspace({ db: storySqlite(), workspace: EDITED });
  saved = {
    [OLD.id]: EMPTY_OVERRIDES,
    [EDITED.id]: {
      ...EMPTY_OVERRIDES,
      workflowRules: {
        ...DEFAULT_WORKFLOW_RULES,
        spendLimitUsd: 25,
        standingGuidance: 'Use pnpm.',
      },
    },
  };
  stubStoryInvoke({
    get_workspace_overrides: ({ workspaceId }: PatchArgs) => saved[workspaceId] ?? null,
    patch_workspace_overrides: ({ workspaceId, patch }: PatchArgs) => {
      const next = { ...(saved[workspaceId] ?? EMPTY_OVERRIDES), ...patch };
      saved = { ...saved, [workspaceId]: next };
      return next;
    },
  });
  useAppStore.setState({ workspaces: [OLD, EDITED], workspaceOverrides: saved });
});

describe('Copy settings between a workspace with the old field and an edited one', () => {
  it('names one row for the instructions and shows the text it brings', async () => {
    const items = await itemsFor({ from: OLD.id, to: EDITED.id });

    expect(items.map(({ field }) => field)).toEqual(['roles', 'workflowRules']);
    expect(items.at(-1)?.from).toBe('$25 limit · Instructions: Use pnpm.');
    expect(items.at(-1)?.to).toContain('Instructions: Ask first.');
  });

  it('brings the old field into the edited workspace as its one text', async () => {
    await copy({ from: OLD.id, to: EDITED.id });

    expect(instructionsOf(EDITED.id)).toBe('Ask first.');
    expect(saved[EDITED.id]?.workflowRules?.standingGuidance).toBe('Ask first.');
    const stored = await getWorkspaceById({ db: storySqlite(), id: EDITED.id });
    expect(stored?.profile?.workingRules).toBeNull();
    expect(instructionsOf(OLD.id)).toBe('Ask first.');
  });

  it('leaves nothing of the old field behind when the edited text comes in', async () => {
    await copy({ from: EDITED.id, to: OLD.id });

    expect(instructionsOf(OLD.id)).toBe('Use pnpm.');
    const stored = await getWorkspaceById({ db: storySqlite(), id: OLD.id });
    expect(stored?.profile).toEqual({
      roles: ['Designer'],
      aboutWork: null,
      workingRules: null,
      explainMore: [],
    });
  });

  it('puts the old text back when the copy is undone', async () => {
    const items = await itemsFor({ from: EDITED.id, to: OLD.id });
    await copy({ from: EDITED.id, to: OLD.id });

    await applyWorkspaceSettings({
      state: useAppStore.getState(),
      workspaceId: OLD.id,
      writes: items.map(({ undo }) => undo),
    });

    expect(instructionsOf(OLD.id)).toBe('Ask first.');
  });

  it('has nothing left to copy once both hold the same text', async () => {
    await copy({ from: EDITED.id, to: OLD.id });

    expect((await itemsFor({ from: EDITED.id, to: OLD.id })).map(({ field }) => field)).toEqual([]);
  });
});
