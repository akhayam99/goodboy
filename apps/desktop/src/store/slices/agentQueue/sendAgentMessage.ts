import type { SessionId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import { deliverQueuedTurn } from './deliverQueuedTurn';
import { MESSAGE_NOT_SAVED } from './messageNotSaved';
import { ownSends } from './ownSends';
import { readAgentQueue, writeAgentQueue } from './queueStore';
import type { AgentQueuedTurnInput, QueuedTurnDelivery } from './types';

type Params = Readonly<{
  sessionId: SessionId;
  turn: AgentQueuedTurnInput;
  isForced?: boolean;
}>;

const ELSEWHERE: QueuedTurnDelivery = { isDelivered: false, failure: null };

const NOT_SAVED: QueuedTurnDelivery = {
  isDelivered: false,
  failure: MESSAGE_NOT_SAVED,
  isUnwritten: true,
};

export const sendAgentMessage = ({ set, get }: SliceDeps) => {
  return async ({ sessionId, turn, isForced = false }: Params): Promise<QueuedTurnDelivery> => {
    const { agentId } = turn;
    ownSends.mark({ agentId });
    const isSaved = await get().enqueueAgentMessage({ turn, isDirect: true });
    if (!isSaved) {
      ownSends.drop({ agentId });
      writeAgentQueue({
        set,
        agentId,
        queue: readAgentQueue({ get, agentId }).filter((item) => item.id !== turn.id),
      });
      return NOT_SAVED;
    }
    const written = readAgentQueue({ get, agentId }).find((item) => item.id === turn.id);
    if (written === undefined || written.status !== 'sending') {
      ownSends.drop({ agentId });
      return ELSEWHERE;
    }
    const delivery = await deliverQueuedTurn({ set, get, sessionId, turn: written, isForced });
    if (!delivery.isDelivered || delivery.isQueued === true) {
      ownSends.drop({ agentId });
    }
    return delivery;
  };
};
