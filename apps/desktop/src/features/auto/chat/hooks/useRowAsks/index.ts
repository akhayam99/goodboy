import { useShallow } from 'zustand/react/shallow';
import type { AgentId, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { useAgentAsks, type AgentAsks } from '../../../../../store/hooks/useAgentAsks';
import { agentRunIdsOf } from '../../../../../shared/utils/agentRunIdsOf';

type Params = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly isAskOwner: boolean;
};

type RowAsks = Readonly<{
  asks: AgentAsks;
  isAsking: boolean;
  isHeld: boolean;
}>;

const NO_AGENTS: ReadonlyArray<AgentId> = [];

export const useRowAsks = ({ sessionId, agentId, isAskOwner }: Params): RowAsks => {
  const agentIds = useAppStore(
    useShallow((state) =>
      isAskOwner
        ? agentRunIdsOf({ agents: state.sessionPhaseRuns[sessionId] ?? EMPTY_ARRAY, agentId })
        : NO_AGENTS,
    ),
  );
  const asks = useAgentAsks({ sessionId, agentIds });
  const isHeld = asks.permissions.length > 0;
  return { asks, isAsking: isHeld || asks.questions.length > 0, isHeld };
};
