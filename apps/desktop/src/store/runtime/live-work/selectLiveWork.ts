import type { Session, SessionId, TurnState } from '@goodboy/types';
import { isTurnStatePermissionBlocked } from '../../../features/session/agent-lifecycle';
import type { AppState } from '../../types';
import type { AutoViewState } from '../../slices/auto-view/state';
import {
  endedRunIdsOf,
  type EndedRunIdsState,
} from '../../slices/session-view/settle/endedRunIdsOf';
import { cachedSessionRunStatesOf } from './cachedSessionRunStatesOf';
import { liveAgentIdsOf, type LiveAgentIds } from './liveAgentIdsOf';
import { sessionRunStatesOf, type AgentRunState } from './sessionRunStatesOf';

export type LiveWorkState = Pick<AppState, 'sessions' | 'sessionPhaseRuns' | 'agentTurnState'> &
  EndedRunIdsState &
  Partial<Pick<AppState, 'sessionOpenQuestions'> & Pick<AutoViewState, 'autoTreeViews'>>;

export type SessionLiveWork = Readonly<{
  isRunning: boolean;
  isBlocked: boolean;
  runningCount: number;
}>;

export type LiveWork = LiveAgentIds & Readonly<{ liveSessionIds: ReadonlyArray<SessionId> }>;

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

type TurnParams = {
  readonly turn: TurnState | undefined;
};

const isTurnLiveOf = ({ turn }: TurnParams): boolean =>
  turn?.kind === 'running' || turn?.kind === 'starting';

const isStoredRunning = ({ session }: Pick<SessionParams, 'session'>): boolean =>
  session.state.kind === 'running' || session.state.kind === 'starting';

const liveWorkFrom = ({ state, session, runStates }: FromParams): SessionLiveWork => {
  const runs = state.sessionPhaseRuns[session.id];
  if (runs === undefined) {
    return { isRunning: isStoredRunning({ session }), isBlocked: false, runningCount: 0 };
  }
  const runningCount = runStates.filter(
    (entry) =>
      entry.run === 'running' || isTurnLiveOf({ turn: state.agentTurnState[entry.agentId] }),
  ).length;
  return {
    runningCount,
    isRunning: runningCount > 0,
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
  const { runningAgentIds, blockedAgentIds } = liveAgentIdsOf({ state });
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
