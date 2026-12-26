import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type MountId,
  type ProjectId,
  type ProviderId,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
  type WorkspaceId,
} from '@goodboy/types';
import {
  buildStoryAgent,
  buildStorySession,
  buildStoryWorkspace,
  connectedAnthropicState,
  emptyTurnStream,
  importStore,
  resetStorySpies,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from './storyHarness';
import type { SendTurnInput } from './slices/turn/types';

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

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline-move' });
const AGENT_ID = brandId<AgentId>({ value: 'agent-harborline-move' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const NOW = brandId<IsoDateTime>({ value: '2026-07-30T00:00:00.000Z' });
const PRIOR_TURNS = '## prior turns';
const USAGE_LIMIT = "You've hit your usage limit. Try again at 3:10 PM.";
const PLAN_REQUEST = 'Plan the retry change in payments-api';
const PLAN_REPLY = 'Plan: cap the retries at five, then add jitter.';
const GO_AHEAD = 'ok, do as you said';

const MODELS = {
  anthropic: 'claude-sonnet-5',
  codex: 'gpt-5.6-terra',
  copilot: 'gpt-5.6-terra',
  opencode: 'opencode/big-pickle',
} satisfies Partial<Record<ProviderId, string>>;

type MovedProvider = keyof typeof MODELS;

type Spawned = Readonly<{ runId: ProviderRunId }>;

type ReplyParams = Readonly<{ sessionId: string; text: string }>;

let useAppStore: StoryStore;

const replyOf = ({ runId, sessionId, text }: Spawned & ReplyParams): ReadonlyArray<TurnEvent> => [
  { kind: 'provider_session_init', runId, providerSessionId: sessionId, at: NOW },
  { kind: 'assistant_text', runId, delta: text, at: NOW },
];

const answerOnce = ({ sessionId, text }: ReplyParams) => {
  storySpies.runTurn.mockImplementationOnce(async function* ({ runId }: Spawned) {
    yield* replyOf({ runId, sessionId, text });
  });
};

const failOnce = ({ message, reply }: Readonly<{ message: string; reply?: ReplyParams }>) => {
  storySpies.runTurn.mockImplementationOnce(async function* ({ runId }: Spawned) {
    if (reply !== undefined) {
      yield* replyOf({ runId, ...reply });
    }
    throw new Error(message);
  });
};

const providerRow = ({ id, label }: Readonly<{ id: ProviderId; label: string }>) => ({
  id,
  binary: id,
  capabilities: { models: [] },
  connection: 'connected' as const,
  version: '1.0.0',
  identity: 'test',
  label,
  error: null,
  docsUrl: '',
});

const routeTo = async ({ provider }: Readonly<{ provider: MovedProvider }>) => {
  const routingMod = await import('../features/providers/routing');
  vi.mocked(routingMod.resolveProviderForTurn).mockImplementation(async ({ turnOverride }) => ({
    selectedProvider: turnOverride?.providerId ?? provider,
    selectedModel: turnOverride?.model ?? MODELS[provider],
    reason: 'preferred',
    fallbackUsed: false,
  }));
};

const setup = () => {
  useAppStore.setState({
    sessions: [
      buildStorySession({
        id: SESSION_ID,
        workspaceId: WORKSPACE_ID,
        goal: 'steady retries',
        state: { kind: 'idle', lastActivityAt: NOW },
      }),
    ],
    projects: [],
    sessionWorktrees: { [SESSION_ID]: ['/tmp/wt'] },
    sessionProjectMounts: {
      [SESSION_ID]: [
        {
          projectId: brandId<ProjectId>({ value: 'project-payments' }),
          mountName: 'payments-api',
          worktreePath: '/tmp/wt',
          repoRoot: '/tmp/repo',
          branch: 'hl/retry',
          mountId: brandId<MountId>({ value: 'mount-payments' }),
          sessionId: SESSION_ID,
          lastWorktreePath: null,
          baseBranch: null,
          parallelIndex: 0,
          isAttached: true,
          diskState: 'present',
          revision: 0,
        },
      ],
    },
    sessionPhaseRuns: {
      [SESSION_ID]: [buildStoryAgent({ id: AGENT_ID, sessionId: SESSION_ID, name: 'agent 0' })],
    },
    selectedAgentId: { [SESSION_ID]: AGENT_ID },
    transcripts: { [AGENT_ID]: [] },
    agentRunHistory: {},
    runRouting: {},
    agentEffortOverride: {},
    agentProviderOverride: {},
    agentModelOverride: {},
    providerCooldowns: {},
    providerStrikes: {},
    limitStops: {},
    workspaces: [buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'hl' })],
    ...connectedAnthropicState(),
    authResults: {
      anthropic: { state: 'connected', identity: 'test' },
      codex: { state: 'connected', identity: 'test' },
    },
    providers: [
      ...connectedAnthropicState().providers,
      providerRow({ id: 'codex', label: 'Codex' }),
    ],
  });
};

type SendParams = Readonly<{ content: string; origin?: SendTurnInput['origin'] }>;

const send = ({ content, origin }: SendParams) =>
  useAppStore.getState().sendTurn({
    sessionId: SESSION_ID,
    agentId: AGENT_ID,
    content,
    ...(origin !== undefined && { origin }),
  });

const sendOn = async ({ provider, content, origin }: SendParams & { provider: MovedProvider }) => {
  await routeTo({ provider });
  await send({ content, ...(origin !== undefined && { origin }) });
};

const planOn = async ({ provider, sessionId }: { provider: MovedProvider; sessionId: string }) => {
  answerOnce({ sessionId, text: PLAN_REPLY });
  await sendOn({ provider, content: PLAN_REQUEST });
};

const spawns = () => storySpies.runTurn.mock.calls.map((call) => call[0]);

const lastSpawn = () => spawns().at(-1);

const lastPrompt = (): string => String(lastSpawn()?.prompt ?? '');

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

describe('sendTurn, a conversation that moves to a provider with a session of its own', () => {
  beforeEach(async () => {
    resetStorySpies();
    storySpies.runTurn.mockImplementation(() => emptyTurnStream());
    storySpies.invokeAgentList.mockImplementation(
      async () => useAppStore.getState().sessionPhaseRuns[SESSION_ID] ?? [],
    );
    setup();
  });

  it.each(['anthropic', 'copilot', 'opencode'] as const)(
    'carries the earlier turns when the person moves it from Codex to %s',
    async (provider) => {
      await planOn({ provider: 'codex', sessionId: 'codex-thread' });

      await sendOn({ provider, content: GO_AHEAD });

      expect(lastSpawn()).toMatchObject({ provider });
      expect(lastSpawn()?.resumeSessionId).toBeUndefined();
      expect(lastPrompt()).toContain(PRIOR_TURNS);
      expect(lastPrompt()).toContain(`user: ${PLAN_REQUEST}`);
      expect(lastPrompt()).toContain(`assistant: ${PLAN_REPLY}`);
      expect(lastPrompt()).not.toContain(`user: ${GO_AHEAD}`);
    },
  );

  it('carries them when a usage limit moves the turn by itself', async () => {
    await planOn({ provider: 'codex', sessionId: 'codex-thread' });
    failOnce({ message: USAGE_LIMIT });

    await sendOn({ provider: 'codex', content: GO_AHEAD });

    expect(spawns().map((spawn) => spawn?.provider)).toEqual(['codex', 'codex', 'anthropic']);
    expect(lastPrompt()).toContain(`assistant: ${PLAN_REPLY}`);
    expect(lastPrompt()).toContain(GO_AHEAD);
  });

  it('tells the earlier turns and the work of the stopped attempt once each', async () => {
    await planOn({ provider: 'codex', sessionId: 'codex-thread' });
    failOnce({
      message: USAGE_LIMIT,
      reply: { sessionId: 'codex-thread', text: 'The cap is in, now the jitter.' },
    });

    await sendOn({ provider: 'codex', content: GO_AHEAD });

    expect(lastSpawn()).toMatchObject({ provider: 'anthropic' });
    expect(lastPrompt().split(PLAN_REPLY)).toHaveLength(2);
    expect(lastPrompt().split('The cap is in, now the jitter.')).toHaveLength(2);
    expect(lastPrompt()).toContain('## this request was already started');
  });

  it('carries the turns another provider ran before it comes back to the first one', async () => {
    await planOn({ provider: 'anthropic', sessionId: 'claude-old' });
    answerOnce({ sessionId: 'codex-thread', text: 'The cap is in place.' });
    await sendOn({ provider: 'codex', content: GO_AHEAD });

    await sendOn({ provider: 'anthropic', content: 'now add the jitter' });

    expect(lastSpawn()).toMatchObject({ provider: 'anthropic' });
    expect(lastSpawn()?.resumeSessionId).toBeUndefined();
    expect(lastPrompt()).toContain(`assistant: ${PLAN_REPLY}`);
    expect(lastPrompt()).toContain('assistant: The cap is in place.');
  });

  it('sends no text history to a provider that resumes its own session', async () => {
    await planOn({ provider: 'anthropic', sessionId: 'claude-session' });

    await sendOn({ provider: 'anthropic', content: GO_AHEAD });

    expect(lastSpawn()).toMatchObject({ resumeSessionId: 'claude-session' });
    expect(lastPrompt()).not.toContain(PRIOR_TURNS);
    expect(lastPrompt()).not.toContain(PLAN_REPLY);
  });

  it('resumes after the move instead of sending the history again', async () => {
    await planOn({ provider: 'codex', sessionId: 'codex-thread' });
    answerOnce({ sessionId: 'claude-session', text: 'Done.' });
    await sendOn({ provider: 'anthropic', content: GO_AHEAD });

    await sendOn({ provider: 'anthropic', content: 'now add the jitter' });

    expect(lastSpawn()).toMatchObject({ resumeSessionId: 'claude-session' });
    expect(lastPrompt()).not.toContain(PRIOR_TURNS);
  });

  it('adds nothing to the first message of an agent, on a fallback either', async () => {
    failOnce({ message: 'rate limit exceeded for this account' });

    await sendOn({ provider: 'anthropic', content: PLAN_REQUEST });

    expect(spawns().map((spawn) => spawn?.provider)).toEqual(['anthropic', 'anthropic']);
    for (const spawn of spawns()) {
      expect(spawn?.prompt).not.toContain(PRIOR_TURNS);
    }
  });

  it('keeps the session on a retry with another model of the same provider', async () => {
    await planOn({ provider: 'anthropic', sessionId: 'claude-session' });
    failOnce({ message: 'rate limit exceeded for this account' });

    await sendOn({ provider: 'anthropic', content: GO_AHEAD });

    expect(spawns()).toHaveLength(3);
    expect(lastSpawn()).toMatchObject({
      provider: 'anthropic',
      model: 'claude-haiku-5-5',
      resumeSessionId: 'claude-session',
    });
    expect(lastPrompt()).not.toContain(PRIOR_TURNS);
  });

  it('carries the turns into a mount continuation, which runs without the old session', async () => {
    await planOn({ provider: 'anthropic', sessionId: 'claude-session' });

    await sendOn({
      provider: 'anthropic',
      content: 'This turn starts in the mount you forked.',
      origin: 'mount-continuation',
    });

    expect(lastSpawn()?.resumeSessionId).toBeUndefined();
    expect(lastPrompt()).toContain(`assistant: ${PLAN_REPLY}`);
  });

  it('moves a resumed turn that fails to a provider with no session, history included', async () => {
    useAppStore.setState({
      providers: [
        ...connectedAnthropicState().providers,
        providerRow({ id: 'copilot', label: 'Copilot' }),
      ],
      authResults: {
        anthropic: { state: 'connected', identity: 'test' },
        copilot: { state: 'connected', identity: 'test' },
      },
    });
    await planOn({ provider: 'anthropic', sessionId: 'claude-session' });
    failOnce({ message: USAGE_LIMIT });

    await sendOn({ provider: 'anthropic', content: GO_AHEAD });

    expect(spawns().map((spawn) => [spawn?.provider, spawn?.resumeSessionId])).toEqual([
      ['anthropic', undefined],
      ['anthropic', 'claude-session'],
      ['copilot', undefined],
    ]);
    expect(spawns()[1]?.prompt).not.toContain(PRIOR_TURNS);
    expect(lastPrompt()).toContain(`assistant: ${PLAN_REPLY}`);
  });

  it('leaves the Lead and its helpers to the text Auto writes for them', async () => {
    await planOn({ provider: 'codex', sessionId: 'codex-thread' });

    await sendOn({
      provider: 'anthropic',
      content: 'The provider you ran on stopped. Here is what you were given.',
      origin: 'delegation',
    });

    expect(lastSpawn()).toMatchObject({ provider: 'anthropic' });
    expect(lastPrompt()).not.toContain(PRIOR_TURNS);
  });

  it('says what the move left out', async () => {
    answerOnce({ sessionId: 'codex-thread', text: `${'long plan '.repeat(5_000)}` });
    await sendOn({ provider: 'codex', content: PLAN_REQUEST });

    await sendOn({ provider: 'anthropic', content: GO_AHEAD });

    const notes = (useAppStore.getState().transcripts[AGENT_ID] ?? []).flatMap((event) =>
      event.kind === 'decision_note' ? [event.message] : [],
    );
    expect(notes).toContain('Carried over: 2 turns; left out: part of the longest message.');
    expect(lastPrompt().length).toBeLessThan(50_000);
  });
});
