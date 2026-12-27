vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  DEFAULT_WORKFLOW_RULES,
  type IsoDateTime,
  type SessionId,
  type Workflow,
  type WorkflowId,
  type WorkspaceId,
} from '@goodboy/types';
import { aProject, aSession, anAgent, EMPTY_OVERRIDES } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { DiscardParams, StartLaunchParams } from '../../companion/actions/handlerTypes';
import type { PlanInputStep } from '../plan';
import { resolveSpokenArgs } from '../resolve/resolveSpokenArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { sessionStartOf } from './sessionStartOf';
import { sessionStartRunOf } from './sessionStartRunOf';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const ARCHIVED_AT = brandId<IsoDateTime>({ value: '2026-12-14T10:00:00.000Z' });
const session = aSession({ goal: 'Retry webhooks without double credit', workspaceId: WORKSPACE });
const other = aSession({ goal: 'Check webhook signatures', workspaceId: WORKSPACE });
const parquet = aSession({
  goal: 'Migrate ledger exports to Parquet',
  workspaceId: WORKSPACE,
  archivedAt: ARCHIVED_AT,
});
const project = aProject({ workspaceId: WORKSPACE, name: 'ledger-core' });

type CreateSession = ReturnType<StoryStore['getState']>['createSession'];

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WORKSPACE,
    sessions: [session, other],
    archivedSessions: { [WORKSPACE]: [parquet] },
    projects: [project],
    currentSessionId: session.id,
    sessionPhaseRuns: { [other.id]: [] },
    sessionArtifacts: { [other.id]: [] },
    sessionPlans: { [other.id]: [] },
    sessionProjectMounts: { [other.id]: [] },
  });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

describe('session.rename', () => {
  it('renames exactly the named session with the trimmed title and offers the old title back', async () => {
    const renameTask = vi.fn(async () => undefined);
    store.setState({ renameTask });

    const step = await runStep({
      step: {
        commandId: 'session.rename',
        args: { session: other.id, title: '  Signature checks  ' },
      },
    });

    expect(renameTask).toHaveBeenCalledTimes(1);
    expect(renameTask).toHaveBeenCalledWith(other.id, 'Signature checks');
    expect(step?.outcome).toEqual({
      isOk: true,
      touched: [{ kind: 'session', id: other.id }],
      inverse: { args: { session: other.id, title: 'Check webhook signatures' } },
    });
  });

  it('undoes through the history entry by writing the old title back to the same session', async () => {
    const renameTask = vi.fn(async () => undefined);
    store.setState({ renameTask });
    await runStep({
      step: { commandId: 'session.rename', args: { session: other.id, title: 'Signature checks' } },
    });
    const entry = voiceTurnListOf({ state: store.getState() })[0];

    const isUndone = await store.getState().undoHistoryEntry({
      entryId: entry?.id ?? '',
      ports: voiceTestKit({ store, extra: commandMap }).ports,
    });

    expect(isUndone).toBe(true);
    expect(renameTask).toHaveBeenLastCalledWith(other.id, 'Check webhook signatures');
  });

  it('fails in plain words, records nothing as done, and succeeds on retry', async () => {
    store.setState({
      renameTask: vi.fn(async () => {
        throw new Error('db down');
      }),
    });
    const failed = await runStep({
      step: { commandId: 'session.rename', args: { session: other.id, title: 'Signature checks' } },
    });

    expect(failed?.status).toBe('failed');
    expect(
      voiceTurnListOf({ state: store.getState() }).filter((entry) => entry.status === 'done'),
    ).toEqual([]);

    const renameTask = vi.fn(async () => undefined);
    store.setState({ renameTask });
    await store
      .getState()
      .retryStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(renameTask).toHaveBeenCalledTimes(1);
  });

  it('refuses an empty title and a title that is too long', async () => {
    const renameTask = vi.fn(async () => undefined);
    store.setState({ renameTask });

    const empty = await runStep({
      step: { commandId: 'session.rename', args: { session: other.id, title: '   ' } },
    });
    const long = await runStep({
      step: { commandId: 'session.rename', args: { session: other.id, title: 'x'.repeat(500) } },
    });

    expect(empty?.status).toBe('failed');
    expect(long?.status).toBe('failed');
    expect(renameTask).not.toHaveBeenCalled();
  });
});

