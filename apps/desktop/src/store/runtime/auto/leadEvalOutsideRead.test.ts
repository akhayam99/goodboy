// @vitest-environment node

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertAgent } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import { askBatchOf } from '../../../features/permissions/askBatchOf';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../storyHarness';
import { createRealAutoPorts } from './createRealAutoPorts';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const SCOUT = brandId<AgentId>({ value: 'agent-scout-web-app' });
const RUN = brandId<ProviderRunId>({ value: 'run-scout-1' });
const AT = brandId<IsoDateTime>({ value: '2026-12-18T10:00:00.000Z' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  const now = Date.now();
  await db.execute(
    'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    ['workspace-harborline', 'Harborline', 'harborline', now, now],
  );
  await db.execute(
    'INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [SESSION, 'workspace-harborline', 'Fix the refund total', 'idle', now, now],
  );
  await insertAgent(db, {
    id: SCOUT,
    sessionId: SESSION,
    ordinal: 0,
    name: 'Scout',
    status: 'running',
    kind: 'auto',
  });
});

const portsOf = () =>
  createRealAutoPorts({
    db: storySqlite(),
    getState: () => useAppStore.getState(),
    sendTurn: vi.fn(),
    cancelTurnConfirmed: vi.fn(),
    loadSessionMounts: vi.fn(),
    refreshAgents: vi.fn(),
    noteAgentMoved: vi.fn(),
    refreshSessionArtifacts: vi.fn(),
    lookupDeliveryRun: vi.fn(),
    worktreeSnapshot: vi.fn(),
    worktreeDiffRange: vi.fn(),
    worktreeDiffFromMergeBase: vi.fn(),
    worktreeCommitRange: vi.fn(),
    repoDefaultBaseBranch: vi.fn(),
    worktreeStatus: vi.fn(),
    worktreeBranch: vi.fn(),
    worktreeRemoteHead: vi.fn(),
    listLiveRunIds: vi.fn(),
    isPlanApprovalRequired: () => true,
    sleep: vi.fn(),
    nowMs: () => 0,
    newId: () => 'id-1',
  });

type AskParams = {
  readonly toolUseId: string;
  readonly toolName: string;
  readonly input: Record<string, unknown>;
};

const askOf = ({ toolUseId, toolName, input }: AskParams): void => {
  useAppStore.getState().appendTurnEvent(SCOUT, SESSION, {
    kind: 'permission_request',
    runId: RUN,
    toolUseId,
    toolName,
    input,
    at: AT,
  });
};

type DecisionParams = {
  readonly toolUseId: string;
};

const decisionOf = ({ toolUseId }: DecisionParams) => {
  const found = (useAppStore.getState().transcripts[SCOUT] ?? [])
    .filter((event) => event.kind === 'permission_decision' && event.toolUseId === toolUseId)
    .at(-1);
  return found?.kind === 'permission_decision' ? found : null;
};

