import { useEffect } from 'react';
import type { AgentId, IsoDateTime, Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';

type Params = {
  readonly sessionId: Session['id'];
  readonly agentId: AgentId | null;
  readonly isActive: boolean;
  readonly lastFinishedAt: IsoDateTime | null;
  readonly lastViewedAt: IsoDateTime | null;
};

export const useMarkAgentViewed = ({
  sessionId,
  agentId,
  isActive,
  lastFinishedAt,
  lastViewedAt,
}: Params): void => {
  const markAgentViewed = useAppStore((s) => s.markAgentViewed);

  useEffect(() => {
    if (!isActive || agentId === null || lastFinishedAt === null) {
      return;
    }
    if (lastViewedAt !== null && lastViewedAt >= lastFinishedAt) {
      return;
    }
    void markAgentViewed(sessionId, agentId);
  }, [isActive, agentId, lastFinishedAt, lastViewedAt, markAgentViewed, sessionId]);
};
