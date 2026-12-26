// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAutoTree, listAutoDelegations, type AutoDelegation } from '@goodboy/db';
import { AUTO_SEED_ROOT, AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TurnState,
} from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import { bindTarget } from '../../../features/actions/registry';
import type { ActionEnv, ObjectTarget } from '../../../features/actions/types';
import { registerTreeStopPort } from '../../../features/auto/treeStopPort';
import { stopAllWithResume } from '../../../features/session/stopAllWithResume';
import { stopEverything } from '../../../features/session/stopEverything';
import { stopWorkLabelOf } from '../../../features/session/stopWorkLabelOf';
import type { AppStore } from '../../store';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../storyHarness';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from '../auto/testing/runtimeWorld';
import { endedTurn } from '../auto/testing/deliveryWorld';
import { liveAgentCountIn } from './liveAgentCountIn';
import { liveSessionIdsOf } from './liveSessionIdsOf';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

const AT = brandId<IsoDateTime>({ value: '2026-12-26T09:00:00.000Z' });
const PLAIN = brandId<AgentId>({ value: 'agent-plain' });
const ASKING = brandId<AgentId>({ value: 'agent-asking' });
const RELAY = brandId<SessionId>({ value: 'session-notify-relay' });
const TWO_WRITERS = {
  children: [
    { role: 'implementer', task: 'add the export', reason: 'code', mount: 'mount-ledger-core' },
    { role: 'docs', task: 'document the export', reason: 'docs', mount: 'mount-notify-relay' },
  ],
};

let useAppStore: StoryStore;
let world: RuntimeWorld;
let cancelled: Array<AgentId>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type AgentParams = {
  readonly agentId: AgentId;
};

const runningTurn = ({ agentId }: AgentParams): TurnState => ({
  kind: 'running',
  runId: brandId<ProviderRunId>({ value: `run-${agentId}` }),
  startedAt: AT,
});

const idle = ({ agentId }: AgentParams): void =>
  useAppStore.setState((state) => ({
    agentTurnState: { ...state.agentTurnState, [agentId]: { kind: 'idle', lastActivityAt: AT } },
    sessionPhaseRuns: {
      ...Object.fromEntries(
        Object.entries(state.sessionPhaseRuns).map(([sessionId, agents]) => [
          sessionId,
          agents.map((agent) =>
            agent.id === agentId ? { ...agent, status: 'stopped' as const } : agent,
          ),
        ]),
      ),
    },
  }));

const cancelTurnConfirmed: AppStore['cancelTurnConfirmed'] = async ({ agentId }) => {
  cancelled.push(agentId);
  idle({ agentId });
  const index = world.state.ports.childTurns.findIndex((turn) => turn.childAgentId === agentId);
  if (index !== -1) {
    await childTurnEnds({ world, index, text: '', overrides: { exit: 'cancelled' } });
  }
  const leadTurn = world.state.ports.autoTurns.at(-1);
  if (agentId === AUTO_SEED_ROOT && leadTurn !== undefined) {
    leadTurn.onEnded(
      endedTurn({
        runId: leadTurn.runId,
        deliveryId: leadTurn.deliveryId,
        generation: leadTurn.generation,
        assistantText: '',
        exit: 'cancelled',
      }),
    );
    await world.runtime.settled();
  }
  return { outcome: 'exited', exitedAt: AT };
};

const stopThroughTheRuntime = async (): Promise<'stopped' | 'stuck'> => {
  const cancelsBefore = world.state.ports.cancels.length;
  const outcome = await world.runtime.stop(world.treeId);
  for (const { agentId } of world.state.ports.cancels.slice(cancelsBefore)) {
    idle({ agentId });
  }
  return outcome.kind === 'stopping' ? 'stuck' : 'stopped';
};

const childrenOf = (): Promise<ReadonlyArray<AutoDelegation>> =>
  listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });

type SeedParams = {
  readonly isLeadAtWork: boolean;
};

const seed = async ({ isLeadAtWork }: SeedParams): Promise<void> => {
  const children = (await childrenOf()).map((delegation) => delegation.childAgentId);
  const live = [PLAIN, ...children, ...(isLeadAtWork ? [AUTO_SEED_ROOT] : [])];
  useAppStore.setState({
    sessions: [aSession({ id: AUTO_SEED_SESSION })],
    sessionPhaseRuns: {
      [AUTO_SEED_SESSION]: [
        anAgent({
          id: AUTO_SEED_ROOT,
          sessionId: AUTO_SEED_SESSION,
          kind: 'auto',
          status: isLeadAtWork ? 'running' : 'completed',
        }),
        ...[PLAIN, ...children].map((id) =>
          anAgent({
            id,
            sessionId: AUTO_SEED_SESSION,
            kind: 'implementer',
            status: 'running',
            ...(id !== PLAIN && { parentAgentId: AUTO_SEED_ROOT }),
          }),
        ),
      ],
    },
    agentTurnState: Object.fromEntries(live.map((agentId) => [agentId, runningTurn({ agentId })])),
    cancelTurnConfirmed,
  });
  await useAppStore.getState().loadAutoTrees({ sessionId: AUTO_SEED_SESSION });
};

