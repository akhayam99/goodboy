import {
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type TurnState,
} from '@goodboy/types';
import { listAgentsForSessions } from '@goodboy/db';
import { sessionById } from '../../../slices/sessions/sessionIndex';
import { tauriDatabase } from '../../../../shared/lib/db';
import { cancelTurn, isTurnStreamActive } from '../../../../features/chat/turn';
import {
  readBackendRunIds,
  reconcileLoadedAgent,
  type ReconciledAgent,
} from '../../../slices/sessions/reconcileSessionRuns';
import { writeOwnedSessionState } from '../../../slices/turn/runOwnership/writeOwnedSessionState';
import type { AppState } from '../../../types';
import { isTurnSettling, markTurnRunLive } from '../../../slices/turn/turnSettled';
import { runsUnderFinishedRowsOf } from './runsUnderFinishedRowsOf';

type WatchedState = Pick<AppState, 'sessions' | 'sessionPhaseRuns' | 'agentTurnState'>;

type Params = {
  readonly get: () => WatchedState;
  readonly set: (update: (state: WatchedState) => Partial<WatchedState>) => void;
  readonly previous: ReadonlySet<ProviderRunId>;
};

type SettledParams = {
  readonly get: Params['get'];
  readonly set: Params['set'];
  readonly liveRunIds: ReadonlySet<string>;
};

type Settled = Readonly<{
  before: Agent;
  after: ReconciledAgent;
}>;

type CandidatesParams = {
  readonly state: WatchedState;
  readonly liveRunIds: ReadonlySet<string>;
};

type WatchedParams = {
  readonly state: WatchedState;
  readonly agent: Agent;
};

type IdleSessionParams = {
  readonly state: WatchedState;
  readonly settled: Settled;
};

type StaleParams = {
  readonly set: Params['set'];
  readonly liveRunIds: ReadonlySet<string>;
};

const nowIso = (): IsoDateTime => brandId<IsoDateTime>({ value: new Date().toISOString() });

const ghostCandidatesOf = ({ state, liveRunIds }: CandidatesParams) => {
  const nowMs = Date.now();
  return Object.values(state.sessionPhaseRuns)
    .flat()
    .filter(
      (agent) =>
        agent.status === 'running' &&
        (agent.runId == null || !liveRunIds.has(agent.runId)) &&
        !isTurnSettling({ agentId: agent.id, nowMs }),
    );
};

const clearLiveTurnClocks = ({ state, liveRunIds }: CandidatesParams): void => {
  for (const agent of Object.values(state.sessionPhaseRuns).flat()) {
    if (agent.runId != null && liveRunIds.has(agent.runId)) {
      markTurnRunLive({ agentId: agent.id });
    }
  }
};

const isStillWatched = ({ state, agent }: WatchedParams): boolean =>
  state.sessionPhaseRuns[agent.sessionId]?.some(
    (row) => row.id === agent.id && row.status === 'running' && row.runId === agent.runId,
  ) === true;

const writeIdleSession = async ({ state, settled }: IdleSessionParams) => {
  const { before, after } = settled;
  const session = sessionById(state.sessions, before.sessionId);
  if (
    session === undefined ||
    session.state.kind !== 'running' ||
    session.state.runId !== before.runId ||
    before.runId == null
  ) {
    return null;
  }
  const at = after.agent.stoppedAt ?? nowIso();
  const idle: TurnState = { kind: 'idle', lastActivityAt: at };
  await writeOwnedSessionState({
    sessionId: session.id,
    agentId: before.id,
    runId: before.runId,
    state: idle,
    updatedAt: at,
  });
  return { sessionId: session.id, idle, at };
};

type ElsewhereParams = {
  readonly agent: Agent;
};

const settledElsewhere = async ({ agent }: ElsewhereParams): Promise<ReconciledAgent | null> => {
  const rows = await listAgentsForSessions(tauriDatabase, [agent.sessionId]).catch(
    (error: unknown) => {
      console.error('read the agent row failed', error);
      return null;
    },
  );
  const row = rows?.get(agent.sessionId)?.find((candidate) => candidate.id === agent.id);
  return row === undefined || row.status === 'running' ? null : { agent: row, waiting: null };
};

type CheckParams = {
  readonly agent: Agent;
  readonly liveRunIds: ReadonlySet<string>;
};

const storedRowOf = async ({ agent }: ElsewhereParams): Promise<Agent | null> => {
  const rows = await listAgentsForSessions(tauriDatabase, [agent.sessionId]);
  return rows.get(agent.sessionId)?.find((candidate) => candidate.id === agent.id) ?? null;
};

