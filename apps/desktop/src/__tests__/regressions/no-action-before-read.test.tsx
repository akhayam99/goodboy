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
import { cleanup, render, waitFor } from '@testing-library/react';
import {
  insertOpenQuestion,
  insertProject,
  insertSession,
  insertSessionEvent,
  insertNudgeEvent,
  insertWorkspace,
} from '@goodboy/db';
import {
  brandId,
  type IsoDateTime,
  type OpenQuestionId,
  type ProjectId,
  type SessionEvent,
  type SessionEventId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { sessionEntryReadOf } from '../../store/slices/session-view/entry/sessionEntryReadOf';
import { ToastProvider } from '../../shared/components/Toast';
import { installFakeResizeObserver } from '../../test/fakeResizeObserver';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryProject,
  buildStoryWorkspace,
  delayReads,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';

const NOW = brandId<IsoDateTime>({ value: '2026-10-06T09:00:00.000Z' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const PROJECT_ID = brandId<ProjectId>({ value: 'project-ledger-core' });
const SESSION_ID = brandId<SessionId>({ value: 'session-ledger-split' });

const READ_MS = 500;

let useAppStore: StoryStore;
let OverviewEntryGate: typeof import('../../features/session/components/SessionWorkspace/parts/OverviewEntryGate').OverviewEntryGate;
let ObjectMenuProvider: typeof import('../../features/actions/components/ObjectMenuProvider').ObjectMenuProvider;

beforeAll(async () => {
  installFakeResizeObserver();
  useAppStore = await importStore();
  ({ OverviewEntryGate } =
    await import('../../features/session/components/SessionWorkspace/parts/OverviewEntryGate'));
  ({ ObjectMenuProvider } = await import('../../features/actions/components/ObjectMenuProvider'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  const workspace = buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline' });
  const project = buildStoryProject({
    id: PROJECT_ID,
    workspaceId: WORKSPACE_ID,
    name: 'ledger-core',
    kind: 'repo',
    rootPath: '/repo/ledger-core',
  });
  const session = aSession({ id: SESSION_ID, workspaceId: WORKSPACE_ID });
  await insertWorkspace({ db, workspace });
  await insertProject({ db, project });
  await insertSession(db, session);
  await insertOpenQuestion(db, {
    id: brandId<OpenQuestionId>({ value: 'question-retry-window' }),
    sessionId: SESSION_ID,
    text: 'Which retry window should payments-api use?',
    suggestedAnswers: ['30 seconds', '5 minutes'],
  });
  const proposed: SessionEvent = {
    id: brandId<SessionEventId>({ value: 'event-mount-proposed' }),
    sessionId: SESSION_ID,
    kind: 'project_materialization_proposed',
    payload: { projectId: PROJECT_ID, projectName: 'ledger-core', reason: 'needs write access' },
    createdAt: NOW,
  };
  await insertSessionEvent({ db, event: proposed });
  stubStoryInvoke({ live_work: () => [] });
  useAppStore.setState({
    sessions: [session],
    projects: [project],
    workspaces: [workspace],
    currentSessionId: SESSION_ID,
    sessionPhaseRuns: { [SESSION_ID]: [] },
    sessionPlans: { [SESSION_ID]: [] },
  });
});

afterEach(cleanup);

const column = (): Element | null => document.querySelector('[data-central-column]');

const buttonsOf = (): ReadonlyArray<string> =>
  [...(column()?.querySelectorAll('button') ?? [])]
    .filter((button) => button.closest('[data-overview-recent]') === null)
    .map(
      (button) =>
        `${button.getAttribute('aria-label') ?? button.textContent ?? ''}|${button.className}|${
          button.closest('[data-move-primary]') === null ? 'plain' : 'filled'
        }`,
    );

const dismissMountCard = async (): Promise<void> => {
  const { storySqlite } = await import('../../test/sqliteDb');
  await insertNudgeEvent(storySqlite(), {
    id: 'nudge-mount-dismissed',
    sessionId: SESSION_ID,
    ts: NOW,
    kind: 'next:mount-project',
    contextJson: JSON.stringify({
      fingerprint: `mount-project:${PROJECT_ID}:event-mount-proposed`,
    }),
    outcome: 'dismissed',
    outcomeTs: NOW,
  });
};

describe('a control drawn before a read never changes after it', () => {
  it.each([['open_questions'], ['session_events'], ['nudge_events'], ['live_work']])(
    'keeps every button as it was first drawn when %s answers late',
    async (name) => {
      const isDismissed = name === 'nudge_events';
      if (isDismissed) {
        await dismissMountCard();
      }
      delayReads({ names: [name], ms: READ_MS });
      const startedAt = Date.now();

      render(
        <ToastProvider>
          <ObjectMenuProvider>
            <OverviewEntryGate session={useAppStore.getState().sessions[0]!} />
          </ObjectMenuProvider>
        </ToastProvider>,
      );
      await waitFor(() => expect(column()).not.toBeNull(), { timeout: 4_000 });
      const first = buttonsOf();
      const waited = Date.now() - startedAt;
      await waitFor(
        () =>
          expect(sessionEntryReadOf({ state: useAppStore.getState(), sessionId: SESSION_ID })).toBe(
            'read',
          ),
        { timeout: 4_000 },
      );
      await waitFor(() => expect(document.querySelector('[data-overview-recent]')).not.toBeNull(), {
        timeout: 4_000,
      });

      expect(waited).toBeGreaterThanOrEqual(READ_MS - 50);
      expect(first.some((button) => button.includes('30 seconds'))).toBe(true);
      expect(first.some((button) => button.startsWith('Mount|'))).toBe(!isDismissed);
      expect(buttonsOf()).toEqual(first);
    },
  );
});

describe('a session shown beside the current one', () => {
  it('reads its own agents and plans, and opens without a click', async () => {
    const other = brandId<SessionId>({ value: 'session-notify-relay' });
    useAppStore.setState({
      currentSessionId: other,
      sessionPlans: {},
      lightAgentSessions: { [SESSION_ID]: true },
    });

    render(
      <ToastProvider>
        <ObjectMenuProvider>
          <OverviewEntryGate session={useAppStore.getState().sessions[0]!} />
        </ObjectMenuProvider>
      </ToastProvider>,
    );

    await waitFor(() => expect(column()).not.toBeNull(), { timeout: 4_000 });
    expect(useAppStore.getState().lightAgentSessions[SESSION_ID]).toBeUndefined();
    expect(useAppStore.getState().currentSessionId).toBe(other);
  });
});
