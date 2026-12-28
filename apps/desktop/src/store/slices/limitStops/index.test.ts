import { beforeAll, beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import {
  archiveSession,
  insertAgent,
  insertSession,
  insertWorkspace,
  setSetting,
  listAgentsForSessions,
  purgeAgentForDelete,
  purgeSessionForDelete,
} from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type ProviderRunId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import {
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  injectDbFault,
  injectDbHook,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import { SETTING_LIMIT_CONTINUE_ON_RESET } from '../../../features/settings/settings';
import type { SendTurnInput, SendTurnResult } from '../turn/types';
import type { AppStore } from '../../store';
import { createLimitStopsSlice } from '.';
import type { LimitStop } from './state';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../features/chat/turn', async () =>
  (await import('../../storyHarness')).turnModuleMock(),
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
vi.mock('../../../shared/lib/readLaunchId', () => ({ readLaunchId: async () => 'launch-now' }));

const NOW_MS = Date.UTC(2026, 9, 23, 12, 0, 0);
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const RESET_MS = NOW_MS + 6 * HOUR_MS;
const DUE_MS = RESET_MS + MINUTE_MS;
const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'workspace-northwind' });
const SESSION_ID = brandId<SessionId>({ value: 'session-harborline-limit' });
const AGENT_A = brandId<AgentId>({ value: 'agent-harborline-a' });
const AGENT_B = brandId<AgentId>({ value: 'agent-harborline-b' });
const RUN_1 = brandId<ProviderRunId>({ value: 'run-1' });
const RUN_2 = brandId<ProviderRunId>({ value: 'run-2' });
const RUN_B = brandId<ProviderRunId>({ value: 'run-b' });
const SENT: SendTurnResult = { blockedOverBudget: false };

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type StopParams = {
  readonly runId: ProviderRunId;
  readonly agentId?: AgentId;
};

const stopOf = ({ runId, agentId = AGENT_A }: StopParams): LimitStop => ({
  runId,
  agentId,
  sessionId: SESSION_ID,
  provider: 'anthropic',
  resetAtMs: RESET_MS,
  isScheduled: false,
  input: {
    sessionId: SESSION_ID,
    agentId,
    content: 'finish the export',
    retry: { attempt: 0, provider: 'anthropic', model: 'sonnet-5.5', attachmentRefs: [] },
  },
});

const sendTurn = vi.fn(async (input: SendTurnInput): Promise<SendTurnResult> => {
  input.onStarted?.();
  return SENT;
});
const reportError = vi.fn(async () => undefined);

const rows = () =>
  rowsOf<{ id: string; state: string }>({
    sql: 'SELECT id, state FROM limit_continuations ORDER BY id',
  });

const slice = () => useAppStore.getState();

const shown = () => slice().limitStops;

const goTo = (atMs: number) => vi.setSystemTime(atMs);

const forgetWindow = () =>
  useAppStore.setState({ limitStops: {}, limitStopsWorkspaceId: null, transcripts: {} });

const clickContinue = async () => {
  await slice().continueAfterLimit({ runId: RUN_1 });
  await slice().startDueLimitStops();
};

const recordAndSchedule = async () => {
  await slice().recordLimitStop({ stop: stopOf({ runId: RUN_1 }) });
  await clickContinue();
};

const moveAgentToRun = (runId: ProviderRunId) =>
  storySqlite().execute('UPDATE agents SET provider_run_id = ? WHERE id = ?', [runId, AGENT_A]);

const secondWindow = () => {
  let own: Partial<AppStore> = {};
  const get = (): AppStore => ({ ...useAppStore.getState(), ...own });
  own = createLimitStopsSlice({
    get,
    set: (change) => {
      own = { ...own, ...(typeof change === 'function' ? change(get()) : change) };
    },
  });
  return get;
};

