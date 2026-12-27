import type { SessionId } from '@goodboy/types';
import { sendAnswersToSettledAgents } from './sendAnswersToSettledAgents';
import type { GetFn } from './types';

type RetryParams = {
  readonly sessionId: SessionId;
  readonly attemptId: string;
};

type FactoryParams = {
  readonly get: GetFn;
};

export const retryOpenQuestionDelivery = ({ get }: FactoryParams) => {
  return async ({ sessionId, attemptId }: RetryParams): Promise<void> => {
    const unsent = get().pendingOpenQuestionDeliveries[sessionId];
    if (unsent?.attemptId !== attemptId) {
      return;
    }
    await get().loadSessionOpenQuestions(sessionId);
    await get().loadSessionAnsweredQuestions(sessionId);
    await Promise.allSettled(
      unsent.askingAgentIds.map((agentId) =>
        sendAnswersToSettledAgents({
          get,
          sessionId,
          askingAgentIds: new Set([agentId]),
          freeClaims: unsent.deadClaims,
        }),
      ),
    );
  };
};
