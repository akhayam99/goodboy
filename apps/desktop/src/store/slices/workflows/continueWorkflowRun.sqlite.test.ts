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

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  attachWorkflowToSession,
  getSessionById,
  insertSession,
  insertWorkspace,
  updateWorkflowRunOrchestrationOutcome,
  updateWorkflowRunOrchestrationStop,
} from '@goodboy/db';
import {
  brandId,
  type IsoDateTime,
  type WorkflowId,
  type WorkflowOrchestrationStop,
  type WorkflowRunId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession, aWorkflowRun } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  injectDbHook,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySqlite,
  type StoryStore,
} from '../../storyHarness';

type StoryState = ReturnType<StoryStore['getState']>;

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-acme' });
const WORKFLOW_ID = brandId<WorkflowId>({ value: 'workflow-acme-payments' });
const RUN_ID = brandId<WorkflowRunId>({ value: 'run-acme-payments' });
const NOW = brandId<IsoDateTime>({ value: '2026-12-01T09:00:00.000Z' });
const SESSION = aSession({
  workspaceId: WORKSPACE_ID,
  goal: 'Retry failed charges in payments-api',
});

const CLEAR_WRITE = /orchestration_stop_kind = 'failure', orchestration_outcome = NULL/;

const STOP: WorkflowOrchestrationStop = { kind: 'operator', message: 'Stopped by you' };

let useAppStore: StoryStore;
let orchestrateNextStep: ReturnType<typeof vi.fn<StoryState['orchestrateNextStep']>>;

const storedRun = async () =>
  (await getSessionById(storySqlite(), SESSION.id))?.workflowRuns.find((run) => run.id === RUN_ID);

const runNow = () =>
  useAppStore
    .getState()
    .sessions.find((candidate) => candidate.id === SESSION.id)
    ?.workflowRuns.find((run) => run.id === RUN_ID);

const closeWhenTheClearIsWritten = (): Array<string> => {
  const closed: Array<string> = [];
  injectDbHook({
    match: CLEAR_WRITE,
    before: async () => {
      closed.push(await useAppStore.getState().closeWorkflowRun(SESSION.id, RUN_ID));
    },
  });
  return closed;
};

const expectStillClosed = async (): Promise<void> => {
  const stored = await storedRun();
  expect(stored?.orchestrationStop?.kind).toBe('closed');
  expect(stored?.orchestrationOutcome).toBe('done');
  expect(runNow()?.orchestrationStop?.kind).toBe('closed');
  expect(runNow()?.orchestrationOutcome).toBe('done');
  expect(orchestrateNextStep).not.toHaveBeenCalled();
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Acme' }) });
  await insertSession(db, SESSION);
  await db.execute(
    'INSERT INTO workflows (id, workspace_id, name, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
    [WORKFLOW_ID, WORKSPACE_ID, 'Retry failed charges'],
  );
  await attachWorkflowToSession({
    db,
    sessionId: SESSION.id,
    workflowRunId: RUN_ID,
    workflowId: WORKFLOW_ID,
    autoRun: true,
    updatedAt: NOW,
    executionMode: 'dynamic',
  });
  await updateWorkflowRunOrchestrationStop(db, RUN_ID, STOP);
  await updateWorkflowRunOrchestrationOutcome(db, RUN_ID, 'blocked');
  const run = aWorkflowRun({
    id: RUN_ID,
    workflowId: WORKFLOW_ID,
    executionMode: 'dynamic',
    orchestrationStop: STOP,
    orchestrationOutcome: 'blocked',
  });
  orchestrateNextStep = vi.fn<StoryState['orchestrateNextStep']>(async () => undefined);
  useAppStore.setState({ sessions: [{ ...SESSION, workflowRuns: [run] }], orchestrateNextStep });
});

describe('a restart racing Close on the same run', () => {
  it('Continue keeps the close when Close lands while the outcome is cleared', async () => {
    const closed = closeWhenTheClearIsWritten();

    await useAppStore.getState().continueWorkflowRun(SESSION.id, RUN_ID);

    expect(closed).toEqual(['closed']);
    await expectStillClosed();
  });

  it('Retry keeps the close when Close lands while the outcome is cleared', async () => {
    const closed = closeWhenTheClearIsWritten();

    await useAppStore.getState().retryWorkflowOrchestration(SESSION.id, RUN_ID);

    expect(closed).toEqual(['closed']);
    await expectStillClosed();
  });

  it('Continue still reopens the run when nothing closes it', async () => {
    await useAppStore.getState().continueWorkflowRun(SESSION.id, RUN_ID);

    const stored = await storedRun();
    expect(stored?.orchestrationStop).toBeUndefined();
    expect(stored?.orchestrationOutcome).toBeUndefined();
    expect(orchestrateNextStep).toHaveBeenCalledWith(SESSION.id, RUN_ID);
  });
});
