import { getSessionById, type Database } from '@goodboy/db';
import type { AgentId, SessionId, WorkspaceId } from '@goodboy/types';
import { canReachPullRequest } from '../../slices/turn/reach/canReachPullRequest';
import { readRunGuidance } from '../runGuidance/readRunGuidance';
import { readPullRequestRequestText } from './readPullRequestRequestText';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly workspaceId: WorkspaceId;
  readonly agentId: AgentId;
};

export const readIsPullRequestAsked = ({
  db,
  sessionId,
  workspaceId,
  agentId,
}: Params): Promise<boolean> =>
  Promise.all([
    getSessionById(db, sessionId),
    readRunGuidance({ db, workspaceId, agentId }),
    readPullRequestRequestText({ db, sessionId }),
  ])
    .then(([session, guidance, content]) => {
      const isRefusedInChat =
        content !== '' &&
        !canReachPullRequest({ goal: '', content, guidance: null, merging: 'goal' });
      return (
        !isRefusedInChat &&
        canReachPullRequest({ goal: session?.goal ?? '', content, guidance, merging: 'goal' })
      );
    })
    .catch((): boolean => false);
