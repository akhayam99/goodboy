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
import { brandId, type IsoDateTime, type SessionId, type WorkspaceId } from '@goodboy/types';
import { aProject, aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';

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
    const entry = store.getState().voiceHistory[0];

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
    expect(store.getState().voiceHistory.filter((entry) => entry.status === 'done')).toEqual([]);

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

    const entry = store.getState().voiceHistory[0];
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

  it('stops nothing before the confirm when agents are running', async () => {
    store.setState({
      sessionPhaseRuns: { [session.id]: [anAgent({ sessionId: session.id, status: 'running' })] },
    });

    const step = await runStep({
      step: { commandId: 'session.stopAll', args: { session: session.id } },
    });

    expect(step?.status).toBe('needs');
    expect(step?.pending?.kind).toBe('confirm');
  });
});

describe('session.restore', () => {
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

    store.setState({
      bulkUnarchiveTask: vi.fn(async () => ({ succeeded: [parquet.id], failed: [] })),
    });
    await store
      .getState()
      .retryStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });
});

describe('session.create', () => {
  it('starts the session on the named project and offers to archive it', async () => {
    const startSessionFromDraft = vi.fn(async () => other);
    store.setState({ startSessionFromDraft });

    const step = await runStep({
      step: {
        commandId: 'session.create',
        args: { project: project.id, goal: ' add a CSV export ' },
      },
    });

    expect(startSessionFromDraft).toHaveBeenCalledTimes(1);
    expect(startSessionFromDraft).toHaveBeenCalledWith({
      workspaceId: WORKSPACE,
      start: expect.objectContaining({
        kind: 'task',
        goal: 'add a CSV export',
        mount: { projectId: project.id, reason: 'Picked by voice' },
      }),
    });
    expect(step?.outcome).toEqual({
      isOk: true,
      touched: [{ kind: 'session', id: other.id }],
      inverse: { args: { session: other.id } },
    });
  });

  it('fails and creates nothing for a goal with no words or a project that is gone', async () => {
    const startSessionFromDraft = vi.fn(async () => other);
    store.setState({ startSessionFromDraft });

    const empty = await runStep({
      step: { commandId: 'session.create', args: { project: project.id, goal: '  ' } },
    });
    const gone = await runStep({
      step: { commandId: 'session.create', args: { project: 'project-missing', goal: 'x' } },
    });

    expect(empty?.status).toBe('failed');
    expect(gone?.reason).toBe("That project isn't available.");
    expect(startSessionFromDraft).not.toHaveBeenCalled();
  });

  it('fails when the start throws and retries to success', async () => {
    store.setState({
      startSessionFromDraft: vi.fn(async () => {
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

    const startSessionFromDraft = vi.fn(async () => other);
    store.setState({ startSessionFromDraft });
    await store
      .getState()
      .retryStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(startSessionFromDraft).toHaveBeenCalledTimes(1);
  });
});