describe('a child ask that nobody answers when the run moves on', () => {
  it('never marks a read outside the mounts as granted, and hands the Lead a fact line', () => {
    askOf({
      toolUseId: 'toolu-outside-read',
      toolName: 'Read',
      input: { file_path: '/work/payments-api/src/refunds/total.ts' },
    });
    expect(
      askBatchOf({ events: useAppStore.getState().transcripts[SCOUT] ?? [] }).open,
    ).toHaveLength(1);

    const denied = portsOf().retireAsks({ sessionId: SESSION, agentId: SCOUT, job: 'scout' });

    const decision = decisionOf({ toolUseId: 'toolu-outside-read' });
    expect(decision?.decision).toBe('deny');
    expect(decision?.reason).toContain('not run');
    expect(decision?.reason).not.toContain('granted outside');
    expect(decision?.isUnanswered).toBeUndefined();
    expect(denied.map((ask) => ask.fact)).toEqual([expect.stringContaining('Continue the agent')]);
  });

  it('marks only the card nobody answered as unanswered', () => {
    askOf({
      toolUseId: 'toolu-migrate',
      toolName: 'Bash',
      input: { command: 'pnpm db:migrate' },
    });

    portsOf().retireAsks({ sessionId: SESSION, agentId: SCOUT, job: 'implementer' });

    expect(decisionOf({ toolUseId: 'toolu-migrate' })).toMatchObject({
      decision: 'deny',
      isUnanswered: true,
    });
  });

  it('never marks a command its row covers as allowed, and says it was not run', () => {
    askOf({
      toolUseId: 'toolu-branch-d',
      toolName: 'Bash',
      input: { command: 'git branch -D ak/old-spike' },
    });
    askOf({
      toolUseId: 'toolu-git-c',
      toolName: 'Bash',
      input: { command: 'git -C /work/notify-relay-wt status' },
    });

    const denied = portsOf().retireAsks({ sessionId: SESSION, agentId: SCOUT, job: 'git' });

    expect(denied.map((ask) => ask.call)).toEqual([
      'git branch -D ak/old-spike',
      'git -C /work/notify-relay-wt status',
    ]);
    expect(decisionOf({ toolUseId: 'toolu-branch-d' })?.decision).toBe('deny');
    expect(decisionOf({ toolUseId: 'toolu-branch-d' })?.reason).toContain(
      'grants cover it, so it was not run',
    );
    expect(decisionOf({ toolUseId: 'toolu-git-c' })?.decision).toBe('deny');
  });

  it('refuses at once only what no yes can reach, and leaves the rest open', () => {
    askOf({
      toolUseId: 'toolu-fork',
      toolName: 'Bash',
      input: { command: '"$GOODBOY_BIN" query mount fork --mount m-1 --branch ak/retry' },
    });
    askOf({
      toolUseId: 'toolu-picture',
      toolName: 'Read',
      input: { file_path: '/work/pictures/before.png' },
    });

    const denied = portsOf().retireAsks({
      sessionId: SESSION,
      agentId: SCOUT,
      job: 'git',
      isHopelessOnly: true,
    });

    expect(denied.map((ask) => ask.toolUseId)).toEqual(['toolu-fork']);
    expect(denied[0]?.fact).toContain('Send a mount block');
    expect(
      askBatchOf({ events: useAppStore.getState().transcripts[SCOUT] ?? [] }).open.map(
        (ask) => ask.toolUseId,
      ),
    ).toEqual(['toolu-picture']);
  });

  it('stops saying the agent needs a permission once its last ask is closed', async () => {
    askOf({
      toolUseId: 'toolu-fork-2',
      toolName: 'Bash',
      input: { command: '"$GOODBOY_BIN" query mount fork --mount m-1 --branch ak/retry' },
    });
    useAppStore.setState({
      agentTurnState: { [SCOUT]: { kind: 'blocked', runId: RUN, blockedAt: AT } },
    });

    portsOf().retireAsks({ sessionId: SESSION, agentId: SCOUT, job: 'git', isHopelessOnly: true });

    await vi.waitFor(() =>
      expect(useAppStore.getState().agentTurnState[SCOUT]?.kind).not.toBe('blocked'),
    );
  });

  it('keeps an agent waiting while one of its asks is still open', async () => {
    askOf({
      toolUseId: 'toolu-fork-3',
      toolName: 'Bash',
      input: { command: '"$GOODBOY_BIN" query mount fork --mount m-1 --branch ak/retry' },
    });
    askOf({
      toolUseId: 'toolu-picture-2',
      toolName: 'Read',
      input: { file_path: '/work/pictures/after.png' },
    });
    const refresh = vi.spyOn(useAppStore.getState(), 'refreshAgentAsks');
    useAppStore.setState({
      refreshAgentAsks: refresh,
      agentTurnState: { [SCOUT]: { kind: 'blocked', runId: RUN, blockedAt: AT } },
    });

    portsOf().retireAsks({ sessionId: SESSION, agentId: SCOUT, job: 'git', isHopelessOnly: true });

    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    await refresh.mock.results[0]?.value;
    expect(useAppStore.getState().agentTurnState[SCOUT]?.kind).toBe('blocked');
  });

  it('denies a force push of an implementer with the exact command, never silently', () => {
    askOf({
      toolUseId: 'toolu-force-push',
      toolName: 'Bash',
      input: { command: 'git push --force origin ak/refund-total' },
    });

    const denied = portsOf().retireAsks({
      sessionId: SESSION,
      agentId: SCOUT,
      job: 'implementer',
    });

    expect(denied.map((ask) => ask.call)).toEqual(['git push --force origin ak/refund-total']);
    expect(decisionOf({ toolUseId: 'toolu-force-push' })?.reason).toContain(
      'git push --force origin ak/refund-total',
    );
  });
});
