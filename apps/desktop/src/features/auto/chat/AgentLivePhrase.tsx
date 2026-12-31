import type { AutoDelegation } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { useAgentLive } from './hooks/useAgentLive';

type Props = {
  readonly sessionId: SessionId;
  readonly delegation: AutoDelegation;
};

export const AgentLivePhrase = ({ sessionId, delegation }: Props) => {
  const { phrase } = useAgentLive({
    sessionId,
    delegation,
    isRunning: true,
    hasOwnWords: false,
    hasSteps: false,
  });
  return phrase;
};
