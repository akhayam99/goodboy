import type { OpenQuestion, SessionId } from '@goodboy/types';
import { answersToTakeAlong } from './answersToTakeAlong';
import { finishAnswers } from './finishAnswers';
import { cancelQuestionDelegates } from './cancelQuestionDelegates';
import { settleDismissedQuestion } from './dismissOpenQuestion';
import { sendOutTurn } from './sendOutTurn';
import { tellFailedAfterStart } from './tellFailedAfterStart';
import { tellNotOut } from './tellNotOut';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly sessionId: SessionId;
  readonly question: OpenQuestion;
  readonly text: string;
};

const NOT_SENT = "The message didn't send";

export const sendQuestionAsMessage = (set: SetFn, get: GetFn) => {
  return async ({ sessionId, question, text }: Params): Promise<boolean> => {
    const agentId = question.createdByAgentId;
    const content = text.trim();
    if (agentId == null || content.length === 0) {
      return false;
    }
    const claimed = await answersToTakeAlong({ get, sessionId, agentId, question });
    const sent = await sendOutTurn({
      get,
      input: {
        sessionId,
        agentId,
        content: claimed === null ? content : `${claimed.text}\n\n${content}`,
        ...(claimed !== null && {
          onStarted: claimed.start,
          ...(claimed.attachments.length > 0 && { attachments: claimed.attachments }),
        }),
      },
    });
    if (!sent.isOut) {
      await claimed?.giveBack({ move: 'waiting', error: '' });
      tellNotOut({
        get,
        sessionId,
        title: NOT_SENT,
        sent,
        coalesceKey: `question-message-refused:${question.id}`,
      });
      return false;
    }
    tellFailedAfterStart({ get, sessionId, failure: sent.failure });
    if (claimed !== null) {
      await finishAnswers({ get, sessionId, claimed });
    }
    await cancelQuestionDelegates({ set, get, sessionId, questionIds: [question.id] });
    const stillOpen = (get().sessionOpenQuestions[sessionId] ?? []).some(
      (candidate) => candidate.id === question.id,
    );
    if (stillOpen) {
      await settleDismissedQuestion({ set, get, sessionId, question });
    }
    return true;
  };
};
