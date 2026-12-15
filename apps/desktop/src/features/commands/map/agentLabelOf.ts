import type { AgentId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { agentNameOf } from './agentNameOf';

type Params = {
  readonly state: AppStore;
  readonly agentId: AgentId;
};

export const agentLabelOf = ({ state, agentId }: Params): string =>
  agentNameOf({ state, agentId }) ?? 'an agent';
