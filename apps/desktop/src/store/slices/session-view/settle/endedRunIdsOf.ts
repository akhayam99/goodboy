import { failureStandingOf } from '@goodboy/core/attention';
import type { AgentId, SessionId } from '@goodboy/types';
import type { AutoViewState } from '../../auto-view/state';
import { replacedDelegationsOf } from './replacedDelegationsOf';
import { sessionSettleOf, type SessionSettleState } from './sessionSettleOf';

type Params = {
  readonly state: SessionSettleState & Partial<Pick<AutoViewState, 'autoTreeViews'>>;
  readonly sessionId: SessionId;
};

const NO_IDS: ReadonlyArray<AgentId> = [];

export const endedRunIdsOf = ({ state, sessionId }: Params): ReadonlyArray<AgentId> => {
  const agents = state.sessionPhaseRuns[sessionId] ?? [];
  if (!agents.some((agent) => agent.status === 'failed' || agent.status === 'stopped')) {
    return NO_IDS;
  }
  const standing = failureStandingOf({
    agents,
    delegations: replacedDelegationsOf({ views: state.autoTreeViews?.[sessionId] ?? [] }),
    settledAt: sessionSettleOf({ state, sessionId }).settledAt,
  });
  return agents.filter((agent) => standing.endedAgentIds.has(agent.id)).map((agent) => agent.id);
};
