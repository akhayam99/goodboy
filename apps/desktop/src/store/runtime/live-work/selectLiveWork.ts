import type { AgentId, Session, SessionId } from '@goodboy/types';
import {
  isTurnStateLive,
  isTurnStatePermissionBlocked,
} from '../../../features/session/agent-lifecycle';
import { autoTreeWordOf } from '../../../features/auto/autoTreeWordOf';
import { liveAutoViewsOf } from '../../../features/auto/liveAutoViewsOf';
import type { AppState } from '../../types';
import type { AutoViewState } from '../../slices/auto-view/state';
import { runningAgentCountOf } from './runningAgentCountOf';

export type LiveWorkState = Pick<AppState, 'sessions' | 'sessionPhaseRuns' | 'agentTurnState'> &
  Partial<Pick<AutoViewState, 'autoTreeViews'>>;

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
  readonly state: Pick<LiveWorkState, 'sessionPhaseRuns' | 'agentTurnState' | 'autoTreeViews'>;
  readonly session: Session;
};

type LiveWorkParams = {
  readonly state: LiveWorkState;
};

const hasLiveLeadOf = ({ state, session }: SessionParams): boolean => {
  const views = liveAutoViewsOf({
    views: state.autoTreeViews?.[session.id] ?? [],
    agents: state.sessionPhaseRuns[session.id] ?? [],
  });
  return views.some(
    (view) =>
      autoTreeWordOf({ view, rootTurn: state.agentTurnState[view.tree.rootAgentId] ?? null })
        .isLive,
  );
};

export const liveWorkOfSession = ({ state, session }: SessionParams): SessionLiveWork => {
  const runs = state.sessionPhaseRuns[session.id] ?? [];
  return {
    isRunning:
      session.state.kind === 'running' ||
      session.state.kind === 'starting' ||
      runningAgentCountOf({ state, sessionId: session.id }) > 0 ||
      hasLiveLeadOf({ state, session }),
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
