import type { AgentId, OpenQuestion, SessionId } from '@goodboy/types';
import { listUndeliveredAnswersForSessions } from '@goodboy/db';
import { formatError } from '@goodboy/ui';
import { tauriDatabase } from '../../../shared/lib/db';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { claimAnswers } from './claimAnswers';
import { deliverAnswers } from './deliverAnswers';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly freed: ReadonlyArray<AgentId | null>;
};

type AskerParams = {
  readonly agentId: AgentId | null;
};

export const sendFreedAnswers = async ({ get, sessionId, freed }: Params): Promise<void> => {
  if (freed.length === 0) {
    return;
  }
  const send = async ({ agentId }: AskerParams): Promise<void> => {
    const questions = undelivered.filter(
      (question) => (question.createdByAgentId ?? null) === agentId,
    );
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
