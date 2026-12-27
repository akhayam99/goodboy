import type { AutoDelegation } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { useAgentLive } from '../../../../auto/chat/hooks/useAgentLive';

type Props = {
  readonly sessionId: SessionId;
  readonly delegation: AutoDelegation;
};

export const RunAgentLive = ({ sessionId, delegation }: Props) => {
  const { phrase } = useAgentLive({
    sessionId,
    delegation,
    isRunning: true,
    hasOwnWords: false,
  });
  return phrase;
};