const treeNow = async () =>
  getAutoTree({ db: world.state.world.db, treeId: world.treeId }).then((tree) => ({
    phase: tree?.phase,
    turns: world.state.ports.autoTurns.length,
  }));

beforeEach(async () => {
  await resetStoryStore();
  cancelled = [];
  world = await makeRuntimeWorld({ capUsd: 10, database: await openStorySqlite() });
  registerTreeStopPort({ port: stopThroughTheRuntime });
  await userSays({ world, id: 'outbox-user-1', text: 'ship the ledger export' });
  await autoDelegates({ world, spec: TWO_WRITERS });
  await autoTurnEnds({ world });
  expect(world.state.ports.childTurns).toHaveLength(2);
});

afterEach(() => {
  registerTreeStopPort({ port: null });
});

const env: ActionEnv = {
  getState: () => useAppStore.getState(),
  showToast: () => undefined,
  copyText: async () => undefined,
  origin: 'menu',
  anchorKey: null,
  viewing: null,
};

const LEAD_ROW: ObjectTarget = {
  kind: 'agent',
  sessionId: AUTO_SEED_SESSION,
  agentId: AUTO_SEED_ROOT,
};

const stopSession = (): Promise<void> =>
  stopAllWithResume({
    getState: useAppStore.getState,
    sessionId: AUTO_SEED_SESSION,
    showToast: () => undefined,
  });

type SentTurn = Parameters<AppStore['sendTurn']>[0];

const sendsThroughTheRuntime = (): Array<SentTurn> => {
  const sent: Array<SentTurn> = [];
  useAppStore.setState({
    sendTurn: async (input) => {
      sent.push(input);
      if (input.agentId === AUTO_SEED_ROOT) {
        await world.runtime.say({
          treeId: world.treeId,
          text: input.content,
          origin: 'operator',
        });
        await world.runtime.settled();
      }
      return { blockedOverBudget: false };
    },
  });
  return sent;
};

describe('stopping the agents of a session that has a Lead', () => {
  it('stops the Lead with its agents, so no paid turn starts by itself', async () => {
    await seed({ isLeadAtWork: false });

    await stopSession();
    await world.runtime.settled();

    expect(await treeNow()).toEqual({ phase: 'stopped', turns: 1 });
    expect(cancelled).toEqual([PLAIN]);
    expect((await childrenOf()).map(({ outcome }) => outcome)).toEqual(['stopped', 'stopped']);
  });

  it('counts every agent that stopped', async () => {
    await seed({ isLeadAtWork: false });

    await stopSession();

    expect(useAppStore.getState().undoStack).toHaveLength(1);
    const { stopAllRunningAgents } = await import('../../../features/session/stopAllRunningAgents');
    expect(
      await stopAllRunningAgents({
        getState: useAppStore.getState,
        sessionId: AUTO_SEED_SESSION,
      }),
    ).toEqual({ stopped: 0, stillRunning: 0, stoppedAgentIds: [] });
  });

  it('brings the stopped work back with one message to the Lead', async () => {
    await seed({ isLeadAtWork: false });
    const sent = sendsThroughTheRuntime();
    await stopSession();

    await useAppStore.getState().undoLastOperation();

    const toLead = sent.filter((turn) => turn.agentId === AUTO_SEED_ROOT);
    expect(toLead).toHaveLength(1);
    for (const delegation of await childrenOf()) {
      expect(toLead[0]?.content).toContain(delegation.id);
    }
    expect(sent.filter((turn) => turn.agentId === PLAIN)).toHaveLength(1);
    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(world.state.ports.autoTurns[1]?.text).toContain('add the export');
  });

  it('leaves a Lead alone that went on, and says so', async () => {
    await seed({ isLeadAtWork: false });
    const sent = sendsThroughTheRuntime();
    await stopSession();
    useAppStore.setState((state) => ({
      agentTurnState: {
        ...state.agentTurnState,
        [AUTO_SEED_ROOT]: runningTurn({ agentId: AUTO_SEED_ROOT }),
        [PLAIN]: runningTurn({ agentId: PLAIN }),
      },
    }));

    await useAppStore.getState().undoLastOperation({ id: useAppStore.getState().undoStack[0]?.id });

    expect(sent).toEqual([]);
    expect(useAppStore.getState().undoNotices.at(-1)?.toast.message).toBe(
      'It already went on, so there was nothing to continue.',
    );
  });

  it('says the Lead still runs when the runtime can not stop it', async () => {
    await seed({ isLeadAtWork: false });
    registerTreeStopPort({ port: async () => 'not_owner' });
    const { stopAllRunningAgents } = await import('../../../features/session/stopAllRunningAgents');

    const result = await stopAllRunningAgents({
      getState: useAppStore.getState,
      sessionId: AUTO_SEED_SESSION,
    });

    expect(result).toEqual({ stopped: 1, stillRunning: 2, stoppedAgentIds: [PLAIN] });
    expect(cancelled).toEqual([PLAIN]);
    expect(await treeNow()).toEqual({ phase: 'waiting', turns: 1 });
  });
});

