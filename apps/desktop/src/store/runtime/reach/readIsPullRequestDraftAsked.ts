import type { Database } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { isPullRequestDraftIn } from '../../slices/turn/reach/isPullRequestDraftIn';
import { readOwnGoal } from '../outsideText/readOwnGoal';
import { readPullRequestRequestText } from './readPullRequestRequestText';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

export const readIsPullRequestDraftAsked = ({ db, sessionId }: Params): Promise<boolean> =>
  Promise.all([readOwnGoal({ db, sessionId }), readPullRequestRequestText({ db, sessionId })])
    .then(([goal, content]) => isPullRequestDraftIn({ text: content === '' ? goal : content }))
    .catch((): boolean => false);
