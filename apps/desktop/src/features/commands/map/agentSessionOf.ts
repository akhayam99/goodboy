import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly agentId: AgentId;
};

export const agentSessionOf = ({ state, agentId }: Params): SessionId | null => {
  const fromRuns = Object.entries(state.sessionPhaseRuns).find(([, agents]) =>
    agents.some((agent) => agent.id === agentId),
  );
  if (fromRuns !== undefined) {
    return brandId<SessionId>({ value: fromRuns[0] });
  }
  const fromTrees = Object.entries(state.autoTreeViews ?? {}).find(([, views]) =>
    (views ?? []).some(
      (view) =>
        view.tree.rootAgentId === agentId ||
        view.delegations.some((delegation) => delegation.childAgentId === agentId),
    ),
  );
  return fromTrees === undefined ? null : brandId<SessionId>({ value: fromTrees[0] });
};
