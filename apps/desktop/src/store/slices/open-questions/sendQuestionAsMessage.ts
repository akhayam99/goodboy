import { CHECK_STATE } from '../notifications/errorRecovery';
import type { OpenQuestion, SessionId } from '@goodboy/types';
import { answersToTakeAlong } from './answersToTakeAlong';
import type { ClaimedAnswers } from './claimAnswers';
import { finishAnswers } from './finishAnswers';
import { cancelQuestionDelegates } from './cancelQuestionDelegates';
import { settleDismissedQuestion } from './dismissOpenQuestion';
import { isReportedError } from '../notifications/reportedError';
import type { SendTurnResult } from '../turn/types';
import { turnRefusalMessage } from '../turn/refusal/turnRefusalMessage';
import { turnRefusalOf } from '../turn/refusal/turnRefusalOf';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly sessionId: SessionId;
  readonly question: OpenQuestion;
  readonly text: string;
};

type SettleTakenParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly claimed: ClaimedAnswers | null;
};

const settleTaken = async ({ get, sessionId, claimed }: SettleTakenParams): Promise<void> => {
  if (claimed === null) {
    return;
  }
  if (claimed.hasStarted()) {
    await finishAnswers({ get, sessionId, claimed });
    return;
  }
  await claimed.giveBack({ move: 'waiting', error: '' });
};

export const sendQuestionAsMessage = (set: SetFn, get: GetFn) => {
  return async ({ sessionId, question, text }: Params): Promise<boolean> => {
    const agentId = question.createdByAgentId;
    const content = text.trim();
    if (agentId == null || content.length === 0) {
      return false;
    }
    const claimed = await answersToTakeAlong({ get, sessionId, agentId, question });
    let result: SendTurnResult;
    try {
      result = await get().sendTurn({
        sessionId,
        agentId,
        content: claimed === null ? content : `${claimed.text}\n\n${content}`,
        ...(claimed !== null && {
          onStarted: claimed.start,
          ...(claimed.attachments.length > 0 && { attachments: claimed.attachments }),
        }),
      });
    } catch (error) {
      await settleTaken({ get, sessionId, claimed });
      if (!isReportedError(error)) {
        void get().reportError({
          recovery: CHECK_STATE,
          title: "The message didn't send",
          error,
          sessionId,
        });
      }
      return false;
    }
    const refusal = turnRefusalOf({ result });
    if (refusal !== null) {
      await settleTaken({ get, sessionId, claimed });
      void get().emitNotification({
        kind: 'error',
        severity: 'warning',
        title: "The message didn't send",
        body: turnRefusalMessage({ refusal }),
        sessionId,
        coalesceKey: `question-message-refused:${question.id}`,
      });
      return false;
    }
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
