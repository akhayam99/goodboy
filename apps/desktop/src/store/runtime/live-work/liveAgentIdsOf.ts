import { brandId, type AgentId } from '@goodboy/types';
import {
  isTurnStateLive,
  isTurnStatePermissionBlocked,
} from '../../../features/session/agent-lifecycle';
import type { AppState } from '../../types';

export type LiveAgentIds = Readonly<{
  runningAgentIds: ReadonlyArray<AgentId>;
  blockedAgentIds: ReadonlyArray<AgentId>;
}>;

type Params = {
  readonly state: Pick<AppState, 'agentTurnState'>;
};

export const liveAgentIdsOf = ({ state }: Params): LiveAgentIds => {
  const runningAgentIds: AgentId[] = [];
  const blockedAgentIds: AgentId[] = [];
  for (const [agentId, turnState] of Object.entries(state.agentTurnState)) {
    if (isTurnStatePermissionBlocked({ turnState })) {
      blockedAgentIds.push(brandId<AgentId>({ value: agentId }));
      continue;
    }
    if (isTurnStateLive({ turnState })) {
      runningAgentIds.push(brandId<AgentId>({ value: agentId }));
    }
  }
  return { runningAgentIds, blockedAgentIds };
};
