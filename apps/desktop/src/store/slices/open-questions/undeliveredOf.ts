import type { AgentId, OpenQuestion } from '@goodboy/types';

type Params = {
  readonly answered: ReadonlyArray<OpenQuestion>;
  readonly agentId: AgentId | null;
};

export const undeliveredOf = ({ answered, agentId }: Params): ReadonlyArray<OpenQuestion> =>
  answered.filter(
    (question) =>
      (question.createdByAgentId ?? null) === agentId &&
      question.answerDeliveredAt === undefined &&
      question.userAnswer !== null,
  );
