import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Agent, IsoDateTime, ProviderRunId, Session } from '@goodboy/types';

const {
  cancelTurn,
  findUndecidedPermissionAsk,
  isTurnAdmissionHeld,
  isTurnStreamActive,
  stopGhostAgent,
  updateSessionState,
} = vi.hoisted(() => ({
  isTurnStreamActive: vi.fn((_params: { readonly runId: string }) => false),
  cancelTurn: vi.fn(async () => undefined),
  findUndecidedPermissionAsk: vi.fn(
    async (_params: {
      readonly agentId: string;
      readonly runId: string;
    }): ReturnType<typeof import('@goodboy/db').findUndecidedPermissionAsk> =>
      Promise.resolve(null),
  ),
  isTurnAdmissionHeld: vi.fn(async (_params: object) => false),
  stopGhostAgent: vi.fn(async (_params: object) => true),
  updateSessionState: vi.fn(async () => undefined),
}));

vi.mock('@goodboy/db', async () =>
  (await import('../../../test/dbMock')).createDbMock({
    findUndecidedPermissionAsk,
    getAgentById: async () => null,
    isTurnAdmissionHeld,
    stopGhostAgent,
    updateSessionState,
  }),
);
vi.mock('../../../features/chat/turn', () => ({ cancelTurn, isTurnStreamActive }));
vi.mock('../../../shared/lib/db', () => ({ tauriDatabase: {} }));
vi.mock('../../../shared/lib/readLaunchId', () => ({ readLaunchId: async () => 'launch-1' }));

import { writeTurnCursor, type TurnOwner } from '../../../features/chat/turnCursor';
import {
  reattachableTurn,
  reconcileLoadedAgent,
  reconcileLoadedSessions,
} from './reconcileSessionRuns';

const NOW = '2026-08-31T10:00:00.000Z' as IsoDateTime;
const RUN_ID = 'run-1' as ProviderRunId;
const OWNER: TurnOwner = {
  agentId: 'agent-1' as never,
  sessionId: 'session-1' as never,
  workspaceId: 'workspace-1' as never,
  workflowRunId: null,
  stepRole: 'implementer',
  provider: 'anthropic',
  model: 'claude-sonnet-5',
  effort: null,
  route: null,
  startedAt: NOW,
  workingDir: '/tmp/worktree',
  mountId: null,
};

const buildSession = ({ state }: Pick<Session, 'state'>): Session => ({
  id: 'session-1' as never,
  workspaceId: 'workspace-1' as never,
  goal: 'recover',
  state,
  contextSlots: [],
  providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: false },
  permissionMode: 'bypassPermissions',
  workflowRuns: [],
  autoRun: false,
  titleUserEdited: false,
  createdAt: NOW,
  updatedAt: NOW,
});

const buildAgent = ({ status }: Pick<Agent, 'status'>): Agent => ({
  id: 'agent-1' as never,
  sessionId: 'session-1' as never,
  ordinal: 0,
  name: 'agent',
  status,
  runId: RUN_ID,
});

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
});

