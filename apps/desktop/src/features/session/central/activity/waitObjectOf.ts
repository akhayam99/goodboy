import type { AgentId, SessionId } from '@goodboy/types';
import type { ObjectTarget } from '../../../actions/types';
import type { WaitItem } from './waitRowsOf';

type ItemParams = {
  readonly item: WaitItem;
};

type Params = ItemParams & {
  readonly sessionId: SessionId;
};

const waitingAgentIdOf = ({ item }: ItemParams): AgentId | null => {
  if (item.kind === 'permission') {
    return item.permission.agentId;
  }
  if (item.kind === 'lead') {
    return item.wait.rootAgentId;
  }
  return item.kind === 'move' && item.card.source.kind === 'auto'
    ? item.card.source.target.agentId
    : null;
};

export const waitObjectOf = ({ sessionId, item }: Params): ObjectTarget => {
  const agentId = waitingAgentIdOf({ item });
  return agentId === null ? { kind: 'session', sessionId } : { kind: 'agent', sessionId, agentId };
};
