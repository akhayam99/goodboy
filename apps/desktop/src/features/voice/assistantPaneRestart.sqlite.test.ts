// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getWorkspaceValue, insertWorkspace } from '@goodboy/db';
import { brandId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { dockGridWrites } from '../../store/slices/drawer/dockGridWrites';
import { selectGridTool } from '../../store/slices/drawer/selectGridTool';
import { EMPTY_DRAWER_GRID } from '../../store/slices/drawer/state';
import { watchWindowDockGrid } from '../workspace/hooks/useWindowDockGrid/watchWindowDockGrid';
import { toggleAssistant } from './toggleAssistant';

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'workspace-northwind' });
const WORKSPACES = [
  buildStoryWorkspace({ id: HARBORLINE, name: 'Harborline', slug: 'harborline' }),
  buildStoryWorkspace({ id: NORTHWIND, name: 'Northwind', slug: 'northwind' }),
];

let store: StoryStore;
let stop: () => void = () => undefined;

const isPaneOpen = (): boolean =>
  selectGridTool({ state: store.getState(), kind: 'assistant' }) !== null;

const kindsOf = (): ReadonlyArray<string> =>
  (store.getState().drawerGrid ?? EMPTY_DRAWER_GRID).columns.flat().map((panel) => panel.kind);

const savedOf = (): Promise<string | null> =>
  getWorkspaceValue({ db: storySqlite(), workspaceId: HARBORLINE, key: 'shell.dock' });

const pastTheSave = async (): Promise<void> => {
  window.dispatchEvent(new Event('focus'));
  await dockGridWrites.run({ key: HARBORLINE, task: async () => undefined });
  await dockGridWrites.run({ key: NORTHWIND, task: async () => undefined });
};

const launch = async (): Promise<void> => {
  await resetStoryStore();
  stubStoryInvoke({
    turn_list_live: () => [],
    budget_rule_list: () => [],
    budget_alerts_list: () => [],
    workflow_list: () => [],
    step_def_list: () => [],
  });
  store.setState({ workspaces: WORKSPACES, currentWorkspaceId: HARBORLINE });
  stop = watchWindowDockGrid({ store });
};

const quit = async (): Promise<void> => {
  stop();
  await dockGridWrites.run({ key: HARBORLINE, task: async () => undefined });
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  const db = await openStorySqlite();
  for (const workspace of WORKSPACES) {
    await insertWorkspace({ db, workspace });
  }
  await launch();
});

afterEach(() => {
  stop();
});

describe('the Goodboy pane across a restart', () => {
  it('comes back when it was open at quit, next to the other panels', async () => {
    store.getState().toggleDrawer({ kind: 'browser', sessionId: null, payload: null });
    toggleAssistant();
    await pastTheSave();
    const before = kindsOf();
    expect(before).toContain('assistant');
    await quit();

    await launch();
    expect(isPaneOpen()).toBe(false);

    await vi.waitFor(() => expect(isPaneOpen()).toBe(true));
    expect(kindsOf()).toEqual(before);
  });

  it('stays closed when it was closed at quit', async () => {
    toggleAssistant();
    await pastTheSave();
    expect(await savedOf()).toContain('assistant');
    toggleAssistant();
    await pastTheSave();
    await quit();

    await launch();
    await pastTheSave();

    expect(isPaneOpen()).toBe(false);
    expect(await savedOf()).not.toContain('"kind":"assistant"');
  });

  it('comes back with its workspace after a visit to another one', async () => {
    toggleAssistant();
    await pastTheSave();

    await store.getState().setCurrentWorkspace({ id: NORTHWIND });
    await pastTheSave();
    expect(isPaneOpen()).toBe(false);

    await store.getState().setCurrentWorkspace({ id: HARBORLINE });
    await vi.waitFor(() => expect(isPaneOpen()).toBe(true));
  });
});
