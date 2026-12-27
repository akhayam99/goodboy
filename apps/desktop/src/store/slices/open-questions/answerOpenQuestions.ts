import { moveAnswer, type AnswerMove } from '@goodboy/db';
import type { AgentId, OpenQuestionId, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { cancelQuestionDelegates } from './cancelQuestionDelegates';
import {
  persistOpenQuestionAnswers,
  type OpenQuestionAnswerPair,
} from './persistOpenQuestionAnswers';
import { formatError } from '@goodboy/ui';
import { answerNotAsked } from './held/answerNotAsked';
import { OpenQuestionDeliveryError } from './openQuestionDeliveryError';
import { newAnswerClaim } from './newAnswerClaim';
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

type SettleParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly pairs: ReadonlyArray<OpenQuestionAnswerPair>;
  readonly move: AnswerMove;
};

const settleClaim = async ({ get, sessionId, pairs, move }: SettleParams): Promise<boolean> => {
  const moved = await Promise.all(
    pairs.map((pair) => moveAnswer({ db: tauriDatabase, id: pair.id, move })),
  );
  if (!moved.includes(true)) {
    return false;
  }
  await get().loadSessionOpenQuestions(sessionId);
  await get().loadSessionAnsweredQuestions(sessionId);
  return true;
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
    const claim = newAnswerClaim();
    const taken = await persistOpenQuestionAnswers({ get, sessionId, pairs: valid, claim });
    const isDecided = startingAnswers.decide();
    const justAnswered = taken.map((pair) => pair.id);
    onPersisted?.({ questionIds: justAnswered });
    for (const lost of valid.filter((pair) => !taken.includes(pair))) {
      answerNotAsked({ set, get, ownText: lost.answer });
    }
    try {
      await sendAnswersToSettledAgents({
        get,
        sessionId,
        askingAgentIds,
        justAnswered,
        freeClaims: [claim, ...(get().pendingOpenQuestionDeliveries[sessionId]?.deadClaims ?? [])],
        onDecided: isDecided,
      });
      const move = { to: 'waiting', claim } as const;
      if (await settleClaim({ get, sessionId, pairs: taken, move })) {
        await sendAnswersToSettledAgents({ get, sessionId, askingAgentIds, justAnswered });
      }
    } catch (cause) {
      const error = formatError(cause);
      await settleClaim({ get, sessionId, pairs: taken, move: { to: 'not-sent', claim, error } });
      throw new OpenQuestionDeliveryError(error);
    } finally {
      isDecided();
    }
  };
};