describe('session.pin and session.unpin', () => {
  it('pins the named session and offers the unpin as the undo', async () => {
    const pinSession = vi.fn(async (sessionId: SessionId) => {
      store.setState({ sessionPins: { [WORKSPACE]: [{ id: sessionId, at: 1 }] } });
    });
    const unpinSession = vi.fn(async () => {
      store.setState({ sessionPins: { [WORKSPACE]: [] } });
    });
    store.setState({ pinSession, unpinSession });

    const step = await runStep({ step: { commandId: 'session.pin', args: { session: other.id } } });

    expect(step?.status).toBe('done');
    expect(pinSession).toHaveBeenCalledTimes(1);
    expect(pinSession).toHaveBeenCalledWith(other.id);

    const entry = voiceTurnListOf({ state: store.getState() })[0];
    await store.getState().undoHistoryEntry({
      entryId: entry?.id ?? '',
      ports: voiceTestKit({ store, extra: commandMap }).ports,
    });

    expect(unpinSession).toHaveBeenCalledWith(other.id);
  });

  it('says the session is already unpinned instead of pretending', async () => {
    const step = await runStep({
      step: { commandId: 'session.unpin', args: { session: other.id } },
    });

    expect(step?.status).toBe('failed');
  });
});

describe('session.delete and session.stopAll', () => {
  it('waits for a confirm that names the dialog, then deletes exactly that session', async () => {
    const deleteTask = vi.fn(async () => undefined);
    store.setState({ deleteTask });

    await runStep({
      step: { commandId: 'session.delete', args: { session: other.id } },
    });

    expect(deleteTask).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.pending).toEqual({
      kind: 'confirm',
      text: 'Delete Check webhook signatures',
      verb: 'Delete',
    });

    await store
      .getState()
      .confirmStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(deleteTask).toHaveBeenCalledTimes(1);
    expect(deleteTask).toHaveBeenCalledWith(other.id);
  });

  it('says Archive it first for a session that holds work, and deletes nothing', async () => {
    const deleteTask = vi.fn(async () => undefined);
    store.setState({
      deleteTask,
      sessionPhaseRuns: { [other.id]: [anAgent({ sessionId: other.id, status: 'completed' })] },
    });

    const step = await runStep({
      step: { commandId: 'session.delete', args: { session: other.id } },
    });

    expect(step).toMatchObject({ status: 'failed', reason: 'Archive it first' });
    expect(deleteTask).not.toHaveBeenCalled();
  });

  it('never deletes when the plan is cancelled instead of confirmed', async () => {
    const deleteTask = vi.fn(async () => undefined);
    store.setState({ deleteTask });
    await runStep({
      step: { commandId: 'session.delete', args: { session: other.id } },
    });

    await store.getState().cancelPlan({ planId: store.getState().voicePlan?.id ?? '' });

    expect(deleteTask).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('skipped');
  });

  it('lead-05 stops at once only the agents of the named session, with Resume as the undo', async () => {
    const here = anAgent({ sessionId: session.id, status: 'running' });
    const elsewhere = anAgent({ sessionId: other.id, status: 'running' });
    const cancelTurnConfirmed = vi.fn(async () => ({ outcome: 'exited' as const, exitedAt: null }));
    store.setState({
      cancelTurnConfirmed,
      sessionPhaseRuns: { [session.id]: [here], [other.id]: [elsewhere] },
    });
    const { riskOf } = await import('../riskOf');
    const command = commandMap.find((candidate) => candidate.id === 'session.stopAll');

    const step = await runStep({
      step: { commandId: 'session.stopAll', args: { session: session.id } },
    });

    expect(command === undefined ? null : riskOf({ command })).toBe('act');
    expect(command?.undo).toBe('toast');
    expect(step?.status).toBe('done');
    expect(cancelTurnConfirmed).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: session.id, agentId: here.id }),
    );
    expect(cancelTurnConfirmed).not.toHaveBeenCalledWith(
      expect.objectContaining({ agentId: elsewhere.id }),
    );
  });
});

