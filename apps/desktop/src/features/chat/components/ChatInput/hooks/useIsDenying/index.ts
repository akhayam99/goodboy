import type { AgentId, SessionId } from '@goodboy/types';
import { useConversationAsks } from '../../../../../../store/hooks/useConversationAsks';

type Params = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly isRunning: boolean;
};

export const useIsDenying = ({ sessionId, agentId, isRunning }: Params): boolean => {
  const { permissions } = useConversationAsks({ sessionId, agentId });
  return !isRunning && permissions.some((ask) => ask.agentId === agentId);
};
