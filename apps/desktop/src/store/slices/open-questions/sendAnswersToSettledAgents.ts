import type { AgentId, AnswerClaim, OpenQuestion, OpenQuestionId, SessionId } from '@goodboy/types';
import { claimAnswers } from './claimAnswers';
import { deliverAnswers } from './deliverAnswers';
import { undeliveredOf } from './undeliveredOf';
import type { GetFn } from './types';

export type AskingAgentId = AgentId | null;

type SendAnswersToSettledAgentsParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly askingAgentIds: ReadonlySet<AskingAgentId>;
  readonly justAnswered?: ReadonlyArray<OpenQuestionId>;
  readonly freeClaims?: ReadonlyArray<AnswerClaim>;
  readonly onDecided?: () => void;
};

const askingAgentOf = (question: OpenQuestion): AskingAgentId => question.createdByAgentId ?? null;

const NO_CLAIMS: ReadonlyArray<AnswerClaim> = [];

export const sendAnswersToSettledAgents = async ({
  get,
  sessionId,
  askingAgentIds,
  justAnswered,
  freeClaims = NO_CLAIMS,
  onDecided,
}: SendAnswersToSettledAgentsParams): Promise<void> => {
  const readError = get().sessionQuestionsLoadError[sessionId];
  if (readError !== undefined) {
    throw new Error(readError);
  }
  const failures: unknown[] = [];
  for (const agentId of askingAgentIds) {
    const stillOpen = get().sessionOpenQuestions[sessionId] ?? [];
    if (stillOpen.some((question) => askingAgentOf(question) === agentId)) {
      continue;
    }
    try {
      const claimed = await claimAnswers({
        get,
        sessionId,
        agentId,
        questions: await undeliveredOf({ get, sessionId, agentId, justAnswered }),
        freeClaims,
      });
      if (claimed !== null) {
        onDecided?.();
        await deliverAnswers({ get, sessionId, agentId, claimed });
      }
    } catch (error) {
      failures.push(error);
    }
  }
  const [failure] = failures;
  if (failure !== undefined) {
    throw failure;
  }
};
