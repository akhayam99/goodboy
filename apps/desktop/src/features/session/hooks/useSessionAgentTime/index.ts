import type { Agent, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { useNow } from '../../../../shared/hooks/useNow';
import { sessionAgentTimeOf } from '../../sessionAgentTimeOf';

type Params = {
  readonly sessionId: SessionId;
};

const CLOCK_MS = 30_000;

const NO_AGENTS: ReadonlyArray<Agent> = [];

export const useSessionAgentTime = ({ sessionId }: Params): number => {
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? NO_AGENTS);
  const isTicking = agents.some(
    (agent) => agent.startedAt !== undefined && agent.completedAt === undefined,
  );
  const now = useNow(CLOCK_MS, isTicking);
  return sessionAgentTimeOf({ agents, now });
};