describe('loaded run reconciliation', () => {
  it('persists an absent running session as idle without cancellation', async () => {
    const session = buildSession({ state: { kind: 'running', runId: RUN_ID, startedAt: NOW } });

    const [reconciled] = await reconcileLoadedSessions({
      sessions: [session],
      liveRunIds: new Set(),
      now: NOW,
    });

    expect(cancelTurn).not.toHaveBeenCalled();
    expect(updateSessionState).toHaveBeenCalledWith(
      {},
      session.id,
      { kind: 'idle', lastActivityAt: NOW },
      NOW,
    );
    expect(reconciled?.state).toEqual({ kind: 'idle', lastActivityAt: NOW });
  });

  it('cancels a live running session before persisting it as idle', async () => {
    const session = buildSession({ state: { kind: 'running', runId: RUN_ID, startedAt: NOW } });

    await reconcileLoadedSessions({
      sessions: [session],
      liveRunIds: new Set([RUN_ID]),
      now: NOW,
    });

    expect(cancelTurn).toHaveBeenCalledWith(RUN_ID);
    expect(cancelTurn.mock.invocationCallOrder[0]).toBeLessThan(
      updateSessionState.mock.invocationCallOrder[0] ?? 0,
    );
    expect(updateSessionState).toHaveBeenCalledOnce();
  });

  it('persists a running agent as stopped by the app', async () => {
    const agent = buildAgent({ status: 'running' });

    const { agent: reconciled } = await reconcileLoadedAgent({
      agent,
      liveRunIds: new Set([RUN_ID]),
    });

    expect(cancelTurn).toHaveBeenCalledWith(RUN_ID);
    expect(stopGhostAgent).toHaveBeenCalledWith({
      db: {},
      agentId: agent.id,
      runId: RUN_ID,
      launchId: 'launch-1',
      nowMs: expect.any(Number),
      hasCancelledRun: true,
    });
    expect(reconciled.status).toBe('stopped');
    expect(reconciled.stoppedBy).toBe('app');
  });

  it('leaves an agent whose turn another window claimed and has not spawned yet', async () => {
    const agent = buildAgent({ status: 'running' });
    isTurnAdmissionHeld.mockResolvedValueOnce(true);

    const reconciled = await reconcileLoadedAgent({ agent, liveRunIds: new Set([RUN_ID]) });

    expect(reconciled).toEqual({ agent, waiting: null });
    expect(cancelTurn).not.toHaveBeenCalled();
    expect(stopGhostAgent).not.toHaveBeenCalled();
  });

  it('keeps the agent running when a newer claim won the row before the stop', async () => {
    const agent = buildAgent({ status: 'running' });
    stopGhostAgent.mockResolvedValueOnce(false);

    const reconciled = await reconcileLoadedAgent({ agent, liveRunIds: new Set() });

    expect(reconciled).toEqual({ agent, waiting: null });
  });

  it('keeps an agent whose saved ask has no answer waiting for you, never stopped', async () => {
    const agent = buildAgent({ status: 'running' });
    findUndecidedPermissionAsk.mockResolvedValueOnce({
      runId: RUN_ID,
      toolUseId: 'tool-1',
      at: NOW,
    });

    const reconciled = await reconcileLoadedAgent({ agent, liveRunIds: new Set() });

    expect(findUndecidedPermissionAsk).toHaveBeenCalledWith({
      db: {},
      agentId: agent.id,
      runId: RUN_ID,
    });
    expect(reconciled).toEqual({
      agent,
      waiting: { kind: 'blocked', runId: RUN_ID, blockedAt: NOW },
    });
    expect(stopGhostAgent).not.toHaveBeenCalled();
  });

  it('stops an agent whose ask was decided, as a restart did', async () => {
    const agent = buildAgent({ status: 'running' });

    const reconciled = await reconcileLoadedAgent({ agent, liveRunIds: new Set() });

    expect(findUndecidedPermissionAsk).toHaveBeenCalledOnce();
    expect(reconciled.waiting).toBeNull();
    expect(reconciled.agent).toMatchObject({ status: 'stopped', stoppedBy: 'app' });
  });

  it('stops the agent when the saved ask cannot be read, never a guess', async () => {
    const agent = buildAgent({ status: 'running' });
    findUndecidedPermissionAsk.mockRejectedValueOnce(new Error('database is locked'));
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const reconciled = await reconcileLoadedAgent({ agent, liveRunIds: new Set() });

    expect(reconciled.waiting).toBeNull();
    expect(reconciled.agent.status).toBe('stopped');
    expect(logged).toHaveBeenCalledWith('read the waiting permission failed', expect.any(Error));
    logged.mockRestore();
  });

  it('keeps a running agent this window was streaming before it reloaded', async () => {
    const agent = buildAgent({ status: 'running' });
    writeTurnCursor({ runId: RUN_ID, cursor: { seq: 3, index: 0, owner: OWNER } });

    const { agent: reconciled } = await reconcileLoadedAgent({
      agent,
      liveRunIds: new Set([RUN_ID]),
    });
    const [session] = await reconcileLoadedSessions({
      sessions: [buildSession({ state: { kind: 'running', runId: RUN_ID, startedAt: NOW } })],
      liveRunIds: new Set([RUN_ID]),
      now: NOW,
    });

    expect(reconciled).toBe(agent);
    expect(session?.state.kind).toBe('running');
    expect(cancelTurn).not.toHaveBeenCalled();
    expect(stopGhostAgent).not.toHaveBeenCalled();
    expect(reattachableTurn({ agent })).toEqual({
      runId: RUN_ID,
      cursor: { seq: 3, index: 0, owner: OWNER },
    });
  });

  it('never re-attaches a run another agent owns or a stream still open here', async () => {
    const agent = buildAgent({ status: 'running' });
    writeTurnCursor({
      runId: RUN_ID,
      cursor: { seq: 3, index: 0, owner: { ...OWNER, agentId: 'agent-2' as never } },
    });
    expect(reattachableTurn({ agent })).toBeNull();

    writeTurnCursor({ runId: RUN_ID, cursor: { seq: 3, index: 0, owner: OWNER } });
    isTurnStreamActive.mockReturnValue(true);
    expect(reattachableTurn({ agent })).toBeNull();
    expect((await reconcileLoadedAgent({ agent, liveRunIds: new Set([RUN_ID]) })).agent).toBe(
      agent,
    );
    isTurnStreamActive.mockReturnValue(false);
  });

  it('returns settled records with the same references', async () => {
    const session = buildSession({ state: { kind: 'idle', lastActivityAt: NOW } });
    const agent = buildAgent({ status: 'completed' });

    const [reconciledSession] = await reconcileLoadedSessions({
      sessions: [session],
      liveRunIds: new Set(),
      now: NOW,
    });
    const { agent: reconciledAgent } = await reconcileLoadedAgent({ agent, liveRunIds: new Set() });

    expect(reconciledSession).toBe(session);
    expect(reconciledAgent).toBe(agent);
    expect(updateSessionState).not.toHaveBeenCalled();
    expect(stopGhostAgent).not.toHaveBeenCalled();
  });
});