beforeEach(async () => {
  await resetStoryStore();
  vi.useFakeTimers({ now: NOW_MS, toFake: ['Date'] });
  sendTurn.mockClear();
  reportError.mockClear();
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: HARBORLINE, name: 'Harborline', slug: 'harborline' }),
  });
  const session = buildStorySession({
    id: SESSION_ID,
    workspaceId: HARBORLINE,
    goal: 'Export the ledger',
  });
  await insertSession(db, session);
  for (const [ordinal, [id, runId]] of [
    [AGENT_A, RUN_1] as const,
    [AGENT_B, RUN_B] as const,
  ].entries()) {
    await insertAgent(db, {
      id,
      sessionId: SESSION_ID,
      ordinal,
      name: 'implementer',
      status: 'failed',
      providerRunId: runId,
    });
  }
  useAppStore.setState({
    sendTurn,
    reportError,
    sessions: [session],
    sessionPhaseRuns: Object.fromEntries(await listAgentsForSessions(db, [SESSION_ID])),
    authResults: {},
    limitStopsWorkspaceId: HARBORLINE,
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('offering a continue', () => {
  it('stores the stop and starts nothing without a click, however long it waits', async () => {
    await slice().recordLimitStop({ stop: stopOf({ runId: RUN_1 }) });
    goTo(DUE_MS + HOUR_MS);
    await slice().startDueLimitStops();

    expect(await rows()).toEqual([{ id: 'run-1', state: 'offered' }]);
    expect(Object.keys(shown())).toEqual(['run-1']);
    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('keeps only the latest stop of an agent and leaves the others alone', async () => {
    await slice().recordLimitStop({ stop: stopOf({ runId: RUN_1 }) });
    await slice().recordLimitStop({ stop: stopOf({ runId: RUN_B, agentId: AGENT_B }) });
    await slice().recordLimitStop({ stop: stopOf({ runId: RUN_2 }) });

    expect(Object.keys(shown()).sort()).toEqual(['run-2', 'run-b']);
    expect((await rows()).map((row) => row.id)).toEqual(['run-2', 'run-b']);
  });

  it('offers nothing and says so when the stop cannot be saved', async () => {
    injectDbFault({ match: /INSERT INTO limit_continuations/ });

    const outcome = await slice().recordLimitStop({ stop: stopOf({ runId: RUN_1 }) });

    expect(outcome).toBe('failed');
    expect(shown()).toEqual({});
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't save the continuation", sessionId: SESSION_ID }),
    );
  });

  it('never stores a forced start, a one time permission or its answers', async () => {
    const stop = stopOf({ runId: RUN_1 });
    await slice().recordLimitStop({
      stop: {
        ...stop,
        input: {
          ...stop.input,
          force: true,
          permissionOnceAllows: ['Bash(pnpm db:seed)'],
          resolvedAsks: { denied: [], held: [] },
        },
      },
    });

    const [row] = await rowsOf<{ payload_json: string }>({
      sql: 'SELECT payload_json FROM limit_continuations',
    });
    expect(row?.payload_json).not.toMatch(/force|permissionOnceAllows|resolvedAsks/);
  });
});

describe('starting a scheduled continue', () => {
  it('waits for the reset and a minute more, then sends the request once', async () => {
    await recordAndSchedule();
    await clickContinue();
    goTo(DUE_MS - 1);
    await slice().startDueLimitStops();
    expect(shown()[RUN_1]?.isScheduled).toBe(true);
    expect(sendTurn).not.toHaveBeenCalled();

    goTo(DUE_MS);
    await slice().startDueLimitStops();
    await slice().startDueLimitStops();

    expect(sendTurn).toHaveBeenCalledOnce();
    expect(sendTurn).toHaveBeenCalledWith(expect.objectContaining(stopOf({ runId: RUN_1 }).input));
    expect(shown()).toEqual({});
    expect(await rows()).toEqual([]);
    expect(slice().transcripts[AGENT_A]).toContainEqual(
      expect.objectContaining({
        kind: 'decision_note',
        message: expect.stringContaining('Continued after the usage limit reset at'),
      }),
    );
  });

  it('starts right after the click when the reset has already passed', async () => {
    await slice().recordLimitStop({ stop: stopOf({ runId: RUN_1 }) });
    goTo(DUE_MS + 3 * HOUR_MS);

    await clickContinue();

    expect(sendTurn).toHaveBeenCalledOnce();
  });

  it('drops a forced start when the click comes in the same window', async () => {
    const stop = stopOf({ runId: RUN_1 });
    await slice().recordLimitStop({ stop: { ...stop, input: { ...stop.input, force: true } } });
    await clickContinue();
    goTo(DUE_MS);
    await slice().startDueLimitStops();

    expect(sendTurn).toHaveBeenCalledOnce();
    expect(sendTurn.mock.calls[0]?.[0].force).not.toBe(true);
  });

  it('finds the continue again after a restart, without what must not be stored', async () => {
    const stop = stopOf({ runId: RUN_1 });
    await slice().recordLimitStop({ stop: { ...stop, input: { ...stop.input, force: true } } });
    await clickContinue();
    forgetWindow();

    goTo(DUE_MS + 2 * HOUR_MS);
    await slice().loadLimitStops({ workspaceId: HARBORLINE });

    expect(sendTurn).toHaveBeenCalledOnce();
    expect(sendTurn.mock.calls[0]?.[0]).toMatchObject(stop.input);
    expect(sendTurn.mock.calls[0]?.[0].force).toBeUndefined();
  });

  it('starts on the first check after a sleep jumped over the reset', async () => {
    await recordAndSchedule();
    goTo(RESET_MS + 20 * HOUR_MS);
    await slice().startDueLimitStops();

    expect(sendTurn).toHaveBeenCalledOnce();
  });

  it('offers the button again instead of starting a day late', async () => {
    await recordAndSchedule();
    goTo(RESET_MS + 24 * HOUR_MS + MINUTE_MS);
    await slice().startDueLimitStops();

    expect(sendTurn).not.toHaveBeenCalled();
    expect(shown()[RUN_1]?.isScheduled).toBe(false);
    expect(await rows()).toEqual([{ id: 'run-1', state: 'offered' }]);
    expect(slice().notifications).toMatchObject([
      {
        title: 'Missed the usage limit reset',
        body: 'implementer could not start within a day of the reset. Continue it from the session.',
      },
    ]);
  });

  it('starts once when two windows check at the same moment', async () => {
    await recordAndSchedule();
    const other = secondWindow();
    await other().loadLimitStops({ workspaceId: HARBORLINE });
    expect(other().limitStops[RUN_1]?.isScheduled).toBe(true);

    goTo(DUE_MS);
    await Promise.all([slice().startDueLimitStops(), other().startDueLimitStops()]);
    await other().startDueLimitStops();

    expect(sendTurn).toHaveBeenCalledOnce();
    expect(other().limitStops).toEqual({});
  });

  it('starts nothing for a workspace that is not open', async () => {
    await recordAndSchedule();
    useAppStore.setState({ limitStops: {}, limitStopsWorkspaceId: NORTHWIND });
    goTo(DUE_MS);
    await slice().startDueLimitStops();

    expect(sendTurn).not.toHaveBeenCalled();
    expect(await rows()).toEqual([{ id: 'run-1', state: 'scheduled' }]);
  });

  it('finds the continue again when the person comes back to its workspace', async () => {
    await insertWorkspace({
      db: storySqlite(),
      workspace: buildStoryWorkspace({ id: NORTHWIND, name: 'Northwind', slug: 'northwind' }),
    });
    stubStoryInvoke({ turn_list_live: () => [] });
    await recordAndSchedule();
    await slice().setCurrentWorkspace({ id: NORTHWIND });
    expect(slice().workspaceSwitchError).toBeNull();
    expect(shown()).toEqual({});
    goTo(DUE_MS);

    await slice().setCurrentWorkspace({ id: HARBORLINE });

    await vi.waitFor(() => expect(sendTurn).toHaveBeenCalledOnce());
    expect(sendTurn.mock.calls[0]?.[0].content).toBe('finish the export');
  });

  it('says once that an agent of another workspace waits for its workspace', async () => {
    await recordAndSchedule();
    useAppStore.setState({ limitStops: {}, limitStopsWorkspaceId: NORTHWIND });
    goTo(RESET_MS + MINUTE_MS);
    await slice().startDueLimitStops();
    expect(slice().notifications).toEqual([]);

    goTo(RESET_MS + 3 * MINUTE_MS);
    await slice().startDueLimitStops();
    useAppStore.setState({ notifications: [] });
    await slice().startDueLimitStops();
    expect(slice().notifications).toEqual([]);
    const stored = await rowsOf({ sql: 'SELECT title, body FROM notifications' });
    expect(stored).toEqual([
      {
        title: 'Ready to continue in Harborline',
        body: 'implementer continues when you open this workspace.',
      },
    ]);
  });

  it('waits until the sign-in of the providers is known', async () => {
    await recordAndSchedule();
    useAppStore.setState({ authResults: null });
    goTo(DUE_MS);
    await slice().startDueLimitStops();
    expect(sendTurn).not.toHaveBeenCalled();

    useAppStore.setState({ authResults: {} });
    await slice().startDueLimitStops();
    expect(sendTurn).toHaveBeenCalledOnce();
  });
});

describe('what stops a scheduled continue', () => {
  it('does not start after a cancel, and starts after a second click', async () => {
    await recordAndSchedule();
    await slice().cancelLimitContinue({ runId: RUN_1 });
    goTo(DUE_MS);
    await slice().startDueLimitStops();
    expect(sendTurn).not.toHaveBeenCalled();
    expect(shown()[RUN_1]?.isScheduled).toBe(false);

    await clickContinue();
    expect(sendTurn).toHaveBeenCalledOnce();
  });

  it('stays scheduled and says so when the cancel cannot be saved', async () => {
    await recordAndSchedule();
    injectDbFault({ match: /UPDATE limit_continuations/ });

    await slice().cancelLimitContinue({ runId: RUN_1 });

    expect(shown()[RUN_1]?.isScheduled).toBe(true);
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't cancel the continuation" }),
    );
  });

  it('stays offered and says so when the click cannot be saved', async () => {
    await slice().recordLimitStop({ stop: stopOf({ runId: RUN_1 }) });
    injectDbFault({ match: /UPDATE limit_continuations/ });

    await clickContinue();

    expect(shown()[RUN_1]?.isScheduled).toBe(false);
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't save the continuation" }),
    );
  });

  it.each([
    ['archived', () => archiveSession(storySqlite(), SESSION_ID)],
    ['deleted', () => purgeSessionForDelete({ db: storySqlite(), id: SESSION_ID })],
  ])('starts nothing in a session that was %s', async (_state, leave) => {
    await recordAndSchedule();
    await leave();
    goTo(DUE_MS);
    await slice().startDueLimitStops();

    expect(sendTurn).not.toHaveBeenCalled();
    expect(shown()).toEqual({});
  });

  it('starts nothing for a deleted agent', async () => {
    await recordAndSchedule();
    await purgeAgentForDelete({ db: storySqlite(), id: AGENT_A });
    goTo(DUE_MS);
    await slice().startDueLimitStops();

    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('starts nothing when another window already gave the agent a new turn', async () => {
    await recordAndSchedule();
    await moveAgentToRun(RUN_2);
    goTo(DUE_MS);
    await slice().startDueLimitStops();

    expect(sendTurn).not.toHaveBeenCalled();
    expect(shown()).toEqual({});
    expect(await rows()).toEqual([]);
  });

  it('loses to a manual turn that lands between the check and the start', async () => {
    await recordAndSchedule();
    injectDbHook({
      match: /SET state = 'starting'/,
      before: async () => {
        await moveAgentToRun(RUN_2);
      },
    });
    goTo(DUE_MS);
    await slice().startDueLimitStops();

    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('forgets the stops of an agent that got a new turn and leaves the others', async () => {
    await recordAndSchedule();
    await slice().recordLimitStop({ stop: stopOf({ runId: RUN_B, agentId: AGENT_B }) });

    await slice().clearAgentLimitStops({ agentId: AGENT_A });

    expect(Object.keys(shown())).toEqual(['run-b']);
    expect(await rows()).toEqual([{ id: 'run-b', state: 'offered' }]);
  });
});

describe('a start that does not go through', () => {
  it('offers the button again when the budget refuses the turn', async () => {
    sendTurn.mockResolvedValueOnce({ blockedOverBudget: true });
    await recordAndSchedule();
    goTo(DUE_MS);
    await slice().startDueLimitStops();
    await slice().startDueLimitStops();

    expect(sendTurn).toHaveBeenCalledOnce();
    expect(shown()[RUN_1]?.isScheduled).toBe(false);
    expect(await rows()).toEqual([{ id: 'run-1', state: 'offered' }]);
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't continue after the usage limit" }),
    );
  });

  it('says so and offers the button again when the turn cannot start', async () => {
    sendTurn.mockRejectedValueOnce(new Error('disk full'));
    await recordAndSchedule();
    goTo(DUE_MS);
    await slice().startDueLimitStops();

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Couldn't continue after the usage limit",
        sessionId: SESSION_ID,
      }),
    );
    expect(await rows()).toEqual([{ id: 'run-1', state: 'offered' }]);
  });

  it('keeps only the new stop when the provider is still at its limit', async () => {
    sendTurn.mockImplementationOnce(async (input) => {
      input.onStarted?.();
      await moveAgentToRun(RUN_2);
      await slice().recordLimitStop({
        stop: { ...stopOf({ runId: RUN_2 }), resetAtMs: DUE_MS + 5 * HOUR_MS },
      });
      return SENT;
    });
    await recordAndSchedule();
    goTo(DUE_MS);
    await slice().startDueLimitStops();
    await vi.waitFor(async () => expect(await rows()).toEqual([{ id: 'run-2', state: 'offered' }]));
    await slice().startDueLimitStops();

    expect(sendTurn).toHaveBeenCalledOnce();
    expect(Object.keys(shown())).toEqual(['run-2']);
  });

  it('tries again at the next check when the database fails', async () => {
    await recordAndSchedule();
    goTo(DUE_MS);
    injectDbFault({ match: /SET state = 'starting'/ });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await slice().startDueLimitStops();
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
    expect(sendTurn).not.toHaveBeenCalled();
    expect(await rows()).toEqual([{ id: 'run-1', state: 'scheduled' }]);

    await slice().startDueLimitStops();
    expect(sendTurn).toHaveBeenCalledOnce();
  });

  it('offers a start that an earlier launch never finished, and starts nothing alone', async () => {
    await recordAndSchedule();
    await storySqlite().execute(
      "UPDATE limit_continuations SET state = 'starting', claimed_launch = 'launch-before'",
    );
    forgetWindow();
    goTo(DUE_MS);
    await slice().loadLimitStops({ workspaceId: HARBORLINE });

    expect(sendTurn).not.toHaveBeenCalled();
    expect(shown()[RUN_1]?.isScheduled).toBe(false);
  });

  it('drops a stored request it cannot read', async () => {
    await recordAndSchedule();
    await storySqlite().execute(`UPDATE limit_continuations SET payload_json = '{"v":9}'`);
    forgetWindow();
    goTo(DUE_MS);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await slice().loadLimitStops({ workspaceId: HARBORLINE });

    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
    expect(sendTurn).not.toHaveBeenCalled();
    expect(shown()).toEqual({});
  });
});

describe('continuing on its own', () => {
  const turnOn = () => setSetting(storySqlite(), SETTING_LIMIT_CONTINUE_ON_RESET, 'true');

  const countOf = async () => {
    const [row] = await rowsOf<{ automatic_starts: number }>({
      sql: 'SELECT automatic_starts FROM limit_continuations',
    });
    return row?.automatic_starts;
  };

  const hitLimitAgain = (index: number) => async (input: SendTurnInput) => {
    input.onStarted?.();
    const runId = brandId<ProviderRunId>({ value: `run-again-${index}` });
    await moveAgentToRun(runId);
    await slice().recordLimitStop({
      stop: { ...stopOf({ runId }), resetAtMs: Date.now() + HOUR_MS },
    });
    return SENT;
  };

  it('is scheduled without a click and starts at the reset when the setting is on', async () => {
    await turnOn();
    const outcome = await slice().recordLimitStop({ stop: stopOf({ runId: RUN_1 }) });

    expect(outcome).toBe('scheduled');
    expect(shown()[RUN_1]?.isScheduled).toBe(true);
    goTo(DUE_MS);
    await slice().startDueLimitStops();
    expect(sendTurn).toHaveBeenCalledOnce();
  });

  it('waits for the person when the setting is turned off before the reset', async () => {
    await turnOn();
    await slice().recordLimitStop({ stop: stopOf({ runId: RUN_1 }) });
    await setSetting(storySqlite(), SETTING_LIMIT_CONTINUE_ON_RESET, 'false');
    await slice().startDueLimitStops();
    expect(await rows()).toEqual([{ id: 'run-1', state: 'offered' }]);
    expect(shown()[RUN_1]?.isScheduled).toBe(false);
    goTo(DUE_MS);
    await slice().startDueLimitStops();
    expect(sendTurn).not.toHaveBeenCalled();

    await clickContinue();

    expect(sendTurn).toHaveBeenCalledOnce();
  });

  it('never carries a forced start or a one time permission into its own start', async () => {
    await turnOn();
    const stop = stopOf({ runId: RUN_1 });
    await slice().recordLimitStop({
      stop: { ...stop, input: { ...stop.input, force: true, permissionOnceAllows: ['Bash'] } },
    });
    goTo(DUE_MS);
    await slice().startDueLimitStops();

    expect(sendTurn.mock.calls[0]?.[0].force).toBeUndefined();
    expect(sendTurn.mock.calls[0]?.[0].permissionOnceAllows).toBeUndefined();
  });

  it('starts at most 3 times in a row, then waits for the person', async () => {
    await turnOn();
    await slice().recordLimitStop({ stop: stopOf({ runId: RUN_1 }) });
    goTo(DUE_MS);
    for (const index of [1, 2, 3]) {
      expect(await countOf()).toBe(index);
      sendTurn.mockImplementationOnce(hitLimitAgain(index));
      await slice().startDueLimitStops();
      await vi.waitFor(() => expect(Object.keys(shown())).toEqual([`run-again-${index}`]));
      goTo(Date.now() + HOUR_MS + MINUTE_MS);
    }
    await slice().startDueLimitStops();

    expect(sendTurn).toHaveBeenCalledTimes(3);
    expect(await rows()).toEqual([{ id: 'run-again-3', state: 'offered' }]);
    expect(slice().notifications).toMatchObject([
      {
        title: 'Stopped after 3 usage limits in a row',
        body: 'implementer waits for you. Continue it from the session.',
      },
    ]);
  });

  it('counts again from the start after a click', async () => {
    await turnOn();
    await slice().recordLimitStop({ stop: stopOf({ runId: RUN_1 }) });
    await slice().cancelLimitContinue({ runId: RUN_1 });
    await clickContinue();
    expect(await countOf()).toBe(0);
  });

  it('starts nothing after the person cancels it', async () => {
    await turnOn();
    await slice().recordLimitStop({ stop: stopOf({ runId: RUN_1 }) });
    await slice().cancelLimitContinue({ runId: RUN_1 });
    goTo(DUE_MS);
    await slice().startDueLimitStops();

    expect(sendTurn).not.toHaveBeenCalled();
  });

  it.each<readonly [string, Partial<LimitStop>]>([
    ['more than a day away', { resetAtMs: NOW_MS + 24 * HOUR_MS + 1 }],
    [
      'of an agent that works for the Lead',
      { input: { ...stopOf({ runId: RUN_1 }).input, origin: 'delegation' } },
    ],
  ])('waits for a click for a limit %s', async (_case, change) => {
    await turnOn();
    const outcome = await slice().recordLimitStop({
      stop: { ...stopOf({ runId: RUN_1 }), ...change },
    });

    expect(outcome).toBe('offered');
  });
});