describe('session.restore', () => {
  it('says the session was not archived when the archive changed nothing', async () => {
    const bulkArchiveTask = vi.fn(async () => ({ succeeded: [], failed: [other.id] }));
    store.setState({ bulkArchiveTask });

    const step = await runStep({
      step: { commandId: 'session.archive', args: { session: other.id } },
    });

    expect(bulkArchiveTask).toHaveBeenCalledWith([other.id]);
    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('The session was not archived. It is still open.');
  });

  it('restores the archived session and reports it', async () => {
    const bulkUnarchiveTask = vi.fn(async () => ({ succeeded: [parquet.id], failed: [] }));
    store.setState({ bulkUnarchiveTask });

    const step = await runStep({
      step: { commandId: 'session.restore', args: { session: parquet.id } },
    });

    expect(bulkUnarchiveTask).toHaveBeenCalledWith([parquet.id]);
    expect(step?.outcome).toEqual({
      isOk: true,
      touched: [{ kind: 'session', id: parquet.id }],
      inverse: { args: { session: parquet.id } },
    });
  });

  it('fails when nothing was restored, then works on retry', async () => {
    store.setState({
      bulkUnarchiveTask: vi.fn(async () => ({ succeeded: [], failed: [parquet.id] })),
    });
    const failed = await runStep({
      step: { commandId: 'session.restore', args: { session: parquet.id } },
    });

    expect(failed?.status).toBe('failed');
    expect(failed?.reason).toBe('The session was not restored. It is still archived.');

    store.setState({
      bulkUnarchiveTask: vi.fn(async () => ({ succeeded: [parquet.id], failed: [] })),
    });
    await store
      .getState()
      .retryStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });
});

