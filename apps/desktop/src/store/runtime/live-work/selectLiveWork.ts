import { brandId, type AgentId, type Session, type SessionId } from '@goodboy/types';
import {
  isTurnStateLive,
  isTurnStatePermissionBlocked,
} from '../../../features/session/agent-lifecycle';
import type { AppState } from '../../types';
import type { AutoViewState } from '../../slices/auto-view/state';
import {
  endedRunIdsOf,
  type EndedRunIdsState,
} from '../../slices/session-view/settle/endedRunIdsOf';
import { cachedSessionRunStatesOf } from './cachedSessionRunStatesOf';
import { sessionRunStatesOf, type AgentRunState } from './sessionRunStatesOf';

export type LiveWorkState = Pick<AppState, 'sessions' | 'sessionPhaseRuns' | 'agentTurnState'> &
  EndedRunIdsState &
  Partial<Pick<AppState, 'sessionOpenQuestions'> & Pick<AutoViewState, 'autoTreeViews'>>;

export type SessionLiveWork = Readonly<{
  isRunning: boolean;
  isBlocked: boolean;
}>;

export type LiveWork = Readonly<{
  runningAgentIds: ReadonlyArray<AgentId>;
  blockedAgentIds: ReadonlyArray<AgentId>;
  liveSessionIds: ReadonlyArray<SessionId>;
}>;

type SessionParams = {
  readonly state: Pick<
    LiveWorkState,
    'sessionPhaseRuns' | 'agentTurnState' | 'autoTreeViews' | 'sessionOpenQuestions'
  > &
    EndedRunIdsState;
  readonly session: Session;
};

type FromParams = SessionParams & {
  readonly runStates: ReadonlyArray<AgentRunState>;
};

type LiveWorkParams = {
  readonly state: LiveWorkState;
};

const isStoredRunning = ({ session }: Pick<SessionParams, 'session'>): boolean =>
  session.state.kind === 'running' || session.state.kind === 'starting';

const liveWorkFrom = ({ state, session, runStates }: FromParams): SessionLiveWork => {
  const runs = state.sessionPhaseRuns[session.id];
  if (runs === undefined) {
    return { isRunning: isStoredRunning({ session }), isBlocked: false };
  }
  return {
    isRunning: runStates.some((entry) => entry.run === 'running'),
    isBlocked: runs.some((run) =>
      isTurnStatePermissionBlocked({ turnState: state.agentTurnState[run.id] }),
    ),
  };
};

export const liveWorkOfSession = ({ state, session }: SessionParams): SessionLiveWork =>
  liveWorkFrom({
    state,
    session,
    runStates: sessionRunStatesOf({
      state,
      sessionId: session.id,
      endedAgentIds: new Set(endedRunIdsOf({ state, sessionId: session.id })),
    }),
  });

export const selectLiveWork = ({ state }: LiveWorkParams): LiveWork => {
  const runningAgentIds: AgentId[] = [];
  const blockedAgentIds: AgentId[] = [];
  for (const [agentId, turnState] of Object.entries(state.agentTurnState)) {
    if (isTurnStatePermissionBlocked({ turnState })) {
      blockedAgentIds.push(brandId<AgentId>({ value: agentId }));
      continue;
    }
    if (isTurnStateLive({ turnState })) {
      runningAgentIds.push(brandId<AgentId>({ value: agentId }));
    }
  }
  const liveSessionIds: SessionId[] = [];
  for (const session of state.sessions) {
    const live = liveWorkFrom({
      state,
      session,
      runStates: cachedSessionRunStatesOf({ state, sessionId: session.id }),
    });
    if (live.isRunning || live.isBlocked) {
      liveSessionIds.push(session.id);
    }
  }
  return { runningAgentIds, blockedAgentIds, liveSessionIds };
};
