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
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { workspaceInstructionsOf } from '../../../shared/utils/workspaceInstructionsOf';
import { SQLITE_OVERRIDES_HOST } from '../testing/sqliteOverridesHost';
import { applyWorkspaceSettings } from './plan';
import { loadFlowSources } from './sources';

const OLD = aWorkspace({
  name: 'Harborline',
  slug: 'harborline',
  profile: { roles: ['Designer'], aboutWork: null, workingRules: 'Ask first.', explainMore: [] },
});
const EDITED = aWorkspace({ name: 'Northwind', slug: 'northwind' });

type CopyParams = {
  readonly from: WorkspaceId;
  readonly to: WorkspaceId;
};

let useAppStore: StoryStore;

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
  const edited: OverrideSettings = {
    ...EMPTY_OVERRIDES,
    workflowRules: {
      ...DEFAULT_WORKFLOW_RULES,
      spendLimitUsd: 25,
      standingGuidance: 'Use pnpm.',
    },
  };
  await SQLITE_OVERRIDES_HOST.patch_workspace_overrides({
    workspaceId: EDITED.id,
    patch: { workflowRules: edited.workflowRules },
  });
  stubStoryInvoke(SQLITE_OVERRIDES_HOST);
  useAppStore.setState({
    workspaces: [OLD, EDITED],
    workspaceOverrides: { [OLD.id]: EMPTY_OVERRIDES, [EDITED.id]: edited },
  });
});

describe('Copy settings between a workspace with the old field and an edited one', () => {
  it('names one row for the instructions and shows the text it brings', async () => {
    const items = await itemsFor({ from: OLD.id, to: EDITED.id });

    expect(items.map(({ field, from, to }) => [field, from, to])).toEqual([
      ['roles', 'None', 'Designer'],
      ['instructions', 'Use pnpm.', 'Ask first.'],
    ]);
  });

  it('keeps the limit of the workspace that gets only the text', async () => {
    await copy({ from: OLD.id, to: EDITED.id });

    const stored = await SQLITE_OVERRIDES_HOST.get_workspace_overrides({ workspaceId: EDITED.id });
    expect(stored?.workflowRules).toMatchObject({
      spendLimitUsd: 25,
      standingGuidance: 'Ask first.',
    });
  });

  it('writes all of it or none of it', async () => {
    injectDbFault({ match: /workspace_profiles/ });

    await expect(copy({ from: OLD.id, to: EDITED.id })).rejects.toThrow();

    expect(instructionsOf(EDITED.id)).toBe('Use pnpm.');
    const stored = await SQLITE_OVERRIDES_HOST.get_workspace_overrides({ workspaceId: EDITED.id });
    expect(stored?.workflowRules?.standingGuidance).toBe('Use pnpm.');
    expect(
      (await getWorkspaceById({ db: storySqlite(), id: EDITED.id }))?.profile?.roles ?? [],
    ).toEqual([]);
  });

  it('brings the old field into the edited workspace as its one text', async () => {
    await copy({ from: OLD.id, to: EDITED.id });

    expect(instructionsOf(EDITED.id)).toBe('Ask first.');
    const rules = await SQLITE_OVERRIDES_HOST.get_workspace_overrides({ workspaceId: EDITED.id });
    expect(rules?.workflowRules?.standingGuidance).toBe('Ask first.');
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