describe('session.start', () => {
  const startPorts = () => ({
    launch: vi.fn(async (_params: StartLaunchParams) => undefined),
    discard: vi.fn(async (_params: DiscardParams) => undefined),
  });

  type StartParams = {
    readonly ports: ReturnType<typeof startPorts>;
    readonly goal: string;
  };

  const runStart = async ({ ports, goal }: StartParams) => {
    const extra = [
      sessionStartOf({ ports }),
      ...commandMap.filter((command) => command.id !== 'session.start'),
    ];
    const kit = voiceTestKit({ store, extra });
    await store.getState().startPlan({
      utterance: 'test',
      ports: kit.ports,
      steps: [{ commandId: 'session.start', args: { project: project.id, goal } }],
    });
    return store.getState().voicePlan?.steps[0];
  };

  it('ses-16 shows the project, the goal and the limit, and starts nothing before the yes', async () => {
    const createSession = vi.fn(async () => ({ session: other }));
    store.setState({ createSession });
    const ports = startPorts();

    const step = await runStart({ ports, goal: ' add a CSV export ' });

    expect(step?.pending?.kind === 'confirm' ? step.pending.text : '').toBe(
      'Start the Lead on ledger-core with no limit: add a CSV export',
    );
    expect(createSession).not.toHaveBeenCalled();

    await store
      .getState()
      .confirmStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: WORKSPACE,
        projectId: project.id,
        goal: 'add a CSV export',
      }),
    );
    expect(ports.launch).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: other.id, startKind: 'lead', ask: 'add a CSV export' }),
    );
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('starts with no project in the workspace the person was in when they asked', async () => {
    const createSession = vi.fn<CreateSession>(async () => ({ session: other }));
    store.setState({ createSession, currentSessionId: null });
    const ports = startPorts();
    const extra = [
      sessionStartOf({ ports }),
      ...commandMap.filter((command) => command.id !== 'session.start'),
    ];
    const kit = voiceTestKit({ store, extra });
    await store.getState().startPlan({
      utterance: 'avvia una sessione per sistemare i retry',
      isOpenMic: true,
      ports: { ...kit.ports, resolveArgs: resolveSpokenArgs },
      steps: [{ commandId: 'session.start', args: { goal: 'sistemare i retry' } }],
    });
    const step = store.getState().voicePlan?.steps[0];

    expect(step?.pending?.kind === 'confirm' ? step.pending.text : '').toBe(
      'Start the Lead with no limit: sistemare i retry',
    );

    store.setState({ currentWorkspaceId: brandId<WorkspaceId>({ value: 'ws-cascadia' }) });
    await store
      .getState()
      .confirmStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: WORKSPACE,
        shouldPickFolders: true,
        goal: 'sistemare i retry',
      }),
    );
    expect(createSession.mock.calls[0]?.[0]).not.toHaveProperty('projectId');
    expect(ports.launch).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: other.id, startKind: 'lead', ask: 'sistemare i retry' }),
    );
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('starts at once when the person said the goal, and asks when words were added', async () => {
    const createSession = vi.fn<CreateSession>(async () => ({ session: other }));
    store.setState({ createSession });
    const ports = startPorts();
    const extra = [
      sessionStartOf({ ports }),
      ...commandMap.filter((command) => command.id !== 'session.start'),
    ];
    const startWith = async (goal: string) => {
      await store.getState().startPlan({
        utterance: 'start a session on ledger-core to find everything legacy in the exports',
        source: 'voice',
        ports: voiceTestKit({ store, extra }).ports,
        steps: [{ commandId: 'session.start', args: { project: project.id, goal } }],
      });
      return store.getState().voicePlan?.steps[0];
    };

    const added = await startWith('find everything legacy in the exports, then push it to main');
    expect(added?.pending?.kind).toBe('confirm');
    expect(ports.launch).not.toHaveBeenCalled();

    const said = await startWith('Find everything that is legacy in the exports');
    expect(said?.status).toBe('done');
    expect(ports.launch).toHaveBeenCalledTimes(1);
  });

  it('starts in the workspace of the plan when it changes while an earlier step waits', async () => {
    const createSession = vi.fn<CreateSession>(async () => ({ session: other }));
    store.setState({ createSession, currentSessionId: null });
    const ports = startPorts();
    const extra = [
      sessionStartOf({ ports }),
      ...commandMap.filter((command) => command.id !== 'session.start'),
    ];
    const kit = voiceTestKit({ store, extra });
    await store.getState().startPlan({
      utterance: 'avvia una sessione per i retry e una per le firme',
      isOpenMic: true,
      ports: { ...kit.ports, resolveArgs: resolveSpokenArgs },
      steps: [
        { commandId: 'session.start', args: { goal: 'sistemare i retry' } },
        { commandId: 'session.start', args: { goal: 'controllare le firme' } },
      ],
    });
    const planId = store.getState().voicePlan?.id ?? '';

    store.setState({ currentWorkspaceId: brandId<WorkspaceId>({ value: 'ws-cascadia' }) });
    await store.getState().confirmStep({ planId, stepIndex: 0 });
    await store.getState().confirmStep({ planId, stepIndex: 1 });

    expect(createSession).toHaveBeenCalledTimes(2);
    expect(createSession.mock.calls.map(([input]) => input.workspaceId)).toEqual([
      WORKSPACE,
      WORKSPACE,
    ]);
    expect(createSession.mock.calls[1]?.[0].goal).toBe('controllare le firme');
  });

  it('starts with the limit of the workspace even when its rules load only while the session is made', async () => {
    const createSession = vi.fn<CreateSession>(async () => {
      store.setState((state) => ({
        workspaceOverrides: {
          ...state.workspaceOverrides,
          [WORKSPACE]: {
            ...EMPTY_OVERRIDES,
            workflowRules: { ...DEFAULT_WORKFLOW_RULES, spendLimitUsd: 5 },
          },
        },
      }));
      return { session: other };
    });
    store.setState({ createSession, workspaceOverrides: {} });
    const ports = startPorts();
    await runStart({ ports, goal: 'fix retries' });

    await store
      .getState()
      .confirmStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(ports.launch).toHaveBeenCalledWith(
      expect.objectContaining({ limit: { usd: 5, source: 'default' } }),
    );
  });

  it('a cancel creates nothing', async () => {
    const createSession = vi.fn(async () => ({ session: other }));
    store.setState({ createSession });
    const ports = startPorts();
    await runStart({ ports, goal: 'fix retries' });

    await store.getState().cancelPlan({ planId: store.getState().voicePlan?.id ?? '' });

    expect(createSession).not.toHaveBeenCalled();
    expect(ports.launch).not.toHaveBeenCalled();
  });

  it('discards the new session when the Lead fails to start, then retries to success', async () => {
    const logError = console.error;
    const kept: Array<unknown> = [];
    const errorSpy = vi.spyOn(console, 'error').mockImplementation((...line: Array<unknown>) => {
      if (line[0] === '[voice] session.start failed') {
        kept.push(line[0]);
        return;
      }
      logError(...line);
    });
    store.setState({ createSession: vi.fn(async () => ({ session: other })) });
    const ports = startPorts();
    ports.launch.mockRejectedValueOnce(new Error('no route'));
    await runStart({ ports, goal: 'fix retries' });
    const planId = store.getState().voicePlan?.id ?? '';

    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.reason).toBe(
      'The session did not start. Nothing was kept.',
    );
    expect(ports.discard).toHaveBeenCalledWith({ sessionId: other.id });
    expect(kept).toEqual(['[voice] session.start failed']);

    await store.getState().retryStep({ planId, stepIndex: 0 });
    const retried = store.getState().voicePlan?.steps[0];
    if (retried?.pending?.kind === 'confirm') {
      await store.getState().confirmStep({ planId, stepIndex: 0 });
    }

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(ports.launch).toHaveBeenCalledTimes(2);
    errorSpy.mockRestore();
  });
});

