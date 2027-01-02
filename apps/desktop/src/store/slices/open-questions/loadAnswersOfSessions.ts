import { listAnsweredQuestionsForSessions, listUndeliveredAnswersForSessions } from '@goodboy/db';
import type { OpenQuestion, SessionId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { isLiveSession } from '../../../shared/utils/isLiveSession';
import { readUntilNoneMissing } from '../../runtime/state-writes/readUntilNoneMissing';
import type { GetFn, SetFn } from './types';
import { withUnsentAnswers } from './withUnsentAnswers';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type ReadParams = Pick<Deps, 'set'> & {
  readonly sessionIds: ReadonlyArray<SessionId>;
};

const readAnswers = async ({ set, sessionIds }: ReadParams): Promise<void> => {
  const [questions, undelivered] = await Promise.all([
    listAnsweredQuestionsForSessions({ db: tauriDatabase, sessionIds }),
    listUndeliveredAnswersForSessions({ db: tauriDatabase, sessionIds }),
  ]);
  const bySession = new Map(sessionIds.map((sessionId) => [sessionId, new Array<OpenQuestion>()]));
  for (const question of questions) {
    bySession.get(question.sessionId)?.push(question);
  }
  set((state) => {
    const unread = sessionIds.filter((id) => state.sessionAnsweredQuestions[id] === undefined);
    return {
      sessionAnsweredQuestions: {
        ...Object.fromEntries(bySession),
        ...state.sessionAnsweredQuestions,
      },
      pendingOpenQuestionDeliveries: withUnsentAnswers({
        state,
        sessionIds: unread,
        undelivered,
        now: Date.now(),
      }),
    };
  });
};

const sessionsWithoutAnswersOf = ({ get }: Pick<Deps, 'get'>): ReadonlyArray<SessionId> => {
  const { sessions, sessionAnsweredQuestions } = get();
  return sessions
    .filter(
      (session) => isLiveSession({ session }) && sessionAnsweredQuestions[session.id] === undefined,
    )
    .map((session) => session.id);
};

const readMissing = ({ set, get }: Deps): Promise<void> =>
  readUntilNoneMissing({
    missing: () => sessionsWithoutAnswersOf({ get }),
    read: ({ sessionIds }) => readAnswers({ set, sessionIds }),
  });

export const loadAnswersOfSessions = ({ set, get }: Deps) => {
  let reading: Promise<void> | null = null;
  return (): Promise<void> => {
    reading ??= readMissing({ set, get }).finally(() => {
      reading = null;
    });
    return reading;
  };
};
