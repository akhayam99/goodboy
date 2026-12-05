import type { Agent, OpenQuestion } from '@goodboy/types';

type Params = {
  readonly agents: ReadonlyArray<Agent>;
  readonly question: OpenQuestion;
};

export const questionAskerOf = ({ agents, question }: Params): Agent | null =>
  question.createdByAgentId == null
    ? null
    : (agents.find((agent) => agent.id === question.createdByAgentId) ?? null);