describe('session.create', () => {
  const created = () => vi.fn(async () => ({ session: other }));

  it('makes the session on the named project, drafts the goal and starts no work', async () => {
    const createSession = created();
    const startSessionFromDraft = vi.fn(async () => other);
    store.setState({ createSession, startSessionFromDraft });
    storySpies.turnSpawn.mockClear();
    storySpies.runTurn.mockClear();

    const step = await runStep({
      step: {
        commandId: 'session.create',
        args: { project: project.id, goal: ' add a CSV export ' },
      },
    });

    expect(step?.describe).toBe('Make a session on ledger-core with a draft: add a CSV export');
    expect(createSession).toHaveBeenCalledTimes(1);
    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: WORKSPACE,
        projectId: project.id,
        title: 'add a CSV export',
        goal: '',
      }),
    );
    expect(startSessionFromDraft).not.toHaveBeenCalled();
    expect(storySpies.turnSpawn).not.toHaveBeenCalled();
    expect(storySpies.runTurn).not.toHaveBeenCalled();
    expect(store.getState().sessionStartDrafts[other.id]).toBe('add a CSV export');
    expect(store.getState().sessionStartDrafts[session.id]).toBeUndefined();
    expect(step?.outcome).toEqual({
      isOk: true,
      touched: [{ kind: 'session', id: other.id }],
      inverse: { args: { session: other.id } },
    });
  });

  it('makes an empty session with no draft when no goal is said, and undo archives it', async () => {
    const createSession = created();
    const bulkArchiveTask = vi.fn(async () => ({ succeeded: [other.id], failed: [] }));
    store.setState({ createSession, bulkArchiveTask });
    storySpies.turnSpawn.mockClear();

    const step = await runStep({
      step: { commandId: 'session.create', args: { project: project.id } },
    });

    expect(step?.status).toBe('done');
    expect(step?.describe).toBe('Make an empty session on ledger-core');
    expect(createSession).toHaveBeenCalledTimes(1);
    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: project.id, goal: '' }),
    );
    expect(createSession).toHaveBeenCalledWith(expect.not.objectContaining({ title: '' }));
    expect(store.getState().sessionStartDrafts).toEqual({});
    expect(store.getState().currentSessionId).toBe(other.id);
    expect(storySpies.turnSpawn).not.toHaveBeenCalled();

    const isUndone = await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports: voiceTestKit({ store, extra: commandMap }).ports,
    });

    expect(isUndone).toBe(true);
    expect(bulkArchiveTask).toHaveBeenCalledWith([other.id]);
  });

  it('fails and creates nothing for a project that is gone', async () => {
    const createSession = created();
    store.setState({ createSession });

    const gone = await runStep({
      step: { commandId: 'session.create', args: { project: 'project-missing', goal: 'x' } },
    });

    expect(gone?.reason).toBe("That project isn't available.");
    expect(createSession).not.toHaveBeenCalled();
    expect(store.getState().sessionStartDrafts).toEqual({});
  });

  it('leaves no draft when the create throws, and retries to success', async () => {
    store.setState({
      createSession: vi.fn(async () => {
        throw new Error('no folder');
      }),
    });
    const failed = await runStep({
      step: {
        commandId: 'session.create',
        args: { project: project.id, goal: 'add a CSV export' },
      },
    });

    expect(failed?.status).toBe('failed');
    expect(store.getState().sessionStartDrafts).toEqual({});

    const createSession = created();
    store.setState({ createSession });
    await store
      .getState()
      .retryStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(createSession).toHaveBeenCalledTimes(1);
    expect(store.getState().sessionStartDrafts[other.id]).toBe('add a CSV export');
  });

  it('undoes by archiving exactly the session it made', async () => {
    const bulkArchiveTask = vi.fn(async () => ({ succeeded: [other.id], failed: [] }));
    store.setState({ createSession: created(), bulkArchiveTask });
    await runStep({
      step: {
        commandId: 'session.create',
        args: { project: project.id, goal: 'add a CSV export' },
      },
    });
    const entry = voiceTurnListOf({ state: store.getState() })[0];

    const isUndone = await store.getState().undoHistoryEntry({
      entryId: entry?.id ?? '',
      ports: voiceTestKit({ store, extra: commandMap }).ports,
    });

    expect(isUndone).toBe(true);
    expect(bulkArchiveTask).toHaveBeenCalledWith([other.id]);
  });
});

