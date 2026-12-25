import { useMemo } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import { useConversationAsks } from '../../../../../store/hooks/useConversationAsks';
import type { ConversationDecision } from '../../../../decisions/conversationDecision';
import { PermissionRequestCard } from '../../../../permissions/permissionSurfaces';
import { OpenQuestionRow } from '../OpenQuestionRow';

type Params = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly isAskInChat: boolean;
  readonly given: ReadonlyArray<ConversationDecision>;
};

const NO_DECISIONS: ReadonlyArray<ConversationDecision> = [];

export const useAskDecisions = ({
  sessionId,
  agentId,
  isAskInChat,
  given,
}: Params): ReadonlyArray<ConversationDecision> => {
  const { permissions, questions } = useConversationAsks({ sessionId, agentId });
  return useMemo(() => {
    if (!isAskInChat) {
      return NO_DECISIONS;
    }
    return [
      ...given,
      ...permissions.map((ask) => ({
        id: `permission:${ask.item.toolUseId}`,
        askedAtMs: Date.parse(ask.item.at),
        isBlocking: false,
        node: (
          <PermissionRequestCard
            key={ask.item.toolUseId}
            item={ask.item}
            sessionId={sessionId}
            agentId={ask.agentId}
            isDocked
            isOtherAgent={ask.agentId !== agentId}
          />
        ),
      })),
      ...questions.map((question) => ({
        id: `question:${question.id}`,
        askedAtMs: Date.parse(question.createdAt),
        isBlocking: false,
        node: <OpenQuestionRow question={question} sessionId={sessionId} isDocked />,
      })),
    ];
  }, [agentId, given, isAskInChat, permissions, questions, sessionId]);
};
