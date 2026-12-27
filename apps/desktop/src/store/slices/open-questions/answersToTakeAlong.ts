import type { AgentId, OpenQuestion, SessionId } from '@goodboy/types';
import { answerDraft } from '../../../features/context/answerDraft';
import { claimAnswers, type ClaimedAnswers } from './claimAnswers';
import { undeliveredOf } from './undeliveredOf';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly question: OpenQuestion;
};

export const answersToTakeAlong = async ({
  get,
  sessionId,
  agentId,
  question,
}: Params): Promise<ClaimedAnswers | null> => {
  const othersOpen = (): ReadonlyArray<OpenQuestion> =>
    (get().sessionOpenQuestions[sessionId] ?? []).filter(
      (other) => other.createdByAgentId === agentId && other.id !== question.id,
    );
  const isGiven = ({ id }: OpenQuestion): boolean =>
    answerDraft.isStaged({ questionId: id }) ||
    get().heldAnswers.some((held) => held.questionId === id);
  const others = othersOpen();
  if (others.length > 0) {
    if (!others.every(isGiven)) {
      return null;
    }
    get().holdStagedAnswers({ sessionId, question });
    await get().settleHeldAnswers();
    if (othersOpen().length > 0) {
      return null;
    }
  }
  await get().loadSessionAnsweredQuestions(sessionId);
  const { deadClaims = [] } = get().pendingOpenQuestionDeliveries[sessionId] ?? {};
  return claimAnswers({
    get,
    sessionId,
    agentId,
    questions: undeliveredOf({
      answered: get().sessionAnsweredQuestions[sessionId] ?? [],
      agentId,
    }),
    freeClaims: deadClaims,
  });
};
