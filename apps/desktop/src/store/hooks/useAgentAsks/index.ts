import { useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { AgentId, OpenQuestion, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../index';
import { firstOfSameAsks } from '../../../features/permissions/firstOfSameAsks';
import { openPermissionAsksOf } from '../../../features/permissions/openPermissionAsksOf';
import type { ConversationPermissionAsk } from '../useConversationAsks';

type Params = {
  readonly sessionId: SessionId;
  readonly agentIds: ReadonlyArray<AgentId>;
};

export type AgentAsks = Readonly<{
  permissions: ReadonlyArray<ConversationPermissionAsk>;
  questions: ReadonlyArray<OpenQuestion>;
}>;

export const useAgentAsks = ({ sessionId, agentIds }: Params): AgentAsks => {
  const turns = useAppStore(
    useShallow((state) =>
      agentIds.map((id) => {
        const turn = state.agentTurnState[id];
        return turn?.kind === 'blocked' ? turn : null;
      }),
    ),
  );
  const transcripts = useAppStore(
    useShallow((state) =>
      agentIds.map((id, index) => (turns[index] == null ? null : state.transcripts[id])),
    ),
  );
  const questions = useAppStore(
    useShallow((state) =>
      (state.sessionOpenQuestions[sessionId] ?? EMPTY_ARRAY).filter(
        ({ status, createdByAgentId }) =>
          status === 'open' && createdByAgentId != null && agentIds.includes(createdByAgentId),
      ),
    ),
  );
  const loadAgentTranscript = useAppStore((state) => state.loadAgentTranscript);
  const unreadIds = useMemo(
    () => agentIds.filter((_, index) => transcripts[index] === undefined),
    [agentIds, transcripts],
  );
  useEffect(() => {
    for (const id of unreadIds) {
      void loadAgentTranscript(sessionId, id, { isSelecting: false });
    }
  }, [loadAgentTranscript, sessionId, unreadIds]);
  return useMemo(
    () => ({
      permissions: agentIds
        .flatMap((agentId, index) =>
          firstOfSameAsks({
            asks: openPermissionAsksOf({
              events: transcripts[index] ?? EMPTY_ARRAY,
              turnState: turns[index],
            }),
          }).map((item) => ({ agentId, item })),
        )
        .sort((first, second) => first.item.at.localeCompare(second.item.at)),
      questions,
    }),
    [agentIds, questions, transcripts, turns],
  );
};
