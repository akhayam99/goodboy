import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type AgentId,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type ProviderId,
} from '@goodboy/types';
import { TEST_NOW, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryAgent,
  buildStoryWorkspace,
  emptyTurnStream,
  importStore,
  resetStorySpies,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from './storyHarness';

vi.mock('@tauri-apps/api/core', async () => (await import('./storyHarness')).tauriCoreModuleMock());
vi.mock('@tauri-apps/api/event', async () =>
  (await import('./storyHarness')).tauriEventModuleMock(),
);
vi.mock('../shared/lib/db', async () => (await import('./storyHarness')).dbLibModuleMock());
vi.mock('@goodboy/db', async () => (await import('./storyHarness')).dbModuleMock());
vi.mock('../features/chat/turn', async () => (await import('./storyHarness')).turnModuleMock());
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

const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Edg/143.0';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';
const NO_CALL = "`goodboy query` gets no answer from the sandbox you run in, so don't run it";
const AGENT_ID = brandId<AgentId>({ value: 'agent-builder' });
const session = aSession();

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type TurnParams = {
  readonly provider: ProviderId;
  readonly model: string;
  readonly userAgent: string;
};

const systemPromptOfTurn = async ({ provider, model, userAgent }: TurnParams): Promise<string> => {
  vi.stubGlobal('navigator', { userAgent });
  const routing = await import('../features/providers/routing');
  vi.mocked(routing.resolveProviderForTurn).mockResolvedValue({
    selectedProvider: provider,
    selectedModel: model,
    reason: 'preferred',
    fallbackUsed: false,
  });
  useAppStore.setState({
    providers: [
      {
        id: provider,
        label: provider,
        binary: provider,
        connection: 'connected',
        version: '1.0.0',
        identity: 'dev@northwind.test',
        error: null,
        docsUrl: '',
        capabilities: { models: [] },
      },
    ],
  });
  stubStoryInvoke({ query_bridge_serving: true });
  await useAppStore
    .getState()
    .sendTurn({ sessionId: session.id, agentId: AGENT_ID, content: 'fix the ledger' });
  const systemPrompt: unknown = storySpies.runTurn.mock.calls[0]?.[0]?.systemPrompt;
  return typeof systemPrompt === 'string' ? systemPrompt : '';
};

describe('the call to Goodboy in the prompt of a turn', () => {
  beforeEach(() => {
    resetStorySpies();
    storySpies.runTurn.mockImplementation(() => emptyTurnStream());
    useAppStore.setState({
      sessions: [session],
      projects: [],
      sessionPhaseRuns: {
        [session.id]: [buildStoryAgent({ id: AGENT_ID, sessionId: session.id, name: 'Builder' })],
      },
      selectedAgentId: { [session.id]: AGENT_ID },
      transcripts: {},
      workspaces: [buildStoryWorkspace({ id: session.workspaceId, name: 'northwind', slug: 'nw' })],
      workspaceIntegrations: {
        [session.workspaceId]: [
          {
            id: brandId<IntegrationBindingId>({ value: 'binding-linear' }),
            workspaceId: session.workspaceId,
            projectId: null,
            provider: 'linear',
            credentialId: brandId<IntegrationCredentialId>({ value: 'credential-linear' }),
            config: {
              workspaceUrlKey: 'harborline',
              viewerUserId: 'u-1',
              viewerName: 'Mara Quint',
            },
            createdAt: TEST_NOW,
            updatedAt: TEST_NOW,
          },
        ],
      },
      unavailableModels: [],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('is taken from Codex on Windows, where its sandbox keeps the answer out', async () => {
    const prompt = await systemPromptOfTurn({
      provider: 'codex',
      model: 'gpt-6.1-sol',
      userAgent: WINDOWS,
    });

    expect(prompt).toContain(NO_CALL);
    expect(prompt).not.toContain('[integrations]');
    expect(prompt).not.toContain('goodboy query linear');
  });

  it.each([
    ['Claude on Windows', 'anthropic', 'claude-sonnet-5-5', WINDOWS, '`goodboy query linear issue'],
    ['Codex on a Mac', 'codex', 'gpt-6.1-sol', MAC, '`"$GOODBOY_BIN" query linear issue'],
  ] as const)('stays for %s', async (_name, provider, model, userAgent, call) => {
    const prompt = await systemPromptOfTurn({ provider, model, userAgent });

    expect(prompt).toContain('[integrations]');
    expect(prompt).toContain(call);
    expect(prompt).not.toContain(NO_CALL);
  });
});
