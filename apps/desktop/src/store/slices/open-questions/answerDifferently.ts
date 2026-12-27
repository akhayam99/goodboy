import type { OpenQuestion, OpenQuestionId, SessionId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import { sendOutTurn } from './sendOutTurn';
import { tellFailedAfterStart } from './tellFailedAfterStart';
import { tellNotOut } from './tellNotOut';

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
    const sent = await sendOutTurn({
      get,
      input: {
        sessionId,
        agentId: question.createdByAgentId ?? undefined,
        content: answerDifferentlyMessageOf({ question, text: content }),
      },
    });
    if (!sent.isOut) {
      tellNotOut({
        get,
        sessionId,
        title: NOT_SENT,
        sent,
        coalesceKey: `answer-differently:${question.id}`,
      });
      return 'failed';
    }
    tellFailedAfterStart({ get, sessionId, failure: sent.failure });
    return 'sent';
  };
};
