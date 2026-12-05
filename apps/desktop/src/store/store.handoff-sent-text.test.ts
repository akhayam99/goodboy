import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryProject,
  buildStoryWorkspace,
  importStore,
  resetStorySpies,
  storySpies,
  type StoryStore,
} from './storyHarness';
import type {
  Agent,
  AgentId,
  SessionId,
  StepId,
  TurnEvent,
  ProjectId,
  WorkspaceId,
} from '@goodboy/types';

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
vi.mock('../features/plans/plans', async () => (await import('./storyHarness')).plansModuleMock());

const runTurnSpy = storySpies.runTurn;
const phaseRunInsertSpy = storySpies.invokeAgentInsert;
const phaseRunListSpy = storySpies.invokeAgentList;
const phaseRunUpdateStatusSpy = storySpies.invokeAgentUpdateStatus;

async function* emptyStream(): AsyncIterable<TurnEvent> {}

const wireStoryDefaults = () => {
  storySpies.getWorkspaceById.mockImplementation(async ({ id }) =>
    buildStoryWorkspace({ id, name: 'Harborline', slug: 'harborline' }),
  );
  storySpies.listProjectsForWorkspace.mockImplementation(async ({ workspaceId }) => [
    buildStoryProject({
      id: 'project-1' as ProjectId,
      workspaceId,
      name: 'ledger-core',
      rootPath: '/tmp',
    }),
  ]);
  storySpies.listWorkspaces.mockImplementation(async () => [
    buildStoryWorkspace({ id: 'ws-1' as WorkspaceId, name: 'Harborline' }),
  ]);
  storySpies.createWorktree.mockImplementation(async () => ({
    worktreePath: '/tmp/wt',
    branchName: 'nw/settle',
    slug: 'settle',
  }));
  storySpies.scratchDirPrepare.mockImplementation(
    async () => '/tmp/goodboy-root/scratch/mountless',
  );
};

const WS_ID = 'ws-1' as WorkspaceId;
let inserted: Agent[] = [];

const wirePhaseSpies = () => {
  inserted = [];
  phaseRunInsertSpy.mockImplementation(async (args: Record<string, unknown>) => {
    const row: Agent = {
      id: `agent-${inserted.length + 1}` as AgentId,
      sessionId: args['sessionId'] as SessionId,
      ordinal: args['ordinal'] as number,
      name: args['name'] as string,
      status: (args['status'] as Agent['status']) ?? 'pending',
      ...((args['stepId'] as StepId | undefined) !== undefined && {
        stepId: args['stepId'] as StepId,
      }),
      ...((args['workflowRunId'] as string | undefined) !== undefined && {
        workflowRunId: args['workflowRunId'] as Agent['workflowRunId'],
      }),
    };
    inserted.push(row);
    return row;
  });
  phaseRunListSpy.mockImplementation(async () => inserted);
  phaseRunUpdateStatusSpy.mockImplementation(
    async (id: AgentId, fields: Record<string, unknown>) => {
      const existing = inserted.find((row) => row.id === id);
      const updated: Agent = {
        ...(existing ?? { id, sessionId: 'unknown' as SessionId, ordinal: 0, name: '' }),
        status: (fields['status'] as Agent['status']) ?? 'running',
      };
      inserted = inserted.map((row) => (row.id === id ? updated : row));
      return updated;
    },
  );
};

type SentText = {
  readonly prompt: string;
  readonly systemPrompt: string;
};

const lastSent = (): SentText => {
  const args = runTurnSpy.mock.calls.at(-1)?.[0] as Record<string, unknown>;
  return { prompt: String(args['prompt']), systemPrompt: String(args['systemPrompt']) };
};

type RouteParams = {
  readonly provider: string;
  readonly model: string;
};

const routeTo = async ({ provider, model }: RouteParams) => {
  const routingMod = await import('../features/providers/routing');
  (routingMod.resolveProviderForTurn as ReturnType<typeof vi.fn>).mockResolvedValue({
    selectedProvider: provider,
    selectedModel: model,
    reason: 'preference',
  });
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 50));

describe('text sent to the CLI at spawn', () => {
  beforeEach(() => {
    resetStorySpies();
    wireStoryDefaults();
    wirePhaseSpies();
    useAppStore.setState({ agentRunHistory: {}, transcripts: {}, agentHandoffs: {} });
    runTurnSpy.mockImplementation(() => emptyStream());
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('keeps a message you write to a new agent byte for byte', async () => {
    await routeTo({ provider: 'codex', model: 'gpt-5.6-terra' });
    useAppStore.setState({ currentWorkspaceId: WS_ID, phaseTemplates: {} });
    const { session } = await useAppStore.getState().createSession({
      workspaceId: WS_ID,
      goal: 'Which services read the per-line totals',
      branchPrefix: 'nw',
    });
    const agentId = await useAppStore
      .getState()
      .spawnAgent(session.id, { name: 'Scout', kindOverride: 'scout' });
    await settle();
    runTurnSpy.mockClear();

    await useAppStore.getState().sendTurn({
      sessionId: session.id,
      agentId,
      content: 'Which services read the per-line totals?',
    });

    expect(runTurnSpy).toHaveBeenCalledTimes(1);
    const sent = lastSent();
    await expect(sent.prompt).toMatchFileSnapshot(
      './__prompts__/handoff-new-agent-message.prompt.txt',
    );
    await expect(sent.systemPrompt).toMatchFileSnapshot(
      './__prompts__/handoff-new-agent-message.system.txt',
    );
  });

  it('marks text Auto delivers as delivered by Auto, and leaves a typed message unmarked', async () => {
    await routeTo({ provider: 'codex', model: 'gpt-5.6-terra' });
    useAppStore.setState({ currentWorkspaceId: WS_ID, phaseTemplates: {} });
    const { session } = await useAppStore.getState().createSession({
      workspaceId: WS_ID,
      goal: 'Which services read the per-line totals',
      branchPrefix: 'nw',
    });
    const agentId = await useAppStore
      .getState()
      .spawnAgent(session.id, { name: 'Scout', kindOverride: 'scout' });
    await settle();

    await useAppStore.getState().sendTurn({
      sessionId: session.id,
      agentId,
      content: 'STATE OF THIS CONVERSATION\nSpent 3.82 USD. Left 1.18 USD.',
      origin: 'delegation',
    });
    await useAppStore.getState().sendTurn({
      sessionId: session.id,
      agentId,
      content: 'Which two?',
      origin: 'operator',
    });

    const userTexts = (useAppStore.getState().transcripts[agentId] ?? []).flatMap((event) =>
      event.kind === 'user_text' ? [event] : [],
    );
    expect(userTexts.map((event) => event.deliveredBy)).toEqual(['auto', undefined]);
    expect(userTexts[0]?.text).toContain('STATE OF THIS CONVERSATION');
  });
});
