import { listAutoAttemptsOfDelegation, type AutoDelegation, type Database } from '@goodboy/db';
import { browserAskQuestion } from './browserAskQuestion';

type Params = {
  readonly db: Database;
  readonly delegationId: AutoDelegation['id'];
};

export const isParkedOnPage = async ({ db, delegationId }: Params): Promise<boolean> => {
  const attempts = await listAutoAttemptsOfDelegation({ db, delegationId });
  const questionId = attempts[attempts.length - 1]?.questionId ?? null;
  return browserAskQuestion.askIdOf({ questionId }) !== null;
};
