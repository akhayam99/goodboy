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
const PICTURE = `iVBORw0KGgo${'A'.repeat(8_000)}`;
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

type FigmaPage = {
  readonly title: string;
  readonly url: string;
  readonly text: string;
  readonly isCut: boolean;
};

type ReachParams = { readonly isReachable: boolean; readonly page?: FigmaPage };

const LOGIN_PAGE: FigmaPage = {
  title: 'Log in to Figma',
  url: 'https://www.figma.com/login',
  text: 'Log in',
  isCut: false,
};
const FRAME_PAGE: FigmaPage = {
  title: 'Harborline - Figma',
  url: FIGMA_URL,
  text: 'Checkout\nPay now',
  isCut: false,
};

const browserCalls: string[] = [];

const browserHandlersOf = ({ page }: { readonly page: FigmaPage }) => {
  const record = (name: string, result: unknown) => () => {
    browserCalls.push(name);
    return result;
  };
  return {
    browser_tab_open: record('browser_tab_open', { id: 'tab-figma-read' }),
    browser_page_text: record('browser_page_text', page),
    browser_pick: record('browser_pick', { doc: 'doc-1', picks: [] }),
    browser_element_snapshot: record('browser_element_snapshot', PICTURE),
    browser_tab_close: record('browser_tab_close', null),
  };
};

const stubReach = ({ isReachable, page = LOGIN_PAGE }: ReachParams) => {
  stubStoryInvoke({
    workspaces_with_unread: [],
    gh_run: { stdout: '', stderr: 'no git remotes found', exitCode: 1 },
    figma_reach: isReachable,
    ...browserHandlersOf({ page }),
  });
};

beforeEach(async () => {
  sentPrompts.length = 0;
  browserCalls.length = 0;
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
  await useAppStore.getState().setSessionFigmaFrame({ sessionId, url: FIGMA_URL });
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
  await vi.waitFor(() => expect(summarizerQueues.size).toBe(0));
  sentPrompts.length = 0;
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

const sendRead = async ({ kind }: SendParams): Promise<string> => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const sending = sendFrom({ kind });
  await vi.advanceTimersByTimeAsync(20_000);
  const prompt = await sending;
  vi.useRealTimers();
  return prompt;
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

    it(`still gives a ${kind} turn the url and node id when Figma is not connected, and says why Goodboy could not read it`, async () => {
      stubReach({ isReachable: false, page: LOGIN_PAGE });

      const prompt = await sendFrom({ kind });

      expect(prompt).toContain(FIGMA_URL);
      expect(prompt).toContain('node 244-2089');
      expect(prompt).toContain("you're not signed in to Figma");
      expect(prompt).not.toContain('Connections');
      expect(prompt).not.toContain('get_design_context');
    });
  }

  it('tells a Lead to copy the link into the task of the agent it delegates to', async () => {
    const prompt = await sendFrom({ kind: 'auto' });

    expect(prompt).toContain('Copy this link and node id into the task');
  });
});

describe('Goodboy reads the frame itself only when the provider cannot', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens no browser tab when the run has the Figma tools', async () => {
    const prompt = await sendFrom({ kind: 'implementer' });

    expect(prompt).toContain('get_design_context');
    expect(browserCalls).toEqual([]);
  });

  it('reads the frame in the browser when the run has none, and hands the files to the turn', async () => {
    stubReach({ isReachable: false, page: FRAME_PAGE });

    const prompt = await sendRead({ kind: 'auto' });

    expect(prompt).toContain("read in the app's own browser");
    expect(prompt).toContain('its picture is at');
    expect(prompt).toContain('its text is at');
    expect(prompt).not.toContain('get_design_context');
    expect(prompt).not.toContain('Connections');
    expect(browserCalls.filter((name) => name === 'browser_tab_open')).toHaveLength(1);
    const rows = await rowsOf({
      sql: 'SELECT file_name FROM goal_attachments WHERE session_id = ? ORDER BY file_name',
      params: [sessionId],
    });
    expect(rows.map((row) => row['file_name'])).toEqual([
      'figma-frame-AcmeFileKey123-244-2089.md',
      'figma-frame-AcmeFileKey123-244-2089.png',
    ]);
  });

  it('reads once for the Lead and the agent that gets the next turn', async () => {
    stubReach({ isReachable: false, page: FRAME_PAGE });
    await sendRead({ kind: 'auto' });

    const prompt = await sendFrom({ kind: 'implementer' });

    expect(prompt).toContain('its text is at');
    expect(browserCalls.filter((name) => name === 'browser_tab_open')).toHaveLength(1);
  });

  it('asks the user once when signed out, and lets the next turn go on without a second read', async () => {
    stubReach({ isReachable: false, page: LOGIN_PAGE });
    await sendFrom({ kind: 'auto' });

    const prompt = await sendFrom({ kind: 'implementer' });

    expect(prompt).toContain("you're not signed in to Figma");
    expect(browserCalls.filter((name) => name === 'browser_tab_open')).toHaveLength(1);
    expect(useAppStore.getState().figmaReads[sessionId]).toEqual({
      phase: 'blocked',
      url: FIGMA_URL,
      reason: 'not_signed_in',
    });
  });
});
