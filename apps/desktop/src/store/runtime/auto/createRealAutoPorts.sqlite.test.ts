import { describe, expect, it, vi } from 'vitest';
import { getAgentById, listAutoDelegations } from '@goodboy/db';
import { AUTO_SEED_ROOT, AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type MountId,
  type ProjectId,
  type ProviderRunId,
  type SessionMountView,
} from '@goodboy/types';
import { createRealAutoPorts, type RealAutoPortsDeps } from './createRealAutoPorts';
import type { StartChildTurnParams } from './ports';
import type { SendTurnInput, SendTurnResult } from '../../slices/turn/types';
import { markTurnActive, markTurnSettled } from '../../slices/turn/turnSettled';
import { HARBORLINE_PLACE } from './testing/fakePorts';
import { batchInput, childInput, makeAutoWorld, WORLD_TREE } from './testing/autoWorld';

const NOW = 1_700_000_000_000;

const VIEW: SessionMountView = {
  id: brandId<MountId>({ value: 'mount-ledger-core' }),
  sessionId: AUTO_SEED_SESSION,
  projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
  worktreePath: '/work/harborline/ledger-core',
  lastWorktreePath: null,
  branch: 'ak/ledger-export',
  baseBranch: 'main',
  parallelIndex: 0,
  mountName: 'ledger-core',
  repoSlug: null,
  isAttached: true,
  diskState: 'present',
  revision: 3,
  createdAt: brandId<IsoDateTime>({ value: new Date(NOW).toISOString() }),
  updatedAt: brandId<IsoDateTime>({ value: new Date(NOW).toISOString() }),
  repoRoot: '/work/harborline/ledger-core',
};

const worldWithPorts = async (patch: Partial<RealAutoPortsDeps> = {}) => {
  const world = await makeAutoWorld({ agentIds: ['agent-implementer'] });
  const refreshAgents = vi.fn(async () => undefined);
  const sendTurn = vi.fn(async (_input: SendTurnInput): Promise<SendTurnResult> => ({
    blockedOverBudget: false,
  }));
  const deps: RealAutoPortsDeps = {
    db: world.db,
    getState: () => {
      throw new Error('the state is not needed here');
    },
    sendTurn,
    cancelTurnConfirmed: vi.fn(async () => ({ outcome: 'exited' as const, exitedAt: null })),
    loadSessionMounts: vi.fn(async () => [VIEW]),
    refreshAgents,
    noteAgentMoved: vi.fn(),
    refreshSessionArtifacts: vi.fn(async () => undefined),
    lookupDeliveryRun: vi.fn(async () => null),
    worktreeSnapshot: vi.fn(async () => ({ head: 'abc123', entries: [], isPartial: false })),
    worktreeDiffRange: vi.fn(async () => 'diff --git a/src/export.ts b/src/export.ts\n'),
    worktreeDiffFromMergeBase: vi.fn(async () => ''),
    worktreeCommitRange: vi.fn(async () => []),
    repoDefaultBaseBranch: vi.fn(async () => null),
    worktreeStatus: vi.fn(async () => ({})),
    worktreeBranch: vi.fn(async () => 'ak/ledger-export'),
    worktreeRemoteHead: vi.fn(async () => 'remote111'),
    listLiveRunIds: vi.fn(async () => new Set(['run-live'])),
    isPlanApprovalRequired: () => true,
    sleep: async () => undefined,
    nowMs: () => NOW,
    newId: () => 'id-1',
    ...patch,
  };
  return { world, deps, ports: createRealAutoPorts(deps), refreshAgents, sendTurn };
};

const childTurn = (
  onEnded: StartChildTurnParams['onEnded'],
  patch: Partial<StartChildTurnParams> = {},
): StartChildTurnParams => ({
  treeId: WORLD_TREE,
  generation: 1,
  delegationId: brandId<StartChildTurnParams['delegationId']>({ value: 'delegation-impl' }),
  attemptId: brandId<StartChildTurnParams['attemptId']>({ value: 'attempt-impl' }),
  childAgentId: brandId<AgentId>({ value: 'agent-implementer' }),
  sessionId: AUTO_SEED_SESSION,
  role: 'implementer',
  text: 'add the export',
  mountTarget: {
    mountId: 'mount-ledger-core',
    mountRevision: 3,
    worktreePath: '/work/harborline/ledger-core',
  },
  runId: 'run-impl-1',
  captureMode: 'new',
  isStillLive: async () => true,
  onEnded,
  ...patch,
});

