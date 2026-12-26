import type { AgentId, OpenQuestionId, SessionId } from '@goodboy/types';
import { cancelQuestionDelegates } from './cancelQuestionDelegates';
import {
  persistOpenQuestionAnswers,
  type OpenQuestionAnswerPair,
} from './persistOpenQuestionAnswers';
import { formatError } from '@goodboy/ui';
import { answerNotAsked } from './held/answerNotAsked';
import { OpenQuestionDeliveryError } from './openQuestionDeliveryError';
import {
  clearPendingOpenQuestionDelivery,
  recordPendingOpenQuestionDelivery,
} from './pendingOpenQuestionDelivery';
import { sendAnswersToSettledAgents, type AskingAgentId } from './sendAnswersToSettledAgents';
import { startingAnswers } from './startingAnswers';
import type { GetFn, SetFn } from './types';

type ResolveAskingAgentsParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly pairs: ReadonlyArray<OpenQuestionAnswerPair>;
  readonly targetAgentId: AgentId | null;
};

const resolveAskingAgents = ({
  get,
  sessionId,
  pairs,
  targetAgentId,
}: ResolveAskingAgentsParams): ReadonlySet<AskingAgentId> => {
  const open = get().sessionOpenQuestions[sessionId] ?? [];
  const askingAgentByQuestionId = new Map<string, AskingAgentId>(
    open.map((question) => [question.id, question.createdByAgentId ?? null]),
  );
  const agents = new Set<AskingAgentId>();
  for (const pair of pairs) {
    const known = askingAgentByQuestionId.get(pair.id);
    agents.add(known === undefined ? targetAgentId : known);
  }
  return agents;
};

export type PersistedAnswers = {
  readonly questionIds: ReadonlyArray<OpenQuestionId>;
};

export const answerOpenQuestions = (set: SetFn, get: GetFn) => {
  return async (
    sessionId: SessionId,
    pairs: ReadonlyArray<OpenQuestionAnswerPair>,
    targetAgentId: AgentId | null,
    onPersisted?: (persisted: PersistedAnswers) => void,
  ) => {
    const valid = pairs.filter((pair) => pair.answer.trim().length > 0);
    if (valid.length === 0) {
      return;
    }

    const askingAgentIds = resolveAskingAgents({ get, sessionId, pairs: valid, targetAgentId });
    await cancelQuestionDelegates({
      set,
      get,
      sessionId,
      questionIds: valid.map((pair) => pair.id),
    });
    const taken = await persistOpenQuestionAnswers({ get, sessionId, pairs: valid });
    const isDecided = startingAnswers.decide();
    onPersisted?.({ questionIds: taken.map((pair) => pair.id) });
    for (const lost of valid.filter((pair) => !taken.includes(pair))) {
      answerNotAsked({ set, get, ownText: lost.answer });
    }
    const attemptId = crypto.randomUUID();
    try {
      await sendAnswersToSettledAgents({ get, sessionId, askingAgentIds, onDecided: isDecided });
      clearPendingOpenQuestionDelivery({ set, sessionId, attemptId });
    } catch (cause) {
      const error = formatError(cause);
      recordPendingOpenQuestionDelivery({
        set,
        sessionId,
        pending: { attemptId, pairs: taken, askingAgentIds: [...askingAgentIds], error },
      });
      throw new OpenQuestionDeliveryError(error);
    } finally {
      isDecided();
    }
  };
};
