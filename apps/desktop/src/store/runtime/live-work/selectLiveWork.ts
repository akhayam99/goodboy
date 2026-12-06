import type { AgentId, Session, SessionId } from '@goodboy/types';
import {
  isTurnStateLive,
  isTurnStatePermissionBlocked,
} from '../../../features/session/agent-lifecycle';
import type { AppState } from '../../types';
import { runningAgentCountOf } from './runningAgentCountOf';

export type LiveWorkState = Pick<AppState, 'sessions' | 'sessionPhaseRuns' | 'agentTurnState'>;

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
  readonly state: Pick<LiveWorkState, 'sessionPhaseRuns' | 'agentTurnState'>;
  readonly session: Session;
};

type LiveWorkParams = {
  readonly state: LiveWorkState;
};

export const liveWorkOfSession = ({ state, session }: SessionParams): SessionLiveWork => {
  const runs = state.sessionPhaseRuns[session.id] ?? [];
  return {
    isRunning:
      session.state.kind === 'running' ||
      session.state.kind === 'starting' ||
      runningAgentCountOf({ state, sessionId: session.id }) > 0,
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
