import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { agentPlace } from '../../store/slices/navigation/place';
import { scrollToLeadTurn } from '../auto/chat/scrollToLeadTurn';

type Params = {
  readonly sessionId: SessionId;
  readonly leadAgentId: AgentId;
  readonly runId: string;
};

export const openLeadTurn = ({ sessionId, leadAgentId, runId }: Params): void => {
  useAppStore.getState().navigate({ to: agentPlace({ sessionId, agentId: leadAgentId }) });
  scrollToLeadTurn({ runId });
};
