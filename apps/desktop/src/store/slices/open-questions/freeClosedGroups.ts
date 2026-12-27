import type { AgentId, OpenQuestion, SessionId } from '@goodboy/types';
import { answerDraft } from '../../../features/context/answerDraft';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly before: ReadonlyArray<OpenQuestion>;
  readonly open: ReadonlyArray<OpenQuestion>;
};

type QuestionParams = {
  readonly question: OpenQuestion;
};

const askerIdOf = ({ question }: QuestionParams): AgentId | null =>
  question.createdByAgentId ?? null;

export const freeClosedGroups = ({
  get,
  sessionId,
  before,
  open,
}: Params): ReadonlyArray<AgentId | null> => {
  const closed = before.filter((question) => !open.some(({ id }) => id === question.id));
  const freed: Array<AgentId | null> = [];
  for (const agentId of new Set(closed.map((question) => askerIdOf({ question })))) {
    const left = open.filter((question) => askerIdOf({ question }) === agentId);
    const [last] = closed.filter((question) => askerIdOf({ question }) === agentId);
    if (left.length === 0) {
      freed.push(agentId);
      continue;
    }
    if (last !== undefined && left.every(({ id }) => answerDraft.isStaged({ questionId: id }))) {
      get().holdStagedAnswers({ sessionId, question: last });
    }
  }
  return freed;
};
