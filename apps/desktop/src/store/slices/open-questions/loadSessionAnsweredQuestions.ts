import type { SessionId } from '@goodboy/types';
import { listOpenQuestionsForSession, listUndeliveredAnswersForSessions } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { clearQuestionsLoadError, recordQuestionsLoadError } from './questionsLoadError';
import type { SetFn } from './types';
import { withUnsentAnswers } from './withUnsentAnswers';

const latest = createLatestOnly();

export const loadSessionAnsweredQuestions = (set: SetFn) => {
  return async (sessionId: SessionId) => {
    const claim = latest.claim({ key: sessionId });
    try {
      const [questions, undelivered] = await Promise.all([
        listOpenQuestionsForSession(tauriDatabase, sessionId, 'answered'),
        listUndeliveredAnswersForSessions({ db: tauriDatabase, sessionIds: [sessionId] }),
      ]);
      if (!claim.isCurrent()) {
        return;
      }
      set(clearQuestionsLoadError({ sessionId }));
      set((state) => ({
        sessionAnsweredQuestions: { ...state.sessionAnsweredQuestions, [sessionId]: questions },
        pendingOpenQuestionDeliveries: withUnsentAnswers({
          state,
          sessionIds: [sessionId],
          undelivered,
          now: Date.now(),
        }),
      }));
    } catch (error) {
      if (!claim.isCurrent()) {
        return;
      }
      set(recordQuestionsLoadError({ sessionId, error }));
    }
  };
};