describe('Stop run on the row of a Lead', () => {
  it('stops the whole run when only its agents work', async () => {
    await seed({ isLeadAtWork: false });
    const row = bindTarget({ state: useAppStore.getState(), target: LEAD_ROW });

    expect(row?.resolve().find(({ id }) => id === 'agent.stop')?.label).toBe('Stop run');
    await row?.run({ actionId: 'agent.stop', env });
    await world.runtime.settled();

    expect(await treeNow()).toEqual({ phase: 'stopped', turns: 1 });
    expect(cancelled).toEqual([]);
  });

  it('stops the whole run when the Lead answers while its agents work', async () => {
    await userSays({ world, id: 'outbox-user-2', text: 'also check the totals' });
    await seed({ isLeadAtWork: true });

    await bindTarget({ state: useAppStore.getState(), target: LEAD_ROW })?.run({
      actionId: 'agent.stop',
      env,
    });
    await world.runtime.settled();

    expect(await treeNow()).toEqual({ phase: 'stopped', turns: 2 });
    expect(world.state.ports.cancels).toHaveLength(3);
  });

  it('offers no stop once the run is stopped', async () => {
    await seed({ isLeadAtWork: false });
    await bindTarget({ state: useAppStore.getState(), target: LEAD_ROW })?.run({
      actionId: 'agent.stop',
      env,
    });

    const ids = bindTarget({ state: useAppStore.getState(), target: LEAD_ROW })
      ?.resolve()
      .map(({ id }) => id);

    expect(ids).not.toContain('agent.stop');
  });
});

describe('Stop 4 agents, for a Lead with its agents, a plain agent and one that waits', () => {
  const seedTwoSessions = async (): Promise<void> => {
    await seed({ isLeadAtWork: false });
    const { workspaceId } = useAppStore.getState().sessions[0] ?? aSession({});
    const relay = aSession({ id: RELAY, workspaceId });
    useAppStore.setState((state) => ({
      sessions: [...state.sessions, relay],
      sessionPhaseRuns: {
        ...state.sessionPhaseRuns,
        [RELAY]: [
          anAgent({ id: ASKING, sessionId: RELAY, kind: 'implementer', status: 'blocked' }),
        ],
      },
      agentTurnState: {
        ...state.agentTurnState,
        [ASKING]: {
          kind: 'blocked',
          runId: brandId<ProviderRunId>({ value: `run-${ASKING}` }),
          blockedAt: AT,
        },
      },
    }));
  };

  const liveIds = (): ReadonlyArray<SessionId> => {
    const state = useAppStore.getState();
    return liveSessionIdsOf({ state, workspaceId: state.sessions[0]?.workspaceId });
  };

  it('stops all of them, and no paid turn starts by itself', async () => {
    await seedTwoSessions();
    const sent = sendsThroughTheRuntime();
    const sessionIds = liveIds();

    expect(sessionIds).toEqual([AUTO_SEED_SESSION, RELAY]);
    expect(liveAgentCountIn({ state: useAppStore.getState(), sessionIds })).toBe(4);
    const result = await stopEverything({
      getState: useAppStore.getState,
      sessionIds,
      showToast: () => undefined,
    });
    await world.runtime.settled();

    expect(result).toEqual({ stopped: 4, stillRunning: 0 });
    expect(new Set(cancelled)).toEqual(new Set([PLAIN, ASKING]));
    expect(await treeNow()).toEqual({ phase: 'stopped', turns: 1 });
    expect((await childrenOf()).map(({ outcome }) => outcome)).toEqual(['stopped', 'stopped']);
    expect(sent).toEqual([]);
    expect(liveIds()).toEqual([]);
  });

  it('brings all of them back with one press, the agents of the Lead through the Lead', async () => {
    await seedTwoSessions();
    const sent = sendsThroughTheRuntime();
    await stopEverything({
      getState: useAppStore.getState,
      sessionIds: liveIds(),
      showToast: () => undefined,
    });

    await useAppStore.getState().undoLastOperation();

    expect(sent.map(({ agentId }) => agentId).sort()).toEqual(
      [AUTO_SEED_ROOT, PLAIN, ASKING].sort(),
    );
  });

  it('offers Stop the Lead when no agent works but the Lead could go on by itself', async () => {
    await seed({ isLeadAtWork: false });
    useAppStore.setState({ agentTurnState: {}, sessionPhaseRuns: { [AUTO_SEED_SESSION]: [] } });
    const said: Array<string> = [];
    const labelNow = () => {
      const state = useAppStore.getState();
      return stopWorkLabelOf({ state, workspaceId: state.sessions[0]?.workspaceId });
    };

    expect(liveIds()).toEqual([AUTO_SEED_SESSION]);
    expect(labelNow()).toBe('Stop the Lead');
    await stopEverything({
      getState: useAppStore.getState,
      sessionIds: liveIds(),
      showToast: ({ message }) => {
        said.push(message);
      },
    });

    expect(said).toEqual(['Stopped the Lead']);
    expect(await treeNow()).toEqual({ phase: 'stopped', turns: 1 });
    expect(labelNow()).toBeNull();
  });
});
