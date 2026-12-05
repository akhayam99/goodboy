import type { OpenQuestion, OpenQuestionId, SessionId } from '@goodboy/types';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { isReportedError } from '../notifications/reportedError';
import { turnRefusalMessage } from '../turn/refusal/turnRefusalMessage';
import { turnRefusalOf } from '../turn/refusal/turnRefusalOf';
import type { SendTurnResult } from '../turn/types';
import type { SliceDeps } from '../../slice-types';

export type AnswerDifferentlyParams = {
  readonly sessionId: SessionId;
  readonly questionId: OpenQuestionId;
  readonly text: string;
};

export type AnswerDifferentlyResult = 'sent' | 'refused' | 'failed';

const NOT_SENT = "Your answer didn't send";

type MessageParams = {
  readonly question: OpenQuestion;
  readonly text: string;
};

const answerDifferentlyMessageOf = ({ question, text }: MessageParams): string =>
  [
    `You asked: ${question.text}`,
    `An agent answered for me: ${question.userAnswer ?? ''}`,
    `My answer instead: ${text}`,
    'Keep what is done unless my answer changes it, and say what you change.',
  ].join('\n');

export const answerDifferently = ({ get }: SliceDeps) => {
  return async ({
    sessionId,
    questionId,
    text,
  }: AnswerDifferentlyParams): Promise<AnswerDifferentlyResult> => {
    const content = text.trim();
    const question = (get().sessionAnsweredQuestions[sessionId] ?? []).find(
      (candidate) => candidate.id === questionId,
    );
    if (question === undefined || question.answerSource !== 'agent' || content === '') {
      return 'refused';
    }
    let result: SendTurnResult;
    try {
      result = await get().sendTurn({
        sessionId,
        agentId: question.createdByAgentId ?? undefined,
        content: answerDifferentlyMessageOf({ question, text: content }),
      });
    } catch (error) {
      if (!isReportedError(error)) {
        void get().reportError({ recovery: CHECK_STATE, title: NOT_SENT, error, sessionId });
      }
      return 'failed';
    }
    const refusal = turnRefusalOf({ result });
    if (refusal !== null) {
      void get().emitNotification({
        kind: 'error',
        severity: 'warning',
        title: NOT_SENT,
        body: turnRefusalMessage({ refusal }),
        sessionId,
        coalesceKey: `answer-differently:${question.id}`,
      });
      return 'failed';
    }
    return 'sent';
  };
};
