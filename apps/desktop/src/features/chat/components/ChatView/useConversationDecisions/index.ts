import { useMemo } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import type { TranscriptInsertion } from '../../../../../shared/types/transcriptInsertion';
import type { ConversationDecision } from '../../../../decisions/conversationDecision';
import type { DecisionDesk } from '../../../../decisions/decisionDesk';
import { deskKeyOf } from '../../../../decisions/deskKeyOf';
import type { DecisionList } from '../../../../decisions/decisionListContext';
import {
  useDecisionDesk,
  useDecisionRows,
  useKeysGivenBack,
} from '../../../../decisions/decisionSurfaces';
import { useAskDecisions } from '../useAskDecisions';

type Params = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly isAskInChat: boolean;
  readonly given: ReadonlyArray<ConversationDecision>;
  readonly insertions: ReadonlyArray<TranscriptInsertion> | undefined;
};

type Result = Readonly<{
  desk: DecisionDesk;
  list: DecisionList;
  decisionIds: ReadonlySet<string>;
  insertions: ReadonlyArray<TranscriptInsertion> | undefined;
}>;

export const useConversationDecisions = ({
  sessionId,
  agentId,
  isAskInChat,
  given,
  insertions,
}: Params): Result => {
  const desk = useDecisionDesk({ scope: sessionId });
  const decisions = useAskDecisions({ sessionId, agentId, isAskInChat, given });
  const decisionIds = useMemo(() => new Set(decisions.map((decision) => decision.id)), [decisions]);
  const wantedId = useAppStore(({ openQuestionScrollTarget: target }) =>
    target === null || target.agentId !== agentId ? null : `question:${target.questionId}`,
  );
  const rows = useDecisionRows({ desk, decisions, wantedId });
  const { openId } = rows.list;
  useKeysGivenBack({
    canHear: ({ event }) =>
      openId?.startsWith('question:') === true &&
      !event.repeat &&
      desk.canHear(deskKeyOf({ event })),
    onKeyDown: ({ event }) => {
      if (desk.press(deskKeyOf({ event }))) {
        event.preventDefault();
      }
    },
  });
  const shown = useMemo(
    () => (rows.insertions.length === 0 ? insertions : [...(insertions ?? []), ...rows.insertions]),
    [insertions, rows.insertions],
  );
  return { desk, list: rows.list, decisionIds, insertions: shown };
};
