// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { standingOf } from '@goodboy/core/context';
import { getDefaultTurnModel } from '@goodboy/core/providers';
import { insertWorkspace, lastContextUpdateAt } from '@goodboy/db';
import { nextWorkspaceId, TEST_NOW } from '@goodboy/types/testing';
import type { AgentId, ProviderRunId, SessionId, TurnEvent } from '@goodboy/types';
import { ContextUpdates } from '../../../../features/session/components/ContextDrawer/ContextUpdates';
import { summarizerQueues } from '../../../../store/slices/turn/turnHelpers';
import {
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../../features/chat/turn', async () =>
  (await import('../../../../store/storyHarness')).turnModuleMock(),
);
vi.mock('../../../../features/permissions/permissions', async () =>
  (await import('../../../../store/storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../../features/providers/providers', async () =>
  (await import('../../../../store/storyHarness')).providersModuleMock(),
);
vi.mock('../../../../features/providers/routing', async () =>
  (await import('../../../../store/storyHarness')).routingModuleMock(),
);
vi.mock('../../../../features/budget/budget', async () =>
  (await import('../../../../store/storyHarness')).budgetModuleMock(),
);
vi.mock('../../../../features/worktree/worktree', async () =>
  (await import('../../../../store/storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../../shared/lib/repo', async () =>
  (await import('../../../../store/storyHarness')).repoModuleMock(),
);
vi.mock('../../../../features/plans/plans', async () =>
  (await import('../../../../store/storyHarness')).plansModuleMock(),
);

const workspace = buildStoryWorkspace({
  id: nextWorkspaceId(),
  name: 'Harborline',
  slug: 'harborline',
});

let useAppStore: StoryStore;
let sessionId: SessionId;
let agentId: AgentId;
let summaries = 0;

const WAIT = { timeout: 8_000 };

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const summarizerRests = () => vi.waitFor(() => expect(summarizerQueues.size).toBe(0), WAIT);

const SUMMARY = JSON.stringify({
  upserts: [{ key: 'last_output_summary', value: 'State: the export is ready.' }],
  decisionOps: [],
});

const answerWith = ({ text }: { readonly text: string }) => ({
  stdout: JSON.stringify({ result: text, subtype: 'success' }),
  stderr: '',
  exitCode: 0,
});

const startAppAgain = async (): Promise<void> => {
  useAppStore.setState({
    contextUpdatedAt: {},
    sessionSlots: {},
    summarizerPending: {},
    summarizerRounds: {},
    summarizerStatus: {},
  });
  await useAppStore.getState().loadSessionSlots(sessionId);
};

const openUpdates = (): void => {
  render(<ContextUpdates sessionId={sessionId} />);
  fireEvent.click(screen.getByRole('button', { name: /^Context updates:/ }));
};

beforeEach(async () => {
  summaries = 0;
  await resetStoryStore();
  await insertWorkspace({ db: await openStorySqlite(), workspace });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    projects: [],
    sessions: [],
    archivedSessions: {},
    settings: {},
    ...connectedAnthropicState(),
  });
  const { resolveProviderForTurn } = await import('../../../../features/providers/routing');
  vi.mocked(resolveProviderForTurn).mockResolvedValue({
    selectedProvider: 'anthropic',
    selectedModel: getDefaultTurnModel({ id: 'anthropic' }),
    reason: 'preferred',
    fallbackUsed: false,
  });
  storySpies.scratchDirPrepare.mockResolvedValue('/tmp/goodboy-root/scratch/harborline');
  storySpies.runTurn.mockImplementation(({ runId }: { readonly runId: ProviderRunId }) =>
    (async function* stream(): AsyncIterable<TurnEvent> {
      yield { kind: 'assistant_text', runId, delta: 'The export is ready.', at: TEST_NOW };
    })(),
  );
  stubStoryInvoke({
    workspaces_with_unread: [],
    summarize_session: async () => {
      summaries += 1;
      return answerWith({ text: SUMMARY });
    },
  });
  const { session } = await useAppStore.getState().createSession({
    workspaceId: workspace.id,
    goal: 'Export the ledger as CSV',
    firstAgentKind: 'generic',
  });
  sessionId = session.id;
  const [agent] = useAppStore.getState().sessionPhaseRuns[sessionId] ?? [];
  if (agent === undefined) {
    throw new Error('createSession left no agent');
  }
  agentId = agent.id;
});

afterEach(async () => {
  cleanup();
  await summarizerRests();
  vi.restoreAllMocks();
});

describe('the last context update after a restart', () => {
  it('is read from the database, and Update now runs', async () => {
    await useAppStore.getState().sendTurn({ sessionId, agentId, content: 'Go ahead' });
    await summarizerRests();
    const before = summaries;
    expect(before).toBeGreaterThan(0);

    await startAppAgain();
    openUpdates();

    screen.getByRole('button', { name: /^Context updates: Updated / });
    expect(screen.getByRole('definition', { name: 'Last update' }).textContent).not.toBe('Not yet');
    fireEvent.click(screen.getByRole('button', { name: 'Update now' }));
    await vi.waitFor(() => expect(summaries).toBeGreaterThan(before));
    await summarizerRests();
    expect(useAppStore.getState().summarizerStatus[sessionId]?.error).toBeNull();
  });

  it('brings back the sentence for the person, and no agent reads it', async () => {
    const text = 'The export is ready. Nobody has opened it yet.';
    stubStoryInvoke({
      workspaces_with_unread: [],
      summarize_session: () =>
        answerWith({ text: JSON.stringify({ upserts: [], standing: text }) }),
    });
    await useAppStore.getState().sendTurn({ sessionId, agentId, content: 'Go ahead' });
    await summarizerRests();
    await startAppAgain();

    const slots = useAppStore.getState().sessionSlots[sessionId] ?? [];
    expect(standingOf({ slots })?.text).toBe(text);
    storySpies.runTurn.mockClear();
    await useAppStore.getState().sendTurn({ sessionId, agentId, content: 'And now?' });
    await summarizerRests();
    expect(storySpies.runTurn).toHaveBeenCalled();
    expect(JSON.stringify(storySpies.runTurn.mock.calls)).not.toContain('Nobody has opened it');
  });

  it('says not yet for a session no agent answered in', async () => {
    await startAppAgain();
    openUpdates();

    screen.getByRole('button', { name: 'Context updates: Not updated yet' });
    expect(screen.getByRole('button', { name: 'Update now' }).hasAttribute('disabled')).toBe(true);
  });

  it('does not count an edit of yours, nor a failed pass', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await useAppStore.getState().upsertSessionSlot(sessionId, 'goal', 'Export the ledger twice');
    stubStoryInvoke({
      workspaces_with_unread: [],
      summarize_session: () => Promise.reject(new Error('the app is busy')),
    });
    await useAppStore.getState().sendTurn({ sessionId, agentId, content: 'Go ahead' });
    await summarizerRests();

    expect(useAppStore.getState().summarizerStatus[sessionId]).toMatchObject({
      status: 'error',
      lastUpdate: null,
    });
    expect(await lastContextUpdateAt({ db: storySqlite(), sessionId })).toBeNull();
  });
});
