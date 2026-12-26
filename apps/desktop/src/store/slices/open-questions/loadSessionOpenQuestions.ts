import type { SessionId } from '@goodboy/types';
import { listOpenQuestionsForSession } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { clearQuestionsLoadError, recordQuestionsLoadError } from './questionsLoadError';
import type { SliceDeps } from '../../slice-types';
import { dropAnswersNotAsked } from './held/dropAnswersNotAsked';

const latest = createLatestOnly();

export const loadSessionOpenQuestions = ({ set, get }: SliceDeps) => {
  return async (sessionId: SessionId) => {
    const claim = latest.claim({ key: sessionId });
    try {
      const questions = await listOpenQuestionsForSession(tauriDatabase, sessionId, 'open');
      if (!claim.isCurrent()) {
        return;
      }
      set(clearQuestionsLoadError({ sessionId }));
      set((state) => ({
        sessionOpenQuestions: { ...state.sessionOpenQuestions, [sessionId]: questions },
      }));
      dropAnswersNotAsked({ set, get, sessionId, questions });
    } catch (error) {
      if (!claim.isCurrent()) {
        return;
      }
      set(recordQuestionsLoadError({ sessionId, error }));
    }
  };
};
