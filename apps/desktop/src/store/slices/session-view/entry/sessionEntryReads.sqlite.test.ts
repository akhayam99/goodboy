// @vitest-environment node

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertNudgeEvent, insertProject, insertSession, insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type IsoDateTime,
  type ProjectId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryProject,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../storyHarness';
import { sessionEntryReadOf } from './sessionEntryReadOf';

const NOW = brandId<IsoDateTime>({ value: '2026-10-06T09:00:00.000Z' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-northwind' });
const SESSION_ID = brandId<SessionId>({ value: 'session-notify-relay' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  const workspace = buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Northwind' });
  const project = buildStoryProject({
    id: brandId<ProjectId>({ value: 'project-notify-relay' }),
    workspaceId: WORKSPACE_ID,
    name: 'notify-relay',
  });
  await insertWorkspace({ db, workspace });
  await insertProject({ db, project });
  await insertSession(db, aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID }));
});

const entryRead = () =>
  sessionEntryReadOf({ state: useAppStore.getState(), sessionId: SESSION_ID });

describe('the entry read of a session', () => {
  it('stays reading until every fact of the entry set has landed', () => {
    useAppStore.setState({
      sessionPhaseRuns: { [SESSION_ID]: [] },
      sessionPlans: { [SESSION_ID]: [] },
      sessionEvents: { [SESSION_ID]: [] },
      sessionOpenQuestions: { [SESSION_ID]: [] },
      sessionNextStepOutcomes: { [SESSION_ID]: [] },
    });

    expect(entryRead()).toBe('reading');

    useAppStore.setState({ sessionLiveWork: { [SESSION_ID]: [] } });

    expect(entryRead()).toBe('read');
  });

  it('counts light agent rows as not read', () => {
    useAppStore.setState({
      sessionPhaseRuns: { [SESSION_ID]: [] },
      sessionPlans: { [SESSION_ID]: [] },
      sessionEvents: { [SESSION_ID]: [] },
      sessionOpenQuestions: { [SESSION_ID]: [] },
      sessionNextStepOutcomes: { [SESSION_ID]: [] },
      sessionLiveWork: { [SESSION_ID]: [] },
      lightAgentSessions: { [SESSION_ID]: true },
    });

    expect(entryRead()).toBe('reading');
  });
});

describe('the nudge outcomes of a session', () => {
  it('keep the dismissed fingerprints and the outcomes under the session once read', async () => {
    const db = (await import('../../../../test/sqliteDb')).storySqlite();
    await insertNudgeEvent(db, {
      id: 'nudge-1',
      sessionId: SESSION_ID,
      ts: NOW,
      kind: 'next:push-branch',
      contextJson: JSON.stringify({ fingerprint: 'push-branch:mount-relay:4' }),
      outcome: 'dismissed',
      outcomeTs: NOW,
    });

    await useAppStore.getState().loadSessionNextStepOutcomes({ sessionId: SESSION_ID });

    const state = useAppStore.getState();
    expect(state.sessionNextStepOutcomes[SESSION_ID]).toHaveLength(1);
    expect(state.sessionDismissedNextSteps[SESSION_ID]?.has('push-branch:mount-relay:4')).toBe(
      true,
    );
  });
});

describe('the live work of a session', () => {
  it('lands under the session it was asked for', async () => {
    stubStoryInvoke({
      live_work: () => [
        {
          runId: 'run-1',
          sessionId: SESSION_ID,
          agentId: 'agent-1',
          startedAt: 1,
          quietMs: 0,
          hasToolCall: false,
          canSeeTools: false,
        },
      ],
    });

    await useAppStore.getState().loadSessionLiveWork({ sessionId: SESSION_ID });

    expect(useAppStore.getState().sessionLiveWork[SESSION_ID]).toHaveLength(1);
  });

  it('drops the answer of an older request when a newer one was made', async () => {
    let answerFirst: (rows: ReadonlyArray<unknown>) => void = () => undefined;
    const first = new Promise<ReadonlyArray<unknown>>((resolve) => {
      answerFirst = resolve;
    });
    stubStoryInvoke({ live_work: () => first });
    const older = useAppStore.getState().loadSessionLiveWork({ sessionId: SESSION_ID });
    stubStoryInvoke({ live_work: () => [] });
    await useAppStore.getState().loadSessionLiveWork({ sessionId: SESSION_ID });

    answerFirst([
      {
        runId: 'run-late',
        sessionId: SESSION_ID,
        startedAt: 1,
        quietMs: 0,
        hasToolCall: false,
        canSeeTools: false,
      },
    ]);
    await older;

    expect(useAppStore.getState().sessionLiveWork[SESSION_ID]).toEqual([]);
  });
});
