import type { AgentId, OpenQuestion } from '@goodboy/types';

type Params = {
  readonly questions: ReadonlyArray<OpenQuestion>;
};

export const questionsByAgentOf = ({ questions }: Params): ReadonlyMap<AgentId, OpenQuestion> =>
  new Map(
    questions.flatMap((question) =>
      question.status === 'open' && question.createdByAgentId !== undefined
        ? [[question.createdByAgentId, question] as const]
        : [],
    ),
  );
