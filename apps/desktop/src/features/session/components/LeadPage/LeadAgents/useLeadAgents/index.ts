import { useMemo } from 'react';
import type { Agent, AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { descendantAgentsOf } from '../../../../descendantAgentsOf';

type Params = {
  readonly sessionId: SessionId;
  readonly rootAgentId: AgentId;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];

export const useLeadAgents = ({ sessionId, rootAgentId }: Params): ReadonlyArray<Agent> => {
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? NO_AGENTS);
  return useMemo(() => descendantAgentsOf({ agents, rootId: rootAgentId }), [agents, rootAgentId]);
};