describe('session.setLimit and session.clearLimit', () => {
  const budget = {
    sessionId: other.id,
    softCapUsd: 10,
    onExceed: 'warn' as const,
    warnRatio: 0.8,
  };

  it('shows the session and the amount, writes nothing before the yes, then sets exactly that session', async () => {
    const setSessionBudget = vi.fn(async () => undefined);
    store.setState({ setSessionBudget, sessionBudgets: { [other.id]: budget } });

    const step = await runStep({
      step: { commandId: 'session.setLimit', args: { session: other.id, amount: 20 } },
    });

    expect(step?.pending?.kind === 'confirm' ? step.pending.text : '').toBe(
      'Set the limit of Check webhook signatures to $20.00',
    );
    expect(setSessionBudget).not.toHaveBeenCalled();

    await store
      .getState()
      .confirmStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(setSessionBudget).toHaveBeenCalledExactlyOnceWith(other.id, 20, 'warn');
  });

  it('a cancel sets nothing, and a limit changed since the card fails', async () => {
    const setSessionBudget = vi.fn(async () => undefined);
    store.setState({ setSessionBudget, sessionBudgets: { [other.id]: budget } });
    await runStep({
      step: { commandId: 'session.setLimit', args: { session: other.id, amount: 20 } },
    });
    await store.getState().cancelPlan({ planId: store.getState().voicePlan?.id ?? '' });

    await runStep({
      step: { commandId: 'session.setLimit', args: { session: other.id, amount: 20 } },
    });
    store.setState({ sessionBudgets: { [other.id]: { ...budget, softCapUsd: 15 } } });
    await store
      .getState()
      .confirmStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
    expect(setSessionBudget).not.toHaveBeenCalled();
  });

  it('removes the limit of that session after the yes and refuses a session with no limit', async () => {
    const clearSessionBudget = vi.fn(async () => undefined);
    store.setState({ clearSessionBudget, sessionBudgets: { [other.id]: budget } });

    const step = await runStep({
      step: { commandId: 'session.clearLimit', args: { session: other.id } },
    });

    expect(step?.pending?.kind === 'confirm' ? step.pending.text : '').toBe(
      'Remove the $10.00 limit of Check webhook signatures',
    );
    expect(clearSessionBudget).not.toHaveBeenCalled();
    await store
      .getState()
      .confirmStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });
    expect(clearSessionBudget).toHaveBeenCalledExactlyOnceWith(other.id);

    const none = await runStep({
      step: { commandId: 'session.clearLimit', args: { session: session.id } },
    });
    expect(none?.reason).toBe('This session has no limit.');
  });

  it('are confirm commands, as are session.ask and session.start', async () => {
    const { riskOf } = await import('../riskOf');
    const ids = ['session.setLimit', 'session.clearLimit', 'session.ask', 'session.start'];

    expect(
      ids.map((id) => {
        const command = commandMap.find((candidate) => candidate.id === id);
        return command === undefined ? null : riskOf({ command });
      }),
    ).toEqual(['confirm', 'confirm', 'confirm', 'confirm']);
  });
});

