// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  insertAgent,
  insertOpenQuestion,
  insertSession,
  insertWorkspace,
  upsertSessionExternalTask,
} from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type MountId,
  type OpenQuestionId,
  type ProjectId,
  type SessionExternalTask,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { TEST_NOW } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryProject,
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
import { cachedStageInfoOf } from '../session-view/cachedStageInfoOf';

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
const TASKS_READ_SQL = 'FROM session_external_tasks t';
const LEDGER_AGENT_ID = brandId<AgentId>({ value: 'agent-ledger' });

type TaskParams = {
  readonly externalId: string;
  readonly title: string;
};

const ledgerTask = ({ externalId, title }: TaskParams): SessionExternalTask => ({
  sessionId: LEDGER_ID,
  provider: 'github',
  externalId,
  identifier: `harborline/ledger-core#${externalId}`,
  url: `https://github.com/harborline/ledger-core/issues/${externalId}`,
  title,
  createdAt: TEST_NOW,
});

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

type HoldSqlParams = {
  readonly sqlPart: string;
  readonly param: string;
};

const holdSql = ({ sqlPart, param }: HoldSqlParams): HeldRead => {
  let release: () => void = () => undefined;
  let reach: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const reached = new Promise<void>((resolve) => {
    reach = resolve;
  });
  vi.mocked(storySqlite().select).mockImplementation(async (sql, params) => {
    if (sql.includes(sqlPart) && params?.[0] === param) {
      reach();
      await gate;
    }
    return realSelect(sql, params);
  });
  return { release, reached };
};

