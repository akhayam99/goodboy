import { useEffect, useMemo } from 'react';
import type { Agent, AgentId, Session } from '@goodboy/types';
import { isWindowInFront } from '../../../../../shared/lib/isWindowInFront';
import { useAppStore } from '../../../../../store';
import { descendantAgentsOf } from '../../../../session/descendantAgentsOf';

type Params = {
  readonly sessionId: Session['id'];
  readonly agentId: AgentId | null;
  readonly agents: ReadonlyArray<Agent>;
  readonly isActive: boolean;
};

export const useMarkAgentViewed = ({ sessionId, agentId, agents, isActive }: Params): void => {
  const markAgentSeen = useAppStore((state) => state.markAgentSeen);
  const finishKey = useMemo(
    () =>
      !isActive || agentId === null
        ? ''
        : [
            ...agents.filter((agent) => agent.id === agentId),
            ...descendantAgentsOf({ agents, rootId: agentId }),
          ]
            .filter((agent) => agent.lastFinishedAt != null)
            .map((agent) => `${agent.id} ${agent.lastFinishedAt}`)
            .join('\n'),
    [agentId, agents, isActive],
  );

  useEffect(() => {
    if (finishKey !== '' && agentId !== null && isWindowInFront()) {
      void markAgentSeen(sessionId, agentId);
    }
  }, [agentId, finishKey, markAgentSeen, sessionId]);
};
