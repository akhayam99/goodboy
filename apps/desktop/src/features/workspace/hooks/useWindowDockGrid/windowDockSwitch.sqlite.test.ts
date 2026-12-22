import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getWorkspaceValue, insertSession, insertWorkspace, setWorkspaceValue } from '@goodboy/db';
import { brandId, type MountId, type SessionId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { watchWindowDockGrid } from './watchWindowDockGrid';
import { storedDockGridOf } from '../../../../store/slices/drawer/dockGridMemory/storedDockGrid';
import { dockGridWrites } from '../../../../store/slices/drawer/dockGridWrites';
import { EMPTY_DRAWER_GRID, type DrawerGrid } from '../../../../store/slices/drawer/state';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'workspace-northwind' });
const LEDGER = brandId<SessionId>({ value: 'session-ledger' });
const RELAY = brandId<SessionId>({ value: 'session-relay' });

const PULL_REQUEST = {
  kind: 'pull-request',
  sessionId: LEDGER,
  payload: { mountId: brandId<MountId>({ value: 'mount-ledger-core' }) },
} as const;

const SAVED: DrawerGrid = {
  ...EMPTY_DRAWER_GRID,
  columns: [[PULL_REQUEST], [{ kind: 'browser', sessionId: null, payload: null }]],
  used: ['pull-request', 'browser'],
  widths: { browser: 700 },
};

let store: StoryStore;
let stop: () => void = () => undefined;

const kindsOf = (): ReadonlyArray<string> =>
  (store.getState().drawerGrid ?? EMPTY_DRAWER_GRID).columns.flat().map((panel) => panel.kind);

const savedOf = (): Promise<string | null> =>
  getWorkspaceValue({ db: storySqlite(), workspaceId: HARBORLINE, key: 'shell.dock' });

const pastTheSave = async (): Promise<void> => {
  window.dispatchEvent(new Event('focus'));
  await dockGridWrites.run({ key: HARBORLINE, task: async () => undefined });
  await dockGridWrites.run({ key: NORTHWIND, task: async () => undefined });
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({
    turn_list_live: () => [],
    budget_rule_list: () => [],
    budget_alerts_list: () => [],
    workflow_list: () => [],
    step_def_list: () => [],
  });
  const db = await openStorySqlite();
  const workspaces = [
    buildStoryWorkspace({ id: HARBORLINE, name: 'Harborline', slug: 'harborline' }),
    buildStoryWorkspace({ id: NORTHWIND, name: 'Northwind', slug: 'northwind' }),
  ];
  for (const workspace of workspaces) {
    await insertWorkspace({ db, workspace });
  }
  await insertSession(
    db,
    buildStorySession({ id: LEDGER, workspaceId: HARBORLINE, goal: 'Migrate ledger-core' }),
  );
  await insertSession(
    db,
    buildStorySession({ id: RELAY, workspaceId: NORTHWIND, goal: 'Retry notify-relay' }),
  );
  await setWorkspaceValue({
    db,
    workspaceId: HARBORLINE,
    key: 'shell.dock',
    value: storedDockGridOf({ grid: SAVED }),
  });
  store.setState({ workspaces });
  stop = watchWindowDockGrid({ store });
});

afterEach(() => {
  stop();
});

describe('store on sqlite: the dock across a real workspace switch', () => {
  it('brings back every panel, one of a session included, and never saves the cleared grid', async () => {
    await store.getState().setCurrentWorkspace({ id: HARBORLINE });
    await vi.waitFor(() => expect(kindsOf()).toEqual(['pull-request', 'browser']));
    await pastTheSave();
    expect(await savedOf()).toBe(storedDockGridOf({ grid: SAVED }));

    await store.getState().setCurrentWorkspace({ id: NORTHWIND });
    await pastTheSave();
    expect(kindsOf()).toEqual([]);

    await store.getState().setCurrentWorkspace({ id: HARBORLINE });
    await vi.waitFor(() => expect(kindsOf()).toEqual(['pull-request', 'browser']));
    await pastTheSave();
    expect(await savedOf()).toBe(storedDockGridOf({ grid: SAVED }));
  });

  it('keeps the dock when the same workspace loads again', async () => {
    await store.getState().setCurrentWorkspace({ id: HARBORLINE });
    await vi.waitFor(() => expect(kindsOf()).toEqual(['pull-request', 'browser']));

    await store.getState().setCurrentWorkspace({ id: HARBORLINE });
    await pastTheSave();

    expect(kindsOf()).toEqual(['pull-request', 'browser']);
    expect(await savedOf()).toBe(storedDockGridOf({ grid: SAVED }));
  });
});
