import type { OpenQuestion } from '@goodboy/types';

type Params = {
  readonly answered: ReadonlyArray<OpenQuestion> | undefined;
  readonly open: ReadonlyArray<OpenQuestion> | undefined;
};

export const groupedAnswersOf = ({
  answered = [],
  open = [],
}: Params): ReadonlyArray<OpenQuestion> => {
  const askers = new Set(open.map((question) => question.createdByAgentId ?? null));
  return answered.filter(
    (question) =>
      question.answerDeliveredAt === undefined &&
      question.isAnswerLeftBehind !== true &&
      question.userAnswer !== null &&
      askers.has(question.createdByAgentId ?? null),
  );
};
