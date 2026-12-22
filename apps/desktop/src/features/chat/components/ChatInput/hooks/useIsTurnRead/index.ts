import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { isTurnReadOf } from '../../isTurnReadOf';

type Params = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
};

export const useIsTurnRead = ({ sessionId, agentId }: Params): boolean => {
  const hasTurnState = useAppStore(
    (state) => agentId !== null && state.agentTurnState[agentId] !== undefined,
  );
  const hasRows = useAppStore((state) => state.sessionPhaseRuns[sessionId] !== undefined);
  const isLight = useAppStore((state) => state.lightAgentSessions[sessionId] === true);
  return isTurnReadOf({ hasAgent: agentId !== null, hasTurnState, hasRows, isLight });
};
