import { getSessionById, type Database } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { isPullRequestDraftIn } from '../../slices/turn/reach/isPullRequestDraftIn';
import { readPullRequestRequestText } from './readPullRequestRequestText';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

export const readIsPullRequestDraftAsked = ({ db, sessionId }: Params): Promise<boolean> =>
  Promise.all([getSessionById(db, sessionId), readPullRequestRequestText({ db, sessionId })])
    .then(
      ([session, content]) =>
        isPullRequestDraftIn({ text: content }) ||
        isPullRequestDraftIn({ text: session?.goal ?? '' }),
    )
    .catch((): boolean => false);
