import { useShallow } from 'zustand/react/shallow';
import type { AgentId, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { agentRunIdsOf } from '../../agentRunIdsOf';

type Params = {
  readonly sessionId: SessionId;
  readonly agentIds: ReadonlyArray<AgentId>;
};

export const useAskingAgentIds = ({ sessionId, agentIds }: Params): ReadonlyArray<AgentId> =>
  useAppStore(
    useShallow((state) => {
      const agents = state.sessionPhaseRuns[sessionId] ?? EMPTY_ARRAY;
      const askerIds = new Set(
        (state.sessionOpenQuestions[sessionId] ?? EMPTY_ARRAY).flatMap((question) =>
          question.status === 'open' ? (question.createdByAgentId ?? []) : [],
        ),
      );
      return agentIds.filter((agentId) =>
        agentRunIdsOf({ agents, agentId }).some(
          (id) => askerIds.has(id) || state.agentTurnState[id]?.kind === 'blocked',
        ),
      );
    }),
  );
