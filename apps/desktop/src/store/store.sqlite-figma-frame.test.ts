import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  insertAgent,
  insertWorkspace,
  listAgentsForSessions,
  recordAgentStatus,
  replaceAgentQueuedMessages,
} from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
  type WorkspaceId,
} from '@goodboy/types';
import type { AgentInsertArgs } from '../features/workflows/workflows';
import { CommandError } from '../shared/lib/invokeCommand';
import { summarizerQueues } from './slices/turn/turnHelpers';
import {
  buildStoryWorkspace,
  connectedAnthropicState,
  emptyTurnStream,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from './storyHarness';

vi.mock('@tauri-apps/api/core', async () => (await import('./storyHarness')).tauriCoreModuleMock());
vi.mock('@tauri-apps/api/event', async () =>
  (await import('./storyHarness')).tauriEventModuleMock(),
);
vi.mock('../shared/lib/db', async () => (await import('./storyHarness')).sqliteDbLibModuleMock());
vi.mock('../features/chat/turn', async () => {
  const actual =
    await vi.importActual<typeof import('../features/chat/turn')>('../features/chat/turn');
  return {
    ...(await import('./storyHarness')).turnModuleMock(),
    encodeAuthRequiredMessage: actual.encodeAuthRequiredMessage,
    decodeAuthRequiredMessage: actual.decodeAuthRequiredMessage,
    decodeCliTooOldMessage: actual.decodeCliTooOldMessage,
  };
});
vi.mock('../features/permissions/permissions', async () =>
  (await import('./storyHarness')).permissionsModuleMock(),
);
vi.mock('../features/providers/providers', async () =>
  (await import('./storyHarness')).providersModuleMock(),
);
vi.mock('../features/providers/routing', async () =>
  (await import('./storyHarness')).routingModuleMock(),
);
vi.mock('../features/budget/budget', async () =>
  (await import('./storyHarness')).budgetModuleMock(),
);
vi.mock('../features/workflows/workflows', async () =>
  (await import('./storyHarness')).workflowsModuleMock(),
);
vi.mock('../features/worktree/worktree', async () =>
  (await import('./storyHarness')).worktreeModuleMock(),
);
vi.mock('../shared/lib/repo', async () => (await import('./storyHarness')).repoModuleMock());
vi.mock('../features/plans/plans', async () => (await import('./storyHarness')).plansModuleMock());

const isSessionId = (value: unknown): value is SessionId => typeof value === 'string';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline-figma' });
const AT = brandId<IsoDateTime>({ value: '2026-12-14T09:30:00.000Z' });
const FIGMA_URL = 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=244-2089';
const TEXT = 'e questo il link di figma';

const harborline = buildStoryWorkspace({
  id: WORKSPACE_ID,
  name: 'Harborline',
  slug: 'harborline-figma',
});

let useAppStore: StoryStore;
let sessionId: SessionId;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type RunArgs = { readonly runId: ProviderRunId; readonly prompt: string };

const sentPrompts: string[] = [];

type ReachParams = { readonly isReachable: boolean };

const stubReach = ({ isReachable }: ReachParams) => {
  stubStoryInvoke({
    workspaces_with_unread: [],
    gh_run: { stdout: '', stderr: 'no git remotes found', exitCode: 1 },
    figma_reach: isReachable,
  });
};

beforeEach(async () => {
  sentPrompts.length = 0;
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace: harborline });
  useAppStore.setState({
    workspaces: [harborline],
    currentWorkspaceId: WORKSPACE_ID,
    projects: [],
    sessions: [],
    archivedSessions: {},
    ...connectedAnthropicState(),
  });
  const routingMod = await import('../features/providers/routing');
  vi.mocked(routingMod.resolveProviderForTurn).mockResolvedValue({
    selectedProvider: 'anthropic',
    selectedModel: 'claude-sonnet-4-5',
    reason: 'preferred',
    fallbackUsed: false,
  });
  storySpies.scratchDirPrepare.mockResolvedValue('/tmp/goodboy-root/scratch/harborline');
  stubReach({ isReachable: true });
  storySpies.invokeAgentInsert.mockImplementation((run: AgentInsertArgs) =>
    insertAgent(storySqlite(), run),
  );
  storySpies.invokeAgentList.mockImplementation(async (id: unknown) => {
    if (!isSessionId(id)) {
      return [];
    }
    return [...((await listAgentsForSessions(storySqlite(), [id])).get(id) ?? [])];
  });
  storySpies.invokeAgentUpdateStatus.mockImplementation((id: AgentId, fields) =>
    recordAgentStatus(storySqlite(), id, fields),
  );
  const { session } = await useAppStore.getState().createSession({
    workspaceId: WORKSPACE_ID,
    goal: 'Compare the checkout with the design',
  });
  sessionId = session.id;
  useAppStore.setState((state) => ({
    sessionSlots: {
      ...state.sessionSlots,
      [sessionId]: [{ key: 'figma_frame', value: FIGMA_URL, enabled: true }],
    },
  }));
  storySpies.runTurn.mockImplementation(({ runId, prompt }: RunArgs) => {
    sentPrompts.push(prompt);
    return (async function* stream(): AsyncIterable<TurnEvent> {
      yield { kind: 'assistant_text', runId, delta: 'Read it.', at: AT };
    })();
  });
});

afterEach(async () => {
  await vi.waitFor(() => expect(summarizerQueues.size).toBe(0));
});

type SendParams = { readonly kind: 'implementer' | 'auto' };

const sendFrom = async ({ kind }: SendParams): Promise<string> => {
  const agentId = await useAppStore.getState().spawnAgent(sessionId, {
    name: 'Reader',
    kindOverride: kind,
  });
  await useAppStore.getState().sendTurn({
    sessionId,
    agentId,
    content: TEXT,
    origin: 'workflow',
    ...(kind === 'auto' && { confinedRole: 'auto' }),
  });
  await vi.waitFor(() => expect(sentPrompts.length).toBeGreaterThan(0));
  return sentPrompts[sentPrompts.length - 1] ?? '';
};

describe('A linked Figma frame reaches the agent that reads the message', () => {
  for (const kind of ['implementer', 'auto'] as const) {
    it(`gives a ${kind} turn the url, the node id and the read tools when Figma is connected`, async () => {
      const prompt = await sendFrom({ kind });

      expect(prompt).toContain(FIGMA_URL);
      expect(prompt).toContain('node 244-2089');
      expect(prompt).toContain('get_design_context');
      expect(prompt).not.toContain('Connections page');
    });

    it(`still gives a ${kind} turn the url and node id when Figma is not connected, and says so once`, async () => {
      stubReach({ isReachable: false });

      const prompt = await sendFrom({ kind });

      expect(prompt).toContain(FIGMA_URL);
      expect(prompt).toContain('node 244-2089');
      expect(prompt).toContain('Connections page');
      expect(prompt).not.toContain('get_design_context');
    });
  }

  it('tells a Lead to copy the link into the task of the agent it delegates to', async () => {
    const prompt = await sendFrom({ kind: 'auto' });

    expect(prompt).toContain('Copy this link and node id into the task');
  });
});