describe('session.ask', () => {
  it('shows the question, sends nothing before the yes, then asks about exactly that session', async () => {
    const sendAskQuestion = vi.fn(async () => true);
    store.setState({ sendAskQuestion });

    const step = await runStep({
      step: {
        commandId: 'session.ask',
        args: { session: other.id, question: ' why do the tests fail? ' },
      },
    });

    expect(step?.pending?.kind === 'confirm' ? step.pending.text : '').toBe(
      'Ask about Check webhook signatures: why do the tests fail?',
    );
    expect(sendAskQuestion).not.toHaveBeenCalled();

    await store
      .getState()
      .confirmStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(sendAskQuestion).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: other.id, question: 'why do the tests fail?' }),
    );
  });

  it('a cancel sends nothing', async () => {
    const sendAskQuestion = vi.fn(async () => true);
    store.setState({ sendAskQuestion });
    await runStep({
      step: { commandId: 'session.ask', args: { session: other.id, question: 'why?' } },
    });

    await store.getState().cancelPlan({ planId: store.getState().voicePlan?.id ?? '' });

    expect(sendAskQuestion).not.toHaveBeenCalled();
  });
});

describe('session.effort', () => {
  type EffortParams = {
    readonly sessionId: SessionId;
  };

  const effortOf = ({ sessionId }: EffortParams): string | undefined =>
    store.getState().sessions.find(({ id }) => id === sessionId)?.effort ?? undefined;

  it('sets the effort of the named session only and the undo puts the old level back', async () => {
    const kit = voiceTestKit({ store, extra: commandMap });
    await store.getState().startPlan({
      utterance: 'pensa di più',
      ports: kit.ports,
      steps: [{ commandId: 'session.effort', args: { session: other.id, level: 'high' } }],
    });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(effortOf({ sessionId: other.id })).toBe('high');
    expect(effortOf({ sessionId: session.id })).toBeUndefined();

    const isUndone = await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports: kit.ports,
    });

    expect(isUndone).toBe(true);
    expect(effortOf({ sessionId: other.id })).toBeUndefined();
  });

  it('keeps the old level when the save fails, then a retry sets it', async () => {
    const setSessionConfig = vi
      .fn<ReturnType<StoryStore['getState']>['setSessionConfig']>()
      .mockRejectedValueOnce(new Error('disk full'))
      .mockResolvedValue(undefined);
    store.setState({ setSessionConfig });

    const step = await runStep({
      step: { commandId: 'session.effort', args: { session: other.id, level: 'low' } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe("Couldn't change the effort.");

    await store
      .getState()
      .retryStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(setSessionConfig).toHaveBeenCalledTimes(2);
    expect(setSessionConfig).toHaveBeenLastCalledWith(other.id, { effort: 'low' });
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('refuses a level the app does not offer and writes nothing', async () => {
    const setSessionConfig = vi.fn(async () => undefined);
    store.setState({ setSessionConfig });

    const step = await runStep({
      step: { commandId: 'session.effort', args: { session: other.id, level: 'turbo' } },
    });

    expect(step?.status).toBe('failed');
    expect(setSessionConfig).not.toHaveBeenCalled();
  });
});

describe('sessions.markRead', () => {
  const FINISHED = brandId<IsoDateTime>({ value: '2026-12-16T08:00:00.000Z' });

  it('marks the unread sessions of the named workspace and nothing else', async () => {
    const elsewhere = aSession({
      goal: 'Cascadia exports',
      workspaceId: brandId<WorkspaceId>({ value: 'ws-cascadia' }),
    });
    const markAllAgentsSeen = vi.fn(async () => undefined);
    store.setState({
      sessions: [session, other, elsewhere],
      markAllAgentsSeen,
      sessionPhaseRuns: {
        [other.id]: [anAgent({ sessionId: other.id, lastFinishedAt: FINISHED })],
        [elsewhere.id]: [anAgent({ sessionId: elsewhere.id, lastFinishedAt: FINISHED })],
      },
    });

    const step = await runStep({
      step: { commandId: 'sessions.markRead', args: { workspace: WORKSPACE } },
    });

    expect(step?.describe).toBe('Mark 1 session as read');
    expect(step?.status).toBe('done');
    expect(markAllAgentsSeen).toHaveBeenCalledTimes(1);
    expect(markAllAgentsSeen).toHaveBeenCalledWith({ sessionId: other.id });
  });

  it('says in plain words when nothing is unread', async () => {
    const step = await runStep({
      step: { commandId: 'sessions.markRead', args: { workspace: WORKSPACE } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('Every session is already read.');
  });
});

describe('session.startRun', () => {
  const PRESET = {
    id: brandId<WorkflowId>({ value: 'wf-feature' }),
    workspaceId: WORKSPACE,
    name: 'Feature',
    description: '',
    steps: [],
    isPreset: true,
    createdAt: ARCHIVED_AT,
    updatedAt: ARCHIVED_AT,
  } satisfies Workflow;

  const launchPorts = () => ({
    launch: vi.fn(async (_params: StartLaunchParams) => undefined),
  });

  type RunInParams = {
    readonly ports: ReturnType<typeof launchPorts>;
    readonly workflow?: string;
    readonly utterance?: string;
  };

  const runIn = async ({ ports, workflow, utterance = 'test' }: RunInParams) => {
    const extra = [
      sessionStartRunOf({ ports }),
      ...commandMap.filter((command) => command.id !== 'session.startRun'),
    ];
    const kit = voiceTestKit({ store, extra });
    await store.getState().startPlan({
      utterance,
      ports: kit.ports,
      steps: [
        {
          commandId: 'session.startRun',
          args: {
            session: other.id,
            goal: ' add tests for the retry guard ',
            ...(workflow === undefined ? {} : { workflow }),
          },
        },
      ],
    });
    return store.getState().voicePlan?.steps[0];
  };

  beforeEach(() => {
    store.setState({ phaseTemplates: { [WORKSPACE]: [PRESET] } });
  });

  it('asks first in a session that is neither on screen nor named, whatever the goal says', async () => {
    const ports = launchPorts();

    const step = await runIn({ ports, utterance: 'add tests for the retry guard' });

    expect(step?.status).toBe('needs');
    expect(ports.launch).not.toHaveBeenCalled();
  });

  it('asks first when the goal reads the same as the title of a session in the background', async () => {
    store.setState({
      sessions: store
        .getState()
        .sessions.map((candidate) =>
          candidate.id === other.id
            ? { ...candidate, goal: 'Add tests for the retry guard', title: null }
            : candidate,
        ),
    });
    const ports = launchPorts();

    const step = await runIn({ ports, utterance: 'add tests for the retry guard' });

    expect(step?.status).toBe('needs');
    expect(ports.launch).not.toHaveBeenCalled();
  });

  it('starts at once in the session on screen, or in the one said by name', async () => {
    const named = launchPorts();
    const onScreen = launchPorts();

    await runIn({
      ports: named,
      utterance: 'add tests for the retry guard in check webhook signatures',
    });
    store.setState({ currentSessionId: other.id });
    await runIn({ ports: onScreen, utterance: 'add tests for the retry guard' });

    expect(named.launch).toHaveBeenCalledTimes(1);
    expect(onScreen.launch).toHaveBeenCalledTimes(1);
  });

  it('names the workflow and the session, starts nothing before the yes, then runs in that session', async () => {
    const ports = launchPorts();

    const step = await runIn({ ports, workflow: PRESET.id });

    expect(step?.pending?.kind === 'confirm' ? step.pending.text : '').toBe(
      'Start the Feature workflow in Check webhook signatures: add tests for the retry guard',
    );
    expect(ports.launch).not.toHaveBeenCalled();

    await store
      .getState()
      .confirmStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(ports.launch).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: other.id,
        startKind: 'leadPlan',
        preset: PRESET,
        ask: 'add tests for the retry guard',
        mode: null,
      }),
    );
  });

  it('refuses a workflow that cannot start and launches nothing', async () => {
    const ports = launchPorts();

    const step = await runIn({ ports, workflow: 'wf-missing' });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe("That workflow can't start a run.");
    expect(ports.launch).not.toHaveBeenCalled();
  });

  it('a failed start says so and a retry asks again before it runs', async () => {
    const ports = launchPorts();
    ports.launch.mockRejectedValueOnce(new Error('no route'));
    await runIn({ ports });
    const planId = store.getState().voicePlan?.id ?? '';

    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.reason).toBe('The run did not start.');

    await store.getState().retryStep({ planId, stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('confirm');
    await store.getState().confirmStep({ planId, stepIndex: 0 });

    expect(ports.launch).toHaveBeenCalledTimes(2);
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });
});
