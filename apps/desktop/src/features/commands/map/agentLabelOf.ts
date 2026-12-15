import type { AgentId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly agentId: AgentId;
};

export const agentLabelOf = ({ state, agentId }: Params): string => {
  const found = Object.values(state.sessionPhaseRuns)
    .flat()
    .find((agent) => agent.id === agentId);
  return found?.name ?? agentId;
};
