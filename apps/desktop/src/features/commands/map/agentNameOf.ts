import type { AgentId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly agentId: AgentId;
};

export const agentNameOf = ({ state, agentId }: Params): string | null => {
  const found = Object.values(state.sessionPhaseRuns)
    .flat()
    .find((agent) => agent.id === agentId);
  if (found !== undefined) {
    return found.name;
  }
  const isLead = Object.values(state.autoTreeViews ?? {}).some((views) =>
    (views ?? []).some((view) => view.tree.rootAgentId === agentId),
  );
  return isLead ? 'the Lead' : null;
};
