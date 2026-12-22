import type { AgentId, Session, SessionId } from '@goodboy/types';
import {
  isTurnStateLive,
  isTurnStatePermissionBlocked,
} from '../../../features/session/agent-lifecycle';
import type { AppState } from '../../types';
import type { AutoViewState } from '../../slices/auto-view/state';
import { sessionRunStatesOf } from './sessionRunStatesOf';

export type LiveWorkState = Pick<AppState, 'sessions' | 'sessionPhaseRuns' | 'agentTurnState'> &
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
  >;
  readonly session: Session;
};

type LiveWorkParams = {
  readonly state: LiveWorkState;
};

const isStoredRunning = ({ session }: Pick<SessionParams, 'session'>): boolean =>
  session.state.kind === 'running' || session.state.kind === 'starting';

export const liveWorkOfSession = ({ state, session }: SessionParams): SessionLiveWork => {
  const runs = state.sessionPhaseRuns[session.id];
  if (runs === undefined) {
    return { isRunning: isStoredRunning({ session }), isBlocked: false };
  }
  return {
    isRunning: sessionRunStatesOf({ state, sessionId: session.id }).some(
      (entry) => entry.run === 'running',
    ),
    isBlocked: runs.some((run) =>
      isTurnStatePermissionBlocked({ turnState: state.agentTurnState[run.id] }),
    ),
  };
};

export const selectLiveWork = ({ state }: LiveWorkParams): LiveWork => {
  const runningAgentIds: AgentId[] = [];
  const blockedAgentIds: AgentId[] = [];
  for (const [agentId, turnState] of Object.entries(state.agentTurnState)) {
    if (isTurnStatePermissionBlocked({ turnState })) {
      blockedAgentIds.push(agentId as AgentId);
      continue;
    }
    if (isTurnStateLive({ turnState })) {
      runningAgentIds.push(agentId as AgentId);
    }
  }
  const liveSessionIds: SessionId[] = [];
  for (const session of state.sessions) {
    const live = liveWorkOfSession({ state, session });
    if (live.isRunning || live.isBlocked) {
      liveSessionIds.push(session.id as SessionId);
    }
  }
  return { runningAgentIds, blockedAgentIds, liveSessionIds };
};
