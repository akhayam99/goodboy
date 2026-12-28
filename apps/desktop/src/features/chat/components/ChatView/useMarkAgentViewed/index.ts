import { useEffect, useMemo } from 'react';
import type { Agent, AgentId, Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { agentHasUnread } from '../../../../../store/slices/agents/agentHasUnread';
import { descendantAgentsOf } from '../../../../session/descendantAgentsOf';

type Params = {
  readonly sessionId: Session['id'];
  readonly agentId: AgentId | null;
  readonly agents: ReadonlyArray<Agent>;
  readonly isActive: boolean;
};

export const useMarkAgentViewed = ({ sessionId, agentId, agents, isActive }: Params): void => {
  const markAgentSeen = useAppStore((state) => state.markAgentSeen);
  const hasUnread = useMemo(
    () =>
      isActive &&
      agentId !== null &&
      [
        ...agents.filter((agent) => agent.id === agentId),
        ...descendantAgentsOf({ agents, rootId: agentId }),
      ].some((agent) => agentHasUnread(agent, false)),
    [agentId, agents, isActive],
  );

  useEffect(() => {
    if (hasUnread && agentId !== null) {
      void markAgentSeen(sessionId, agentId);
    }
  }, [agentId, hasUnread, markAgentSeen, sessionId]);
};
