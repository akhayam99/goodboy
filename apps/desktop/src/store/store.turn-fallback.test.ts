import { parseUsageLimitResetAt } from '@goodboy/core/providers';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type MountId,
  type ProjectId,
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
  resetStorySpies,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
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
vi.mock('../features/plans/plans', async () => (await import('./storyHarness')).plansModuleMock());

const { announceDataChanged } = vi.hoisted(() => ({
  announceDataChanged: vi.fn(async (_params: unknown) => undefined),
}));
vi.mock('../shared/lib/dataChanged', () => ({
  announceDataChanged,
  listenDataChanged: async () => () => undefined,
}));

const SESSION_ID = brandId<SessionId>({ value: 'session-fallback-1' });
const AGENT_A = brandId<AgentId>({ value: 'agent-fallback-a' });
const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-fallback' });
const NOW = brandId<IsoDateTime>({ value: '2026-07-30T00:00:00.000Z' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

describe('sendTurn, provider failure fallback', () => {
  beforeEach(async () => {
    resetStorySpies();
    storySpies.runTurn.mockImplementation(() => emptyTurnStream());
    storySpies.tauriInvoke.mockResolvedValue({
      stdout: JSON.stringify({ result: JSON.stringify({ upserts: [] }) }),
      stderr: '',
      exitCode: 0,
    });
    const routingMod = await import('../features/providers/routing');
    vi.mocked(routingMod.resolveProviderForTurn).mockResolvedValue({
      selectedProvider: 'anthropic',
      selectedModel: 'claude-sonnet-5',
      reason: 'preferred',
      fallbackUsed: false,
    });
  });

  afterEach(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  const USAGE_LIMIT_MESSAGE =
    "You've hit your usage limit. Upgrade to Pro (https://openai.com/chatgpt/pricing) or try again at 3:10 PM.";

  const setup = () => {
    useAppStore.setState({
      sessions: [
        buildStorySession({
          id: SESSION_ID,
          workspaceId: WORKSPACE_ID,
          goal: 'test turn fallback',
          state: { kind: 'idle', lastActivityAt: NOW },
        }),
      ],
      projects: [],
      sessionWorktrees: { [SESSION_ID]: ['/tmp/wt'] },
      sessionProjectMounts: {
        [SESSION_ID]: [
          {
            projectId: brandId<ProjectId>({ value: 'project-turn' }),
            mountName: 'repo',
            worktreePath: '/tmp/wt',
            repoRoot: '/tmp/repo',
            branch: 'goodboy/turn',
            mountId: brandId<MountId>({ value: 'mount-fixture-1' }),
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
        [SESSION_ID]: [buildStoryAgent({ id: AGENT_A, sessionId: SESSION_ID, name: 'agent 0' })],
      },
      selectedAgentId: { [SESSION_ID]: AGENT_A },
      transcripts: { [AGENT_A]: [] },
      agentEffortOverride: {},
      agentProviderOverride: {},
      agentModelOverride: {},
      workspaces: [buildStoryWorkspace({ id: WORKSPACE_ID, name: 'ws', slug: 'ws' })],
      ...connectedAnthropicState(),
    });
  };

  const connectedCodexState = () => ({
    authResults: {
      anthropic: { state: 'connected' as const, identity: 'test' },
      codex: { state: 'connected' as const, identity: 'test' },
    },
    providers: [
      ...connectedAnthropicState().providers,
      {
        id: 'codex' as const,
        binary: 'codex',
        capabilities: { models: [] },
        connection: 'connected' as const,
        version: '1.0.0',
        identity: 'test',
        label: 'Codex',
        error: null,
        docsUrl: '',
      },
    ],
  });

  it('names the failed run when the retry settles, so both can be paid for', async () => {
    setup();
    storySpies.runTurn.mockImplementationOnce(async function* () {
      throw new Error('rate limit exceeded for this account');
    });
    const onSettled = vi.fn();

    await useAppStore
      .getState()
      .sendTurn({ sessionId: SESSION_ID, agentId: AGENT_A, content: 'go', onSettled });

    const [failed, retried] = storySpies.runTurn.mock.calls.map(([input]) => input?.runId);
    expect(failed).not.toBe(retried);
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(onSettled).toHaveBeenCalledWith(
      expect.objectContaining({ runId: retried, earlierRunIds: [failed] }),
    );
  });

  it('retries a usage-limit failure once on a cheaper model of the same provider', async () => {
    setup();
    storySpies.runTurn.mockImplementationOnce(async function* () {
      throw new Error('rate limit exceeded for this account');
    });

    await useAppStore
      .getState()
      .sendTurn({ sessionId: SESSION_ID, agentId: AGENT_A, content: 'go' });

    expect(storySpies.runTurn).toHaveBeenCalledTimes(2);
    expect(storySpies.runTurn.mock.calls[0]?.[0]?.model).toBe('claude-sonnet-5');
    expect(storySpies.runTurn.mock.calls[1]?.[0]).toEqual(
      expect.objectContaining({ provider: 'anthropic', model: 'claude-haiku-5-5' }),
    );
    const transcript = useAppStore.getState().transcripts[AGENT_A] ?? [];
    const notice = transcript.find(
      (event) => event.kind === 'decision_note' && event.message.includes('retrying on'),
    );
    expect(notice).toBeDefined();
    expect(
      transcript.filter((event) => event.kind === 'error' && event.message.includes('rate limit')),
    ).toHaveLength(0);
    expect(transcript.filter((event) => event.kind === 'user_text')).toHaveLength(1);
    expect(useAppStore.getState().agentTurnState[AGENT_A]?.kind).not.toBe('error');
  });

  it('keeps whose words the message holds when the turn runs again', async () => {
    setup();
    storySpies.runTurn.mockImplementationOnce(async function* () {
      throw new Error('rate limit exceeded for this account');
    });

    await useAppStore.getState().sendTurn({
      sessionId: SESSION_ID,
      agentId: AGENT_A,
      content: 'Open a pull request.',
      ownText: '',
    });

    expect(storySpies.runTurn).toHaveBeenCalledTimes(2);
    expect(storySpies.runTurn.mock.calls[0]?.[0]?.canReachPullRequest).toBeUndefined();
    expect(storySpies.runTurn.mock.calls[1]?.[0]?.canReachPullRequest).toBeUndefined();
  });

  it('keeps whose words the message holds on the input a usage limit stop will resend', async () => {
    setup();
    useAppStore.setState({ providerCooldowns: {}, limitStops: {} });
    storySpies.runTurn.mockImplementation(async function* () {
      throw new Error(USAGE_LIMIT_MESSAGE);
    });

    await expect(
      useAppStore.getState().sendTurn({
        sessionId: SESSION_ID,
        agentId: AGENT_A,
        content: 'Open a pull request.',
        ownText: '',
      }),
    ).rejects.toThrow('usage limit');

    const [stop] = Object.values(useAppStore.getState().limitStops);
    expect(stop?.input.ownText).toBe('');
  });

  it('counts a 429 against the provider and still retries the turn', async () => {
    setup();
    useAppStore.setState({ providerStrikes: {}, providerCooldowns: {} });
    const beforeMs = Date.now();
    storySpies.runTurn.mockImplementationOnce(async function* () {
      throw new Error('HTTP 429 Too Many Requests');
    });

    await useAppStore
      .getState()
      .sendTurn({ sessionId: SESSION_ID, agentId: AGENT_A, content: 'go' });

    expect(storySpies.runTurn).toHaveBeenCalledTimes(2);
    expect(useAppStore.getState().providerStrikes.anthropic).toBeGreaterThanOrEqual(beforeMs);
    expect(useAppStore.getState().providerCooldowns.anthropic).toBeUndefined();
  });

  it('tells the other windows when the turn settles, after a fallback too', async () => {
    setup();
    announceDataChanged.mockClear();
    storySpies.runTurn.mockImplementationOnce(async function* () {
      throw new Error('rate limit exceeded for this account');
    });

    await useAppStore
      .getState()
      .sendTurn({ sessionId: SESSION_ID, agentId: AGENT_A, content: 'go' });

    await vi.waitFor(() =>
      expect(announceDataChanged).toHaveBeenCalledExactlyOnceWith({
        change: { kind: 'agent-turn', sessionId: SESSION_ID, agentId: AGENT_A },
      }),
    );
  });

  describe('over a permission ask', () => {
    const ASK_RUN = brandId<ProviderRunId>({ value: 'run-ledger-ask' });
    const asked = ({
      toolUseId,
      toolName,
      input,
    }: {
      readonly toolUseId: string;
      readonly toolName: string;
      readonly input: unknown;
    }): TurnEvent => ({
      kind: 'permission_request',
      runId: ASK_RUN,
      toolUseId,
      toolName,
      input,
      at: NOW,
    });
    const allowedOnce: TurnEvent = {
      kind: 'permission_decision',
      runId: ASK_RUN,
      toolUseId: 'tool-seed',
      decision: 'allow',
      scope: 'once',
      ruleId: null,
      decidedBy: 'user',
      at: NOW,
    };
    const hold = (): void => {
      useAppStore.setState({
        transcripts: {
          [AGENT_A]: [
            asked({
              toolUseId: 'tool-seed',
              toolName: 'Bash',
              input: { command: 'pnpm db:seed' },
            }),
            allowedOnce,
            asked({
              toolUseId: 'tool-migrate',
              toolName: 'Edit',
              input: { file_path: 'ledger-core/migrate.sql' },
            }),
          ],
        },
        agentTurnState: { [AGENT_A]: { kind: 'blocked', runId: ASK_RUN, blockedAt: NOW } },
      });
    };
    const sendAndDeny = () =>
      useAppStore.getState().sendTurn({
        sessionId: SESSION_ID,
        agentId: AGENT_A,
        content: 'Leave the seed alone',
        origin: 'operator',
      });

    it('carries the denial and the once grants to the attempt after a failure', async () => {
      setup();
      hold();
      storySpies.runTurn.mockImplementationOnce(async function* () {
        throw new Error('rate limit exceeded for this account');
      });

      await sendAndDeny();

      expect(storySpies.runTurn).toHaveBeenCalledTimes(2);
      const retried = storySpies.runTurn.mock.calls[1]?.[0];
      expect(retried?.prompt).toContain('Denied Edit. Leave the seed alone');
      expect(retried?.prompt).toContain('Permission for Bash is granted for this one call.');
      expect(JSON.stringify(retried)).toContain('Bash(pnpm db:seed)');
      const decisions = (useAppStore.getState().transcripts[AGENT_A] ?? []).filter(
        (event) => event.kind === 'permission_decision',
      );
      expect(decisions).toHaveLength(2);
    });

    it('drops the once grants when the failed attempt already called a tool', async () => {
      setup();
      hold();
      storySpies.runTurn.mockImplementationOnce(async function* () {
        yield {
          kind: 'tool_call_start',
          runId: ASK_RUN,
          toolUseId: 'tool-seed-again',
          toolName: 'Bash',
          input: { command: 'pnpm db:seed' },
          at: NOW,
        };
        throw new Error('rate limit exceeded for this account');
      });

      await sendAndDeny();

      expect(storySpies.runTurn).toHaveBeenCalledTimes(2);
      const retried = storySpies.runTurn.mock.calls[1]?.[0];
      expect(retried?.prompt).toContain('Denied Edit. Leave the seed alone');
      expect(retried?.prompt).not.toContain('Permission for Bash is granted');
      expect(JSON.stringify(retried)).not.toContain('Bash(pnpm db:seed)');
    });

    it('keeps them on the input a usage limit stop will resend', async () => {
      setup();
      hold();
      useAppStore.setState({ providerCooldowns: {}, limitStops: {} });
      storySpies.runTurn.mockImplementation(async function* () {
        throw new Error(USAGE_LIMIT_MESSAGE);
      });

      await expect(sendAndDeny()).rejects.toThrow('usage limit');

      const [stop] = Object.values(useAppStore.getState().limitStops);
      expect(stop?.input.permissionOnceAllows).toEqual(['Bash(pnpm db:seed)']);
      expect(stop?.input.resolvedAsks?.denied.map((ask) => ask.toolUseId)).toEqual([
        'tool-migrate',
      ]);
      expect(stop?.input.resolvedAsks?.held.map((ask) => ask.toolUseId)).toEqual(['tool-seed']);
    });
  });

  it('reuses the attachments of the first attempt instead of writing them again', async () => {
    setup();
    storySpies.runTurn.mockImplementationOnce(async function* () {
      throw new Error('rate limit exceeded for this account');
    });

    await useAppStore.getState().sendTurn({
      sessionId: SESSION_ID,
      agentId: AGENT_A,
      content: 'read the spec',
      attachments: [
        {
          id: 'attachment-1',
          fileName: 'spec.pdf',
          mimeType: 'application/pdf',
          dataBase64: 'ZmFrZQ==',
        },
      ],
    });

    expect(storySpies.writeAttachment).toHaveBeenCalledOnce();
    expect(storySpies.runTurn).toHaveBeenCalledTimes(2);
    expect(storySpies.runTurn.mock.calls[1]?.[0]?.prompt).toContain(
      '.goodboy/attachments/spec.pdf',
    );
    const transcript = useAppStore.getState().transcripts[AGENT_A] ?? [];
    expect(transcript.filter((event) => event.kind === 'user_text')).toHaveLength(1);
  });

  it('never resumes a provider session for a Lead turn that carries the whole text, on a retry with another model either', async () => {
    setup();
    const lead = {
      ...buildStoryAgent({ id: AGENT_A, sessionId: SESSION_ID, name: 'lead', kind: 'auto' }),
      providerSessionId: 'claude-session-sonnet',
      providerSessionProviderId: 'anthropic' as const,
    };
    useAppStore.setState({ sessionPhaseRuns: { [SESSION_ID]: [lead] } });
    storySpies.invokeAgentList.mockImplementation(async () => [lead]);
    const dbMod = await import('@goodboy/db');
    vi.mocked(dbMod.getSessionById).mockResolvedValue(
      buildStorySession({ id: SESSION_ID, workspaceId: WORKSPACE_ID, goal: 'lead fallback' }),
    );
    vi.mocked(dbMod.getWorkspaceById).mockResolvedValue(buildStoryWorkspace({ id: WORKSPACE_ID }));
    vi.mocked(dbMod.getWorkspaceValue).mockResolvedValue(null);
    storySpies.runTurn.mockImplementationOnce(async function* () {
      throw new Error('rate limit exceeded for this account');
    });

    await useAppStore.getState().sendTurn({
      sessionId: SESSION_ID,
      agentId: AGENT_A,
      content: 'Harborline budget update',
      origin: 'delegation',
    });

    expect(storySpies.runTurn).toHaveBeenCalledTimes(2);
    expect(storySpies.runTurn.mock.calls[1]?.[0]).toEqual(
      expect.objectContaining({ provider: 'anthropic', model: 'claude-haiku-5-5' }),
    );
    expect(storySpies.runTurn.mock.calls[0]?.[0]?.resumeSessionId).toBeUndefined();
    expect(storySpies.runTurn.mock.calls[1]?.[0]?.resumeSessionId).toBeUndefined();
    expect(storySpies.runTurn.mock.calls[0]?.[0]?.prompt).toContain('Harborline budget update');
    expect(storySpies.runTurn.mock.calls[1]?.[0]?.prompt).toContain('Harborline budget update');
  });

  const resumableLead = async () => {
    const lead = {
      ...buildStoryAgent({ id: AGENT_A, sessionId: SESSION_ID, name: 'lead', kind: 'auto' }),
      providerSessionId: 'claude-session-sonnet',
      providerSessionProviderId: 'anthropic' as const,
    };
    useAppStore.setState({ sessionPhaseRuns: { [SESSION_ID]: [lead] } });
    storySpies.invokeAgentList.mockImplementation(async () => [lead]);
    const dbMod = await import('@goodboy/db');
    vi.mocked(dbMod.getSessionById).mockResolvedValue(
      buildStorySession({ id: SESSION_ID, workspaceId: WORKSPACE_ID, goal: 'lead resume' }),
    );
    vi.mocked(dbMod.getWorkspaceById).mockResolvedValue(buildStoryWorkspace({ id: WORKSPACE_ID }));
    vi.mocked(dbMod.getWorkspaceValue).mockResolvedValue(null);
  };

  it('resumes the provider session of the Lead with the news only', async () => {
    setup();
    await resumableLead();

    await useAppStore.getState().sendTurn({
      sessionId: SESSION_ID,
      agentId: AGENT_A,
      content: 'WHOLE TURN: state, digest and news from Harborline',
      leadResumeContent: 'NEWS ONLY: a message from Harborline',
      origin: 'delegation',
    });

    expect(storySpies.runTurn).toHaveBeenCalledTimes(1);
    const call = storySpies.runTurn.mock.calls[0]?.[0];
    expect(call?.resumeSessionId).toBe('claude-session-sonnet');
    expect(call?.prompt).toContain('NEWS ONLY: a message from Harborline');
    expect(call?.prompt).not.toContain('WHOLE TURN');
  });

  it('rebuilds a failed resume from the whole text and the same news, without resuming', async () => {
    setup();
    await resumableLead();
    storySpies.runTurn.mockImplementationOnce(async function* () {
      throw new Error('No conversation found with session ID: claude-session-sonnet');
    });

    await useAppStore.getState().sendTurn({
      sessionId: SESSION_ID,
      agentId: AGENT_A,
      content: 'WHOLE TURN: state, digest and news from Harborline',
      leadResumeContent: 'NEWS ONLY: a message from Harborline',
      origin: 'delegation',
    });

    expect(storySpies.runTurn).toHaveBeenCalledTimes(2);
    const first = storySpies.runTurn.mock.calls[0]?.[0];
    const second = storySpies.runTurn.mock.calls[1]?.[0];
    expect(first?.resumeSessionId).toBe('claude-session-sonnet');
    expect(first?.prompt).toContain('NEWS ONLY');
    expect(second?.resumeSessionId).toBeUndefined();
    expect(second?.prompt).toContain('WHOLE TURN: state, digest and news from Harborline');
    expect(second).toEqual(expect.objectContaining({ provider: 'anthropic' }));
    const transcript = useAppStore.getState().transcripts[AGENT_A] ?? [];
    expect(transcript.filter((event) => event.kind === 'user_text')).toHaveLength(1);
  });

  it('never resumes a Lead turn on another provider than the session was made on', async () => {
    setup();
    await resumableLead();
    const routingMod = await import('../features/providers/routing');
    vi.mocked(routingMod.resolveProviderForTurn).mockResolvedValue({
      selectedProvider: 'codex',
      selectedModel: 'gpt-5-codex',
      reason: 'preferred',
      fallbackUsed: false,
    });

    await useAppStore.getState().sendTurn({
      sessionId: SESSION_ID,
      agentId: AGENT_A,
      content: 'WHOLE TURN: state, digest and news from Harborline',
      leadResumeContent: 'NEWS ONLY: a message from Harborline',
      origin: 'delegation',
    });

    const call = storySpies.runTurn.mock.calls[0]?.[0];
    expect(call?.resumeSessionId).toBeUndefined();
    expect(call?.prompt).toContain('WHOLE TURN');
  });

  it.each(['delegation', 'mount-continuation'] as const)(
    'offers no continue on a %s turn of a Lead, whose work goes on through its run',
    async (origin) => {
      setup();
      await resumableLead();
      useAppStore.setState({ providerCooldowns: {}, limitStops: {} });
      storySpies.runTurn.mockImplementation(async function* () {
        throw new Error(USAGE_LIMIT_MESSAGE);
      });

      await expect(
        useAppStore.getState().sendTurn({
          sessionId: SESSION_ID,
          agentId: AGENT_A,
          content: 'WHOLE TURN: state, digest and news from Harborline',
          origin,
        }),
      ).rejects.toThrow('usage limit');

      expect(useAppStore.getState().limitStops).toEqual({});
    },
  );

  it('leaves an unclassified failure in the error state without retrying', async () => {
    setup();
    storySpies.runTurn.mockImplementation(async function* () {
      throw new Error('connection reset by peer');
    });

    await expect(
      useAppStore.getState().sendTurn({ sessionId: SESSION_ID, agentId: AGENT_A, content: 'go' }),
    ).rejects.toThrow('connection reset by peer');

    expect(storySpies.runTurn).toHaveBeenCalledOnce();
    expect(useAppStore.getState().agentTurnState[AGENT_A]?.kind).toBe('error');
    const transcript = useAppStore.getState().transcripts[AGENT_A] ?? [];
    const stopped = transcript.find(
      (event) => event.kind === 'error' && event.message.includes('connection reset by peer'),
    );
    expect(stopped).toMatchObject({ retryable: true });
  });

  it('cools the provider down and offers to continue when a usage limit leaves no alternative', async () => {
    setup();
    useAppStore.setState({ providerCooldowns: {}, providerStrikes: {}, limitStops: {} });
    const scheduled: number[] = [];
    vi.stubGlobal('setTimeout', (_handler: () => void, delay?: number) => {
      scheduled.push(delay ?? 0);
      return 0;
    });
    storySpies.runTurn.mockImplementation(async function* () {
      throw new Error(USAGE_LIMIT_MESSAGE);
    });

    await expect(
      useAppStore.getState().sendTurn({ sessionId: SESSION_ID, agentId: AGENT_A, content: 'go' }),
    ).rejects.toThrow('usage limit');

    expect(storySpies.runTurn).toHaveBeenCalledOnce();
    expect(useAppStore.getState().providerCooldowns.anthropic).toBe(
      parseUsageLimitResetAt({ message: USAGE_LIMIT_MESSAGE }),
    );
    expect(useAppStore.getState().providerStrikes.anthropic).toBeUndefined();
    const notification = useAppStore
      .getState()
      .notifications.find((entry) => entry.coalesceKey === 'provider-usage-limit:anthropic');
    expect(notification).toMatchObject({
      kind: 'error',
      severity: 'warning',
      title: 'Provider at its usage limit',
    });
    expect(notification?.body).toContain('Claude is at its usage limit. You can continue it ');
    const resetAtMs = parseUsageLimitResetAt({ message: USAGE_LIMIT_MESSAGE }) ?? 0;
    const untilReset = resetAtMs - Date.now();
    expect(scheduled.some((delay) => Math.abs(delay - untilReset) < 5_000)).toBe(false);
    const stops = Object.values(useAppStore.getState().limitStops);
    expect(stops).toHaveLength(1);
    expect(stops[0]).toMatchObject({
      agentId: AGENT_A,
      sessionId: SESSION_ID,
      provider: 'anthropic',
      resetAtMs,
      isScheduled: false,
    });
    expect(stops[0]?.input.content).toBe('go');
    vi.unstubAllGlobals();
  });

  it('offers no continue button when the turn moves to another provider', async () => {
    setup();
    useAppStore.setState({
      providerCooldowns: {},
      limitStops: {},
      ...connectedCodexState(),
    });
    storySpies.runTurn.mockImplementationOnce(async function* () {
      throw new Error(USAGE_LIMIT_MESSAGE);
    });

    await useAppStore
      .getState()
      .sendTurn({ sessionId: SESSION_ID, agentId: AGENT_A, content: 'go' });

    expect(storySpies.runTurn).toHaveBeenCalledTimes(2);
    expect(Object.values(useAppStore.getState().limitStops)).toHaveLength(0);
  });

  it('moves to another provider when one cannot hold Read only, and says why', async () => {
    setup();
    useAppStore.setState({ providerCooldowns: {}, ...connectedCodexState() });
    storySpies.runTurn.mockImplementationOnce(async function* () {
      throw new Error('read_only_unheld:cursor_repo_rules');
    });

    await useAppStore
      .getState()
      .sendTurn({ sessionId: SESSION_ID, agentId: AGENT_A, content: 'go' });

    expect(storySpies.runTurn).toHaveBeenCalledTimes(2);
    const notes = (useAppStore.getState().transcripts[AGENT_A] ?? []).flatMap((event) =>
      event.kind === 'decision_note' ? [event.message] : [],
    );
    expect(notes.join(' ')).toContain("anthropic can't hold Read only here. retrying on codex");
    expect(useAppStore.getState().providerCooldowns.anthropic).toBeUndefined();
  });

  it('says in words why nothing started when no other provider is left', async () => {
    setup();
    storySpies.runTurn.mockImplementationOnce(async function* () {
      throw new Error('read_only_unheld:cursor_repo_rules');
    });

    const line =
      'Nothing started. The .cursor/cli.json of this repository replaces the Read only rules. Pick another provider.';
    await expect(
      useAppStore.getState().sendTurn({ sessionId: SESSION_ID, agentId: AGENT_A, content: 'go' }),
    ).rejects.toThrow(line);

    expect(storySpies.runTurn).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().agentTurnState[AGENT_A]).toMatchObject({
      kind: 'error',
      message: line,
    });
  });

  it('drops the offer when the person sends a new message to the same agent', async () => {
    setup();
    useAppStore.setState({ providerCooldowns: {}, limitStops: {} });
    storySpies.runTurn.mockImplementationOnce(async function* () {
      throw new Error(USAGE_LIMIT_MESSAGE);
    });
    await expect(
      useAppStore.getState().sendTurn({ sessionId: SESSION_ID, agentId: AGENT_A, content: 'go' }),
    ).rejects.toThrow('usage limit');
    expect(Object.values(useAppStore.getState().limitStops)).toHaveLength(1);

    await useAppStore
      .getState()
      .sendTurn({ sessionId: SESSION_ID, agentId: AGENT_A, content: 'try something else' });

    expect(Object.values(useAppStore.getState().limitStops)).toHaveLength(0);
  });

  it('falls back to a cooldown of half an hour when no reset time is given', async () => {
    setup();
    useAppStore.setState({ providerCooldowns: {} });
    storySpies.runTurn.mockImplementation(async function* () {
      throw new Error('usage limit reached for this account');
    });
    const before = Date.now();

    await expect(
      useAppStore.getState().sendTurn({ sessionId: SESSION_ID, agentId: AGENT_A, content: 'go' }),
    ).rejects.toThrow('usage limit');

    const cooldown = useAppStore.getState().providerCooldowns.anthropic ?? 0;
    expect(cooldown).toBeGreaterThanOrEqual(before + 30 * 60 * 1000);
    const notification = useAppStore
      .getState()
      .notifications.find((entry) => entry.coalesceKey === 'provider-usage-limit:anthropic');
    expect(notification?.body).toBe(
      'Claude is at its usage limit. Retry it when the limit resets.',
    );
  });

  const LOCK_OUTPUT =
    "fatal: Unable to create '/tmp/wt/.git/index.lock': File exists.\n\n" +
    'Another git process seems to be running in this repository.';

  const streamToolCallEnd = ({ output }: { readonly output: unknown }) =>
    async function* () {
      yield {
        kind: 'tool_call_end',
        runId: 'run-lock-1',
        toolUseId: 'tu-1',
        output,
        isError: true,
        at: NOW,
      };
    };

  it('surfaces a git index.lock tool failure as a retryable transcript error', async () => {
    setup();
    storySpies.runTurn.mockImplementation(streamToolCallEnd({ output: LOCK_OUTPUT }));

    await useAppStore
      .getState()
      .sendTurn({ sessionId: SESSION_ID, agentId: AGENT_A, content: 'commit it' });

    const transcript = useAppStore.getState().transcripts[AGENT_A] ?? [];
    const failure = transcript.find(
      (event) => event.kind === 'error' && event.message.includes('.git/index.lock'),
    );
    expect(failure).toBeDefined();
    expect(failure).toMatchObject({ retryable: true });
  });

  it('leaves an ordinary tool failure out of the transcript', async () => {
    setup();
    storySpies.runTurn.mockImplementation(streamToolCallEnd({ output: 'command not found: foo' }));

    await useAppStore
      .getState()
      .sendTurn({ sessionId: SESSION_ID, agentId: AGENT_A, content: 'run it' });

    const transcript = useAppStore.getState().transcripts[AGENT_A] ?? [];
    expect(
      transcript.filter(
        (event) => event.kind === 'error' && event.message.includes('.git/index.lock'),
      ),
    ).toHaveLength(0);
  });
});
