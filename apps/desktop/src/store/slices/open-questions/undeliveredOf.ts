import type { AgentId, OpenQuestion, OpenQuestionId, SessionId } from '@goodboy/types';
import { listUndeliveredAnswersOfAgent } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly justAnswered?: ReadonlyArray<OpenQuestionId>;
};

export const undeliveredOf = async ({
  get,
  sessionId,
  agentId,
  justAnswered = [],
}: Params): Promise<ReadonlyArray<OpenQuestion>> => {
  const waiting = await listUndeliveredAnswersOfAgent({ db: tauriDatabase, sessionId, agentId });
  const answered = get().sessionAnsweredQuestions[sessionId] ?? [];
  const fresh = answered.filter(
    (question) =>
      justAnswered.includes(question.id) &&
      (question.createdByAgentId ?? null) === agentId &&
      question.answerDeliveredAt === undefined &&
      question.userAnswer !== null &&
      !waiting.some(({ id }) => id === question.id),
  );
  return [...waiting, ...fresh];
};
