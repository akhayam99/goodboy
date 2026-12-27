import type { SessionId } from '@goodboy/types';
import { listOpenQuestionsForSession } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { clearQuestionsLoadError, recordQuestionsLoadError } from './questionsLoadError';
import type { SliceDeps } from '../../slice-types';
import { freeClosedGroups } from './freeClosedGroups';
import { sendFreedAnswers } from './sendFreedAnswers';
import { dropAnswersNotAsked } from './held/dropAnswersNotAsked';

const latest = createLatestOnly();

type LoadDeps = SliceDeps & {
  readonly isFollowing?: boolean;
};

export const loadSessionOpenQuestions = ({ set, get, isFollowing = false }: LoadDeps) => {
  return async (sessionId: SessionId) => {
    const claim = latest.claim({ key: sessionId });
    try {
      const questions = await listOpenQuestionsForSession(tauriDatabase, sessionId, 'open');
      if (!claim.isCurrent()) {
        return;
      }
      const before = get().sessionOpenQuestions?.[sessionId] ?? [];
      set(clearQuestionsLoadError({ sessionId }));
      set((state) => ({
        sessionOpenQuestions: { ...state.sessionOpenQuestions, [sessionId]: questions },
      }));
      dropAnswersNotAsked({ set, get, sessionId, questions });
      const freed = freeClosedGroups({ get, sessionId, before, open: questions });
      if (!isFollowing) {
        await sendFreedAnswers({ get, sessionId, freed });
      }
    } catch (error) {
      if (!claim.isCurrent()) {
        return;
      }
      set(recordQuestionsLoadError({ sessionId, error }));
    }
  };
};