const holdDetailRead = ({ workspaceId }: HoldParams): HeldRead =>
  holdSql({ sqlPart: TASKS_READ_SQL, param: workspaceId });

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
  it('shows the workspace you open before the launcher goes idle while the tidy holds the connection', async () => {
    const { runDbHygiene } = await import('../../../shared/lib/dbBoot');
    const connection = serializeConnection();
    vi.mocked(runDbHygiene).mockImplementation(async () => {
      connection.holdForever();
    });
    const idleCallbacks: Array<() => void> = [];
    vi.stubGlobal('requestIdleCallback', (callback: () => void) => {
      idleCallbacks.push(callback);
      return idleCallbacks.length;
    });
    await useAppStore.getState().hydrate();
    await flush();

    void openFromLauncher({ id: HARBORLINE_ID, title: 'Harborline' });
    for (const callback of idleCallbacks.splice(0)) {
      callback();
    }
    vi.stubGlobal('requestIdleCallback', (callback: () => void) => {
      queueMicrotask(callback);
      return 0;
    });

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

  it('places no session until its open questions are read, however late they arrive', async () => {
    await insertOpenQuestion(storySqlite(), {
      id: brandId<OpenQuestionId>({ value: 'question-ledger' }),
      sessionId: LEDGER_ID,
      text: 'Round per line or per invoice?',
      suggestedAnswers: ['Per line', 'Per invoice'],
      isBlocking: true,
    });
    await useAppStore.getState().hydrate();
    const held = holdSql({ sqlPart: 'FROM open_questions', param: LEDGER_ID });
    const stages = new Set<string>();
    const unsubscribe = useAppStore.subscribe((state) => {
      if (state.boardReady) {
        state.sessions.forEach((session) =>
          stages.add(cachedStageInfoOf({ state, session }).stage),
        );
      }
    });

    const opening = openFromLauncher({ id: HARBORLINE_ID, title: 'Harborline' });
    await held.reached;
    await flush();
    const shown = screenOf(useAppStore.getState());
    held.release();
    await opening;
    unsubscribe();

    expect(shown.boardReady).toBe(false);
    expect([...stages]).toEqual(['attention']);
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

describe('when the rest of a workspace cannot be read', () => {
  const failTasksReadOnce = (): void => {
    let failures = 1;
    vi.mocked(storySqlite().select).mockImplementation(async (sql, params) => {
      if (sql.includes(TASKS_READ_SQL) && failures > 0) {
        failures -= 1;
        throw new Error('tasks unreadable');
      }
      return realSelect(sql, params);
    });
  };

  it('keeps the board, says what failed and fills the rest on retry', async () => {
    await useAppStore.getState().hydrate();
    failTasksReadOnce();

    await openFromLauncher({ id: HARBORLINE_ID, title: 'Harborline' });
    const failed = useAppStore.getState();
    const failedScreen = screenOf(failed);
    const failedDetail = failed.workspaceDetailError;
    const failedTasks = failed.sessionExternalTasks[LEDGER_ID];
    await useAppStore.getState().setCurrentWorkspace({ id: HARBORLINE_ID, isDetailRetry: true });

    expect(failedScreen).toEqual({
      currentWorkspaceId: HARBORLINE_ID,
      boardReady: true,
      switchingToWorkspaceId: null,
      workspaceSwitchError: null,
      sessionIds: [LEDGER_ID],
    });
    expect(failedDetail).toEqual({ workspaceId: HARBORLINE_ID, message: 'tasks unreadable' });
    expect(failedTasks).toBeUndefined();
    const state = useAppStore.getState();
    expect(state.workspaceDetailError).toBeNull();
    expect(state.sessionExternalTasks[LEDGER_ID]).toEqual([]);
    expect(screenOf(state)).toEqual(failedScreen);
  });

  it('drops the retry when you moved to another workspace before it answered', async () => {
    await useAppStore.getState().hydrate();
    failTasksReadOnce();
    await openFromLauncher({ id: HARBORLINE_ID, title: 'Harborline' });
    const held = holdDetailRead({ workspaceId: HARBORLINE_ID });

    const retrying = useAppStore
      .getState()
      .setCurrentWorkspace({ id: HARBORLINE_ID, isDetailRetry: true });
    await held.reached;
    vi.mocked(storySqlite().select).mockImplementation(realSelect);
    await useAppStore.getState().setCurrentWorkspace({ id: NORTHWIND_ID });
    held.release();
    await retrying;

    const state = useAppStore.getState();
    expect(state.currentWorkspaceId).toBe(NORTHWIND_ID);
    expect(state.workspaceDetailError).toBeNull();
    expect(state.sessionExternalTasks[LEDGER_ID]).toBeUndefined();
    expect(state.sessions.map((session) => session.id)).toEqual([RELAY_ID]);
  });
});

describe('while the rest of a workspace loads', () => {
  it('keeps the agent, the folder and the project you changed before the rest arrived', async () => {
    await insertAgent(storySqlite(), {
      id: LEDGER_AGENT_ID,
      sessionId: LEDGER_ID,
      ordinal: 0,
      name: 'implementer',
      status: 'completed',
      outputSummary: 'Reconciled the ledger export.',
    });
    await useAppStore.getState().hydrate();
    const held = holdDetailRead({ workspaceId: HARBORLINE_ID });
    const opening = openFromLauncher({ id: HARBORLINE_ID, title: 'Harborline' });
    await held.reached;
    const mountId = brandId<MountId>({ value: 'mount-ledger-core' });
    const added = buildStoryProject({
      id: brandId<ProjectId>({ value: 'project-notify-relay' }),
      workspaceId: HARBORLINE_ID,
      name: 'notify-relay',
    });
    const [agent] = useAppStore.getState().sessionPhaseRuns[LEDGER_ID] ?? [];
    if (agent === undefined) {
      throw new Error('the board left no agent');
    }
    const edited = { ...agent, outputSummary: 'Reconciled and pushed the ledger export.' };
    useAppStore.setState((state) => ({
      sessionPhaseRuns: { ...state.sessionPhaseRuns, [LEDGER_ID]: [edited] },
      sessionActiveMount: { ...state.sessionActiveMount, [LEDGER_ID]: mountId },
      projects: [...state.projects, added],
    }));
    held.release();
    await opening;

    const state = useAppStore.getState();
    expect(state.sessionPhaseRuns[LEDGER_ID]).toEqual([edited]);
    expect(state.sessionActiveMount[LEDGER_ID]).toBe(mountId);
    expect(state.projects.map((project) => project.id)).toContain(added.id);
  });

  it('keeps a task you linked before the saved ones arrived, next to them', async () => {
    const saved = ledgerTask({ externalId: '41', title: 'Rounding drifts on export' });
    await upsertSessionExternalTask({ db: storySqlite(), task: saved });
    await useAppStore.getState().hydrate();
    const held = holdDetailRead({ workspaceId: HARBORLINE_ID });
    const opening = openFromLauncher({ id: HARBORLINE_ID, title: 'Harborline' });
    await held.reached;
    const linked = ledgerTask({ externalId: '42', title: 'Retry drops the last line' });
    useAppStore.setState((state) => ({
      sessionExternalTasks: { ...state.sessionExternalTasks, [LEDGER_ID]: [linked] },
    }));
    held.release();
    await opening;

    expect(
      (useAppStore.getState().sessionExternalTasks[LEDGER_ID] ?? []).map((task) => task.externalId),
    ).toEqual(['42', '41']);
  });

  it('leaves the saved place alone when you open a session before the launch finishes', async () => {
    const { openLaunchWorkspace } = await import('../boot/openLaunchWorkspace');
    const launch = { projects: [], liveRunIds: new Set<string>() };
    const set = useAppStore.setState;
    const get = useAppStore.getState;
    const still = await openLaunchWorkspace({ set, get, id: HARBORLINE_ID, launch });
    const held = holdDetailRead({ workspaceId: HARBORLINE_ID });

    const opening = openLaunchWorkspace({ set, get, id: HARBORLINE_ID, launch });
    await held.reached;
    useAppStore.setState({ currentSessionId: LEDGER_ID });
    held.release();
    const moved = await opening;

    expect(still.isLatest).toBe(true);
    expect(moved.isLatest).toBe(false);
  });
});
