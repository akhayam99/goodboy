import { failureStandingOf } from '@goodboy/core/attention';
import type { AgentId, SessionId } from '@goodboy/types';
import type { AutoViewState } from '../../auto-view/state';
import { replacedDelegationsOf } from './replacedDelegationsOf';
import { sessionSettleOf, type SessionSettleState } from './sessionSettleOf';

export type EndedRunIdsState = Partial<SessionSettleState> &
  Partial<Pick<AutoViewState, 'autoTreeViews'>>;

type Params = {
  readonly state: EndedRunIdsState;
  readonly sessionId: SessionId;
};

type SettleParams = {
  readonly state: EndedRunIdsState;
};

const settleStateOf = ({ state }: SettleParams): SessionSettleState => ({
  sessionPhaseRuns: state.sessionPhaseRuns ?? {},
  mountGithub: state.mountGithub ?? {},
  mountRequests: state.mountRequests ?? {},
  sessionMounts: state.sessionMounts ?? {},
  sessionProjectMounts: state.sessionProjectMounts ?? {},
  mountPrLinks: state.mountPrLinks,
  sessionResolveThreads: state.sessionResolveThreads,
});

const NO_IDS: ReadonlyArray<AgentId> = [];

export const endedRunIdsOf = ({ state, sessionId }: Params): ReadonlyArray<AgentId> => {
  const agents = state.sessionPhaseRuns?.[sessionId] ?? [];
  if (!agents.some((agent) => agent.status === 'failed' || agent.status === 'stopped')) {
    return NO_IDS;
  }
  const standing = failureStandingOf({
    agents,
    delegations: replacedDelegationsOf({ views: state.autoTreeViews?.[sessionId] ?? [] }),
    settledAt: sessionSettleOf({ state: settleStateOf({ state }), sessionId }).settledAt,
  });
  return agents.filter((agent) => standing.endedAgentIds.has(agent.id)).map((agent) => agent.id);
};
