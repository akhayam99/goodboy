import type { AgentId, OpenQuestion, SessionId } from '@goodboy/types';
import { listUndeliveredAnswersForSessions } from '@goodboy/db';
import { formatError } from '@goodboy/ui';
import { answerDraft } from '../../../features/context/answerDraft';
import { tauriDatabase } from '../../../shared/lib/db';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { claimAnswers } from './claimAnswers';
import { deliverAnswers } from './deliverAnswers';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly before: ReadonlyArray<OpenQuestion>;
  readonly open: ReadonlyArray<OpenQuestion>;
};

type AskerParams = {
  readonly agentId: AgentId | null;
};

type QuestionParams = {
  readonly question: OpenQuestion;
};

const askerIdOf = ({ question }: QuestionParams): AgentId | null =>
  question.createdByAgentId ?? null;

export const sendFreedAnswers = async ({ get, sessionId, before, open }: Params): Promise<void> => {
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
  if (freed.length === 0) {
    return;
  }
  const send = async ({ agentId }: AskerParams): Promise<void> => {
    const questions = undelivered.filter((question) => askerIdOf({ question }) === agentId);
    if (questions.length === 0 || questions.some(({ answerClaim }) => answerClaim !== undefined)) {
      return;
    }
    const claimed = await claimAnswers({ get, sessionId, agentId, questions, freeClaims: [] });
    if (claimed === null) {
      return;
    }
    deliverAnswers({ get, sessionId, agentId, claimed }).catch((cause: unknown) => {
      void get().emitNotification({
        kind: 'error',
        severity: 'warning',
        title: "Your answer is saved, but the agent didn't get it",
        body: formatError(cause),
        sessionId,
        coalesceKey: `answer-delivery:${sessionId}`,
      });
    });
  };
  let undelivered: ReadonlyArray<OpenQuestion> = [];
  try {
    undelivered = await listUndeliveredAnswersForSessions({
      db: tauriDatabase,
      sessionIds: [sessionId],
    });
    for (const agentId of freed) {
      await send({ agentId });
    }
  } catch (error) {
    void get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't send the answers that were waiting",
      error,
      sessionId,
    });
  }
};
