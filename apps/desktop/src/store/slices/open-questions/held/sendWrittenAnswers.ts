import { getOpenQuestionById } from '@goodboy/db';
import type { OpenQuestionId } from '@goodboy/types';
import { currentWindowLabel } from '../../../../features/workspace/window';
import { tauriDatabase } from '../../../../shared/lib/db';
import type { SliceDeps } from '../../../slice-types';
import { CHECK_STATE } from '../../notifications/errorRecovery';
import { OpenQuestionDeliveryError } from '../openQuestionDeliveryError';
import { QuestionNotAskedError } from '../questionNotAskedError';
import { sendAnswersToSettledAgents } from '../sendAnswersToSettledAgents';
import { answerNotAsked } from './answerNotAsked';
import { underwayAnswers } from './sendHeldAnswer';
import { writtenAnswers, type WrittenAnswer } from './writtenAnswers';

type AnswerParams = {
  readonly written: WrittenAnswer;
};

type KeptParams = AnswerParams & {
  readonly now: number;
};

const PRESENCE_GRACE_MS = 3_000;

const LOOK_AGAIN_MS = 15_000;

const HUNG_WINDOW_MS = 5 * 60_000;

export const sendWrittenAnswers = ({ set, get }: SliceDeps) => {
  const seenAt = new Map<OpenQuestionId, number>();
  const sending = new Set<OpenQuestionId>();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const deliverSaved = async ({ written }: AnswerParams): Promise<void> => {
    const { questionId, sessionId, askerId, answer } = written;
    const kept = await getOpenQuestionById({ db: tauriDatabase, id: questionId });
    if (kept?.userAnswer !== answer) {
      writtenAnswers.drop({ questionId });
      answerNotAsked({ set, get, ownText: answer });
      return;
    }
    if (kept.answerDeliveredAt === undefined) {
      await get().loadSessionOpenQuestions(sessionId);
      await get().loadSessionAnsweredQuestions(sessionId);
      await sendAnswersToSettledAgents({
        get,
        sessionId,
        askingAgentIds: new Set([askerId]),
        justAnswered: [questionId],
        freeClaims: get().pendingOpenQuestionDeliveries[sessionId]?.deadClaims,
      });
    }
    const after = await getOpenQuestionById({ db: tauriDatabase, id: questionId });
    if (after?.answerClaim === undefined || after.answerDeliveredAt !== undefined) {
      writtenAnswers.drop({ questionId });
    }
  };

  const deliver = async ({ written }: AnswerParams): Promise<void> => {
    const { questionId, sessionId, askerId, questionText, answer } = written;
    try {
      await get().answerOpenQuestions(
        sessionId,
        [{ id: questionId, text: questionText, answer }],
        askerId,
      );
      writtenAnswers.drop({ questionId });
    } catch (cause) {
      if (!(cause instanceof QuestionNotAskedError)) {
        throw cause;
      }
      await deliverSaved({ written });
    }
  };

  const sendWritten = async ({ written }: AnswerParams): Promise<void> => {
    const { questionId, sessionId } = written;
    sending.add(questionId);
    try {
      await deliver({ written });
    } catch (cause) {
      const kept = await getOpenQuestionById({ db: tauriDatabase, id: questionId });
      if (cause instanceof OpenQuestionDeliveryError || kept?.answerError !== undefined) {
        writtenAnswers.drop({ questionId });
        return;
      }
      void get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't send the answer you gave before",
        error: cause,
        sessionId,
        coalesceKey: `written-answer:${questionId}`,
      });
    } finally {
      sending.delete(questionId);
    }
  };

  const isLeftBehind = ({ written, now }: KeptParams): boolean => {
    const { questionId, windowLabel, heldAtMs } = written;
    if (windowLabel === currentWindowLabel()) {
      return true;
    }
    if (windowLabel in get().windowPresence) {
      return now - heldAtMs > HUNG_WINDOW_MS;
    }
    const firstSeen = seenAt.get(questionId) ?? now;
    seenAt.set(questionId, firstSeen);
    return now - firstSeen >= PRESENCE_GRACE_MS;
  };

  const run = async (): Promise<void> => {
    const now = Date.now();
    const held = get().heldAnswers;
    const waiting = writtenAnswers
      .read()
      .filter(
        ({ questionId, sessionId }) =>
          !sending.has(questionId) &&
          !underwayAnswers().has(questionId) &&
          !held.some((entry) => entry.questionId === questionId) &&
          get().sessions.some((session) => session.id === sessionId),
      );
    const left = waiting.filter((written) => isLeftBehind({ written, now }));
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (left.length < waiting.length) {
      const isUnseen = waiting.some(
        ({ windowLabel }) =>
          windowLabel !== currentWindowLabel() && !(windowLabel in get().windowPresence),
      );
      timer = setTimeout(
        () => {
          timer = null;
          void run();
        },
        isUnseen ? PRESENCE_GRACE_MS : LOOK_AGAIN_MS,
      );
    }
    for (const written of left) {
      await sendWritten({ written });
    }
  };

  return run;
};
