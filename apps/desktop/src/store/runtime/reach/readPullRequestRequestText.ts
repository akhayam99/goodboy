import type { Database } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { pullRequestRequestTextOf } from '../../slices/turn/reach/pullRequestRequestTextOf';
import { readOperatorTexts } from './readOperatorTexts';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

export const readPullRequestRequestText = async ({ db, sessionId }: Params): Promise<string> =>
  pullRequestRequestTextOf({ texts: await readOperatorTexts({ db, sessionId }) });
