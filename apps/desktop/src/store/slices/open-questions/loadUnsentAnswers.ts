import { listUndeliveredAnswersForSessions } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import type { SliceDeps } from '../../slice-types';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { withUnsentAnswers } from './withUnsentAnswers';

const KEY = 'unsent-answers';

export const loadUnsentAnswers = ({ set, get }: SliceDeps) => {
  const latest = createLatestOnly();
  return async (): Promise<void> => {
    const claim = latest.claim({ key: KEY });
    const sessionIds = get().sessions.map((session) => session.id);
    try {
      const undelivered = await listUndeliveredAnswersForSessions({
        db: tauriDatabase,
        sessionIds,
      });
      if (!claim.isCurrent()) {
        return;
      }
      set((state) => ({
        pendingOpenQuestionDeliveries: withUnsentAnswers({
          state,
          sessionIds,
          undelivered,
          now: Date.now(),
        }),
      }));
    } catch (error) {
      void get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't check for answers that weren't sent",
        error,
        coalesceKey: KEY,
      });
    }
  };
};