describe('the ports of Auto on the real store', () => {
  it('lists the mounts of a conversation the way mount picking reads them', async () => {
    const { ports } = await worldWithPorts({
      getState: () =>
        Object.assign(Object.create(null), { mountSetupFacts: {}, loadSetting: async () => null }),
    });

    expect(await ports.loadMounts({ sessionId: AUTO_SEED_SESSION })).toEqual([
      {
        id: 'mount-ledger-core',
        mountName: 'ledger-core',
        branch: 'ak/ledger-export',
        projectId: 'project-ledger-core',
        worktreePath: '/work/harborline/ledger-core',
        revision: 3,
        isAttached: true,
        diskState: 'present',
        setupFact: null,
      },
    ]);
  });

  it('hands the setup fact of a mount to mount picking, so a kickoff can carry it', async () => {
    const fact = '**Setup** The app ran `pnpm install` in this mount and it failed (exit 1).';
    const { ports } = await worldWithPorts({
      getState: () =>
        Object.assign(Object.create(null), {
          mountSetupFacts: { 'mount-ledger-core': fact },
          loadSetting: async () => null,
        }),
    });

    const mounts = await ports.loadMounts({ sessionId: AUTO_SEED_SESSION });

    expect(mounts.map((mount) => mount.setupFact)).toEqual([fact]);
  });

  it('starts a child turn with its role, frozen mount target and attempt id as delivery id', async () => {
    const { ports, sendTurn, deps } = await worldWithPorts();
    vi.mocked(deps.lookupDeliveryRun).mockResolvedValue({ runId: 'run-impl-1', isLive: true });

    const outcome = await ports.startChildTurn(childTurn(vi.fn()));

    expect(outcome).toEqual({ kind: 'started', runId: 'run-impl-1' });
    expect(sendTurn).toHaveBeenCalledTimes(1);
    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: AUTO_SEED_SESSION,
        agentId: 'agent-implementer',
        content: 'add the export',
        origin: 'delegation',
        confinedRole: 'implementer',
        captureMode: 'new',
        runId: 'run-impl-1',
        deliveryId: 'attempt-impl',
        mountTarget: {
          mountId: 'mount-ledger-core',
          mountRevision: 3,
          worktreePath: '/work/harborline/ledger-core',
        },
      }),
    );
  });

  it('sends a child of a folder to the folder and names no mount', async () => {
    const { ports, sendTurn, deps } = await worldWithPorts();
    vi.mocked(deps.lookupDeliveryRun).mockResolvedValue({ runId: 'run-impl-1', isLive: true });

    await ports.startChildTurn(
      childTurn(vi.fn(), {
        mountTarget: {
          mountId: HARBORLINE_PLACE.id,
          mountRevision: 0,
          worktreePath: '/work/harborline-site',
        },
      }),
    );

    const input = sendTurn.mock.calls[0]?.[0];
    expect(input?.folderTarget).toEqual({
      projectId: 'project-harborline',
      path: '/work/harborline-site',
    });
    expect(input).not.toHaveProperty('mountTarget');
  });

  it('starts a child turn only once the earlier turn of that agent has closed', async () => {
    const { ports, sendTurn, deps } = await worldWithPorts();
    vi.mocked(deps.lookupDeliveryRun).mockResolvedValue({ runId: 'run-impl-1', isLive: true });
    const agentId = brandId<AgentId>({ value: 'agent-implementer' });
    markTurnActive({ agentId });

    const starting = ports.startChildTurn(childTurn(vi.fn()));
    await Promise.resolve();
    const earlyCalls = sendTurn.mock.calls.length;
    markTurnSettled({ agentId });
    await starting;

    expect(earlyCalls).toBe(0);
    expect(sendTurn).toHaveBeenCalledTimes(1);
  });

  it('starts nothing when the work was stopped while the earlier turn was closing', async () => {
    const { ports, sendTurn } = await worldWithPorts();
    const agentId = brandId<AgentId>({ value: 'agent-implementer' });
    let isLive = true;
    markTurnActive({ agentId });

    const starting = ports.startChildTurn(childTurn(vi.fn(), { isStillLive: async () => isLive }));
    await Promise.resolve();
    isLive = false;
    markTurnSettled({ agentId });

    expect(await starting).toEqual({
      kind: 'refused',
      reason: 'kickoff_failed',
      message: 'The work was stopped.',
    });
    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('forwards the routed model of a child as an explicit override with its role', async () => {
    const { ports, sendTurn, deps } = await worldWithPorts();
    vi.mocked(deps.lookupDeliveryRun).mockResolvedValue({ runId: 'run-impl-1', isLive: true });

    await ports.startChildTurn(
      childTurn(vi.fn(), {
        role: 'investigator',
        routedModel: { provider: 'codex', model: 'gpt-5.5' },
      }),
    );

    expect(sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        confinedRole: 'investigator',
        override: { providerId: 'codex', model: 'gpt-5.5', explicit: true },
      }),
    );
  });

  it('sends a child turn with no override when no route was resolved', async () => {
    const { ports, sendTurn, deps } = await worldWithPorts();
    vi.mocked(deps.lookupDeliveryRun).mockResolvedValue({ runId: 'run-impl-1', isLive: true });

    await ports.startChildTurn(childTurn(vi.fn()));

    expect(sendTurn.mock.calls[0]?.[0]?.override).toBeUndefined();
  });

  it('reports the end of a child with its text, exit, cost and files', async () => {
    const onEnded = vi.fn();
    const { ports, sendTurn, deps } = await worldWithPorts();
    vi.mocked(deps.lookupDeliveryRun).mockResolvedValue({ runId: 'run-impl-1', isLive: true });
    await ports.startChildTurn(childTurn(onEnded));
    const input = sendTurn.mock.calls[0]?.[0];

    input?.onSettled?.({
      runId: brandId<ProviderRunId>({ value: 'run-impl-1' }),
      assistantText: 'Added the export.',
      hasFailed: false,
      wasCancelled: false,
      filesTouched: ['src/export.ts'],
    });
    await vi.waitFor(() => expect(onEnded).toHaveBeenCalledTimes(1));

    expect(onEnded).toHaveBeenCalledWith(
      expect.objectContaining({
        delegationId: 'delegation-impl',
        attemptId: 'attempt-impl',
        runId: 'run-impl-1',
        childAgentId: 'agent-implementer',
        assistantText: 'Added the export.',
        exit: 'ok',
        filesTouched: ['src/export.ts'],
      }),
    );
  });

  it('turns a writer lease that stayed busy into lease_busy and anything else into kickoff_failed', async () => {
    const busy = await worldWithPorts({
      sendTurn: vi.fn(async () => ({ blockedOverBudget: false, isWriterLeaseDenied: true })),
    });
    const broken = await worldWithPorts({
      sendTurn: vi.fn(async () => {
        throw new Error('the provider is not connected');
      }),
    });

    expect(await busy.ports.startChildTurn(childTurn(vi.fn()))).toMatchObject({
      kind: 'refused',
      reason: 'lease_busy',
    });
    expect(await broken.ports.startChildTurn(childTurn(vi.fn()))).toMatchObject({
      kind: 'refused',
      reason: 'kickoff_failed',
      message: 'the provider is not connected',
    });
  });

  it('cancels a run with the confirmed cancel and tells what happened', async () => {
    const { ports, deps } = await worldWithPorts();
    vi.mocked(deps.cancelTurnConfirmed).mockResolvedValue({
      outcome: 'still_running',
      exitedAt: null,
    });

    const outcome = await ports.cancelRun({
      sessionId: AUTO_SEED_SESSION,
      agentId: brandId<AgentId>({ value: 'agent-implementer' }),
    });

    expect(outcome).toEqual({ outcome: 'still_running' });
    expect(deps.cancelTurnConfirmed).toHaveBeenCalledWith({
      sessionId: AUTO_SEED_SESSION,
      agentId: 'agent-implementer',
      reason: 'user',
    });
  });

  it('names Auto as the one who stopped a run Auto stops', async () => {
    const { ports, deps } = await worldWithPorts();

    await ports.cancelRun({
      sessionId: AUTO_SEED_SESSION,
      agentId: brandId<AgentId>({ value: 'agent-implementer' }),
      by: 'auto',
    });

    expect(deps.cancelTurnConfirmed).toHaveBeenCalledWith({
      sessionId: AUTO_SEED_SESSION,
      agentId: 'agent-implementer',
      reason: 'auto',
    });
  });

  it('knows a live run from a finished one', async () => {
    const { ports, deps } = await worldWithPorts();

    expect(await ports.isRunLive({ runId: 'run-live' })).toBe(true);
    expect(await ports.isRunLive({ runId: 'run-gone' })).toBe(false);
  });

  it('reads the snapshot of a mount through the worktree command', async () => {
    const { ports, deps } = await worldWithPorts();

    expect(await ports.readMountSnapshot({ worktreePath: '/work/harborline/ledger-core' })).toEqual(
      { head: 'abc123', entries: [], isPartial: false },
    );
    expect(deps.worktreeSnapshot).toHaveBeenCalledWith({
      worktreePath: '/work/harborline/ledger-core',
    });
  });

  it('lists the files committed between two heads through the diff range command', async () => {
    const { ports, deps } = await worldWithPorts();
    const range = { worktreePath: '/work/harborline/ledger-core', base: 'abc123', head: 'def456' };

    expect(await ports.readCommittedFiles(range)).toEqual(['src/export.ts']);
    expect(deps.worktreeDiffRange).toHaveBeenCalledWith(range);
  });

  it('creates the agent of a delegation once, with the kind of its role, and refreshes the list', async () => {
    const { world, ports, refreshAgents } = await worldWithPorts();
    await world.scheduler.admit(
      batchInput({
        children: [
          childInput({ key: 'impl', role: 'investigator', agentId: 'agent-investigator' }),
        ],
      }),
    );
    const [delegation] = await listAutoDelegations({ db: world.db, treeId: WORLD_TREE });
    if (delegation === undefined) {
      throw new Error('a delegation was expected');
    }
    const params = {
      delegation,
      sessionId: AUTO_SEED_SESSION,
      parentAgentId: AUTO_SEED_ROOT,
    };

    await ports.ensureChildAgent(params);
    await ports.ensureChildAgent(params);

    const agent = await getAgentById(world.db, delegation.childAgentId);
    expect(agent).toMatchObject({ kind: 'debugger', parentAgentId: AUTO_SEED_ROOT });
    expect(refreshAgents).toHaveBeenCalledTimes(1);
  });
});
