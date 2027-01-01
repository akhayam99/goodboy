// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../chat/turn', async () =>
  (await import('../../../store/storyHarness')).turnModuleMock(),
);
vi.mock('../../permissions/permissions', async () =>
  (await import('../../../store/storyHarness')).permissionsModuleMock(),
);
vi.mock('../../providers/providers', async () =>
  (await import('../../../store/storyHarness')).providersModuleMock(),
);
vi.mock('../../providers/routing', async () =>
  (await import('../../../store/storyHarness')).routingModuleMock(),
);
vi.mock('../../budget/budget', async () =>
  (await import('../../../store/storyHarness')).budgetModuleMock(),
);
vi.mock('../../worktree/worktree', async () =>
  (await import('../../../store/storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../../store/storyHarness')).repoModuleMock(),
);
vi.mock('../../plans/plans', async () =>
  (await import('../../../store/storyHarness')).plansModuleMock(),
);

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
  type WorkspaceId,
} from '@goodboy/types';
import {
  bindAgentRowsToSqlite,
  stubProviderRouting,
} from '../../../__tests__/helpers/journeyHarness';
import { ToastProvider } from '../../../shared/components/Toast';
import { summarizerQueues } from '../../../store/slices/turn/turnHelpers';
import {
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { CentralColumn } from '../../session/components/SessionOverviewPane/CentralColumn';
import { WorkTimeProvider } from '../../workTreeModel/WorkTimeProvider';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const GOAL = 'Reconcile the Harborline ledger export';
const AT = brandId<IsoDateTime>({ value: '2026-10-07T08:00:00.000Z' });

const workspace = buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' });

type RunArgs = { readonly runId: ProviderRunId; readonly agentId?: AgentId };

let useAppStore: StoryStore;
let sessionId: SessionId;
let agentId: AgentId;

const failingTurn = async function* stream(): AsyncIterable<TurnEvent> {
  yield* [];
  throw new Error('the provider process ended');
};

const workingTurn = ({ runId }: RunArgs) =>
  (async function* stream(): AsyncIterable<TurnEvent> {
    yield { kind: 'assistant_text', runId, delta: 'Ledger reconciled.', at: AT };
  })();

const agents = () => useAppStore.getState().sessionPhaseRuns[sessionId] ?? [];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await insertWorkspace({ db: await openStorySqlite(), workspace });
  bindAgentRowsToSqlite();
  await stubProviderRouting();
  storySpies.scratchDirPrepare.mockResolvedValue('/tmp/goodboy-root/scratch/harborline');
  stubStoryInvoke({ workspaces_with_unread: [], workflow_list: [] });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: WORKSPACE_ID,
    projects: [],
    sessions: [],
    archivedSessions: {},
    ...connectedAnthropicState(),
  });
  const { session } = await useAppStore.getState().createSession({
    workspaceId: WORKSPACE_ID,
    goal: GOAL,
    firstAgentKind: 'generic',
  });
  sessionId = session.id;
  const [first] = agents();
  if (first === undefined) {
    throw new Error('the session has no agent');
  }
  agentId = first.id;
});

afterEach(async () => {
  cleanup();
  await waitFor(() => expect(summarizerQueues.size).toBe(0));
});

const showNext = () => {
  const session = useAppStore.getState().sessions.find((entry) => entry.id === sessionId);
  if (session === undefined) {
    throw new Error('the session is gone');
  }
  render(
    <ToastProvider>
      <WorkTimeProvider sessionId={session.id} workspaceId={session.workspaceId}>
        <CentralColumn session={session} />
      </WorkTimeProvider>
    </ToastProvider>,
  );
};

describe('Retry on the next step of a failed agent', () => {
  it('puts the same agent back to work on the same task', async () => {
    storySpies.runTurn.mockImplementation(() => failingTurn());
    await expect(
      useAppStore.getState().sendTurn({ sessionId, agentId, content: GOAL }),
    ).rejects.toThrow('the provider process ended');
    expect(agents().map((agent) => agent.status)).toEqual(['failed']);
    storySpies.runTurn.mockReset();
    storySpies.runTurn.mockImplementation((args: RunArgs) => workingTurn(args));
    showNext();

    fireEvent.click(await screen.findByRole('button', { name: /^Retry/ }));

    await waitFor(() => expect(storySpies.runTurn).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(agents().map((agent) => agent.status)).toEqual(['completed']));
    expect(agents().map((agent) => agent.id)).toEqual([agentId]);
    expect(JSON.stringify(storySpies.runTurn.mock.calls[0])).toContain(GOAL);
    await act(async () => undefined);
  });
});