const checkedGhostOf = async ({ agent, liveRunIds }: CheckParams): Promise<Settled | null> => {
  if (agent.runId != null) {
    return { before: agent, after: await reconcileLoadedAgent({ agent, liveRunIds }) };
  }
  const stored = await storedRowOf({ agent });
  if (stored === null || stored.status !== 'running') {
    return stored === null ? null : { before: agent, after: { agent: stored, waiting: null } };
  }
  if (stored.runId == null || liveRunIds.has(stored.runId)) {
    return null;
  }
  const after = await reconcileLoadedAgent({ agent: stored, liveRunIds });
  return after.agent.status === 'running' && after.waiting === null
    ? null
    : { before: agent, after };
};

type NewTurnParams = {
  readonly settled: Settled;
};

const newTurnOf = ({ settled }: NewTurnParams): TurnState | null => {
  const { agent } = settled.after;
  return agent.status === 'running' && agent.runId != null && agent.runId !== settled.before.runId
    ? { kind: 'running', runId: agent.runId, startedAt: agent.startedAt ?? nowIso() }
    : null;
};

const settleGhosts = async ({ get, set, liveRunIds }: SettledParams): Promise<void> => {
  const candidates = ghostCandidatesOf({ state: get(), liveRunIds });
  const settled = await Promise.all(
    candidates.map(async (agent): Promise<Settled | null> => {
      try {
        return await checkedGhostOf({ agent, liveRunIds });
      } catch (error) {
        console.error('check the running agent failed', error);
        return null;
      }
    }),
  );
  for (const entry of settled) {
    if (entry === null) {
      continue;
    }
    const { before } = entry;
    const isWon = entry.after.agent.status !== 'running';
    const newTurn = newTurnOf({ settled: entry });
    const after =
      isWon || newTurn !== null || entry.after.waiting !== null
        ? entry.after
        : await settledElsewhere({ agent: before });
    if (after === null) {
      continue;
    }
    const idleSession = isWon
      ? await writeIdleSession({ state: get(), settled: entry }).catch((error: unknown) => {
          console.error('settle the session of a stopped agent failed', error);
          return null;
        })
      : null;
    set((state) => {
      if (!isStillWatched({ state, agent: before })) {
        return {};
      }
      const turn: TurnState = after.waiting ??
        newTurn ?? {
          kind: 'idle',
          lastActivityAt: after.agent.stoppedAt ?? nowIso(),
        };
      return {
        sessionPhaseRuns: {
          ...state.sessionPhaseRuns,
          [before.sessionId]: (state.sessionPhaseRuns[before.sessionId] ?? []).map((row) =>
            row.id === before.id ? after.agent : row,
          ),
        },
        agentTurnState: { ...state.agentTurnState, [before.id]: turn },
        ...(idleSession === null
          ? {}
          : {
              sessions: state.sessions.map((session) =>
                session.id === idleSession.sessionId
                  ? { ...session, state: idleSession.idle, updatedAt: idleSession.at }
                  : session,
              ),
            }),
      };
    });
  }
};

const idleStaleTurns = ({ set, liveRunIds }: StaleParams): void => {
  const nowMs = Date.now();
  set((state) => {
    const next: Record<string, TurnState> = {};
    for (const [agentId, turnState] of Object.entries(state.agentTurnState)) {
      if (turnState.kind !== 'running' || liveRunIds.has(turnState.runId)) {
        continue;
      }
      if (
        isTurnStreamActive({ runId: turnState.runId }) ||
        isTurnSettling({ agentId: brandId<AgentId>({ value: agentId }), nowMs })
      ) {
        continue;
      }
      const agent = Object.values(state.sessionPhaseRuns)
        .flat()
        .find((row) => row.id === agentId);
      if (agent === undefined || agent.status === 'running') {
        continue;
      }
      next[agentId] = { kind: 'idle', lastActivityAt: nowIso() };
    }
    return Object.keys(next).length === 0
      ? {}
      : { agentTurnState: { ...state.agentTurnState, ...next } };
  });
};

export const sweepLiveRuns = async ({
  get,
  set,
  previous,
}: Params): Promise<ReadonlySet<ProviderRunId>> => {
  const backendRunIds = await readBackendRunIds();
  if (backendRunIds === null) {
    return previous;
  }
  const liveRunIds = new Set(backendRunIds);
  clearLiveTurnClocks({ state: get(), liveRunIds });
  await settleGhosts({ get, set, liveRunIds });
  idleStaleTurns({ set, liveRunIds });
  const underFinished = runsUnderFinishedRowsOf({ state: get(), liveRunIds });
  for (const runId of underFinished) {
    if (previous.has(runId)) {
      await cancelTurn(runId).catch((error: unknown) => {
        console.error('cancel the run under a finished row failed', error);
      });
    }
  }
  return new Set(underFinished.filter((runId) => !previous.has(runId)));
};
