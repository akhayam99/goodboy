// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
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
} from '../../storyHarness';
import type { AppState } from '../../types';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../shared/lib/dbBoot', async () =>
  (await import('../../storyHarness')).dbBootModuleMock(),
);
vi.mock('../../../features/onboarding/onboardingSettings', async () =>
  (await import('../../storyHarness')).onboardingStoreModuleMock(),
);
vi.mock('../../../features/chat/turn', async () =>
  (await import('../../storyHarness')).turnModuleMock(),
);
vi.mock('../../../features/permissions/permissions', async () =>
  (await import('../../storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../features/providers/providers', async () =>
  (await import('../../storyHarness')).providersModuleMock(),
);
vi.mock('../../../features/providers/routing', async () =>
  (await import('../../storyHarness')).routingModuleMock(),
);
vi.mock('../../../features/budget/budget', async () =>
  (await import('../../storyHarness')).budgetModuleMock(),
);
vi.mock('../../../features/workflows/workflows', async () =>
  (await import('../../storyHarness')).workflowsModuleMock(),
);
vi.mock('../../../features/worktree/worktree', async () =>
  (await import('../../storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../storyHarness')).repoModuleMock(),
);
vi.mock('../../../features/plans/plans', async () =>
  (await import('../../storyHarness')).plansModuleMock(),
);

const HARBORLINE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const NORTHWIND_ID = brandId<WorkspaceId>({ value: 'workspace-northwind' });
const LEDGER_ID = brandId<SessionId>({ value: 'session-ledger' });
const RELAY_ID = brandId<SessionId>({ value: 'session-relay' });
const SESSIONS_READ_SQL = 'SELECT * FROM sessions WHERE workspace_id = ? AND archived_at IS NULL';

type StorySqlite = ReturnType<typeof storySqlite>;

type ScreenFrame = Pick<
  AppState,
  'currentWorkspaceId' | 'boardReady' | 'switchingToWorkspaceId' | 'workspaceSwitchError'
> & {
  readonly sessionIds: ReadonlyArray<SessionId>;
};

type HeldRead = {
  readonly release: () => void;
  readonly reached: Promise<void>;
};

type HoldParams = {
  readonly workspaceId: WorkspaceId;
};

type OpenParams = {
  readonly id: WorkspaceId;
  readonly title: string;
};

type Connection = {
  readonly holdForever: () => void;
};

let useAppStore: StoryStore;
let realSelect: StorySqlite['select'];

const screenOf = (state: AppState): ScreenFrame => ({
  currentWorkspaceId: state.currentWorkspaceId,
  boardReady: state.boardReady,
  switchingToWorkspaceId: state.switchingToWorkspaceId,
  workspaceSwitchError: state.workspaceSwitchError,
  sessionIds: state.sessions.map((session) => session.id),
});

const flush = async (): Promise<void> => {
  for (let tick = 0; tick < 200; tick += 1) {
    await Promise.resolve();
  }
};

const openFromLauncher = ({ id, title }: OpenParams) =>
  useAppStore.getState().openWorkspace({ id, title });

const holdSessionsRead = ({ workspaceId }: HoldParams): HeldRead => {
  let release: () => void = () => undefined;
  let reach: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const reached = new Promise<void>((resolve) => {
    reach = resolve;
  });
  const select = vi.mocked(storySqlite().select);
  const previous = select.getMockImplementation() ?? realSelect;
  select.mockImplementation(async (sql, params) => {
    if (sql.startsWith(SESSIONS_READ_SQL) && params?.[0] === workspaceId) {
      reach();
      await gate;
    }
    return previous(sql, params);
  });
  return { release, reached };
};

const serializeConnection = (): Connection => {
  const db = storySqlite();
  const execute = db.execute.bind(db);
  const transaction = db.transaction.bind(db);
  let tail: Promise<unknown> = Promise.resolve();
  const queued = <T>(run: () => Promise<T>): Promise<T> => {
    const next = tail.then(run);
    tail = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };
  vi.mocked(db.select).mockImplementation((sql, params) => queued(() => realSelect(sql, params)));
  vi.spyOn(db, 'execute').mockImplementation((sql, params) => queued(() => execute(sql, params)));
  vi.spyOn(db, 'transaction').mockImplementation((request) => queued(() => transaction(request)));
  return {
    holdForever: () => {
      void queued(() => new Promise<never>(() => undefined));
    },
  };
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  sessionStorage.clear();
  window.location.hash = '';
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: HARBORLINE_ID, name: 'Harborline', slug: 'harborline' }),
  });
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: NORTHWIND_ID, name: 'Northwind', slug: 'northwind' }),
  });
  await insertSession(
    db,
    buildStorySession({ id: LEDGER_ID, workspaceId: HARBORLINE_ID, goal: 'Reconcile ledger-core' }),
  );
  await insertSession(
    db,
    buildStorySession({ id: RELAY_ID, workspaceId: NORTHWIND_ID, goal: 'Tune notify-relay' }),
  );
  stubStoryInvoke({ turn_list_live: () => [] });
  vi.stubGlobal('requestIdleCallback', (callback: () => void) => {
    queueMicrotask(callback);
    return 0;
  });
  realSelect = db.select.bind(db);
  vi.spyOn(db, 'select');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('opening a workspace from the launcher', () => {
  it('shows the workspace while the database tidy holds the connection', async () => {
    const { runDbHygiene } = await import('../../../shared/lib/dbBoot');
    const connection = serializeConnection();
    vi.mocked(runDbHygiene).mockImplementation(async () => {
      connection.holdForever();
    });
    await useAppStore.getState().hydrate();
    await flush();

    void openFromLauncher({ id: HARBORLINE_ID, title: 'Harborline' });

    await vi.waitFor(() => {
      expect(screenOf(useAppStore.getState())).toEqual({
        currentWorkspaceId: HARBORLINE_ID,
        boardReady: true,
        switchingToWorkspaceId: null,
        workspaceSwitchError: null,
        sessionIds: [LEDGER_ID],
      });
    });
    await vi.waitFor(() => {
      expect(runDbHygiene).toHaveBeenCalledTimes(1);
    });
  });

  it('shows the workspace with skeletons before its rows load, then fills the board', async () => {
    await useAppStore.getState().hydrate();
    const held = holdSessionsRead({ workspaceId: HARBORLINE_ID });

    const opening = openFromLauncher({ id: HARBORLINE_ID, title: 'Harborline' });
    await held.reached;
    const shown = screenOf(useAppStore.getState());
    held.release();
    await opening;

    expect(shown).toEqual({
      currentWorkspaceId: HARBORLINE_ID,
      boardReady: false,
      switchingToWorkspaceId: HARBORLINE_ID,
      workspaceSwitchError: null,
      sessionIds: [],
    });
    expect(screenOf(useAppStore.getState())).toEqual({
      currentWorkspaceId: HARBORLINE_ID,
      boardReady: true,
      switchingToWorkspaceId: null,
      workspaceSwitchError: null,
      sessionIds: [LEDGER_ID],
    });
  });

  it('keeps the second workspace when you switch fast and drops the late rows of the first', async () => {
    await useAppStore.getState().hydrate();
    const heldHarborline = holdSessionsRead({ workspaceId: HARBORLINE_ID });
    const heldNorthwind = holdSessionsRead({ workspaceId: NORTHWIND_ID });

    const first = openFromLauncher({ id: HARBORLINE_ID, title: 'Harborline' });
    await heldHarborline.reached;
    const second = useAppStore.getState().setCurrentWorkspace({ id: NORTHWIND_ID });
    await heldNorthwind.reached;
    const switched = screenOf(useAppStore.getState());
    heldHarborline.release();
    await first;
    const afterLateRows = screenOf(useAppStore.getState());
    heldNorthwind.release();
    await second;

    expect(switched).toEqual({
      currentWorkspaceId: NORTHWIND_ID,
      boardReady: false,
      switchingToWorkspaceId: NORTHWIND_ID,
      workspaceSwitchError: null,
      sessionIds: [],
    });
    expect(afterLateRows).toEqual(switched);
    expect(screenOf(useAppStore.getState())).toEqual({
      currentWorkspaceId: NORTHWIND_ID,
      boardReady: true,
      switchingToWorkspaceId: null,
      workspaceSwitchError: null,
      sessionIds: [RELAY_ID],
    });
  });

  it('stays on the workspace and offers a retry when its rows cannot be read', async () => {
    await useAppStore.getState().hydrate();
    let failures = 1;
    vi.mocked(storySqlite().select).mockImplementation(async (sql, params) => {
      if (sql.startsWith(SESSIONS_READ_SQL) && failures > 0) {
        failures -= 1;
        throw new Error('sessions unreadable');
      }
      return realSelect(sql, params);
    });

    await openFromLauncher({ id: HARBORLINE_ID, title: 'Harborline' });
    const failed = screenOf(useAppStore.getState());
    await useAppStore.getState().setCurrentWorkspace({ id: HARBORLINE_ID });

    expect(failed).toEqual({
      currentWorkspaceId: HARBORLINE_ID,
      boardReady: false,
      switchingToWorkspaceId: null,
      workspaceSwitchError: { workspaceId: HARBORLINE_ID, message: 'sessions unreadable' },
      sessionIds: [],
    });
    expect(screenOf(useAppStore.getState())).toEqual({
      currentWorkspaceId: HARBORLINE_ID,
      boardReady: true,
      switchingToWorkspaceId: null,
      workspaceSwitchError: null,
      sessionIds: [LEDGER_ID],
    });
  });
});
