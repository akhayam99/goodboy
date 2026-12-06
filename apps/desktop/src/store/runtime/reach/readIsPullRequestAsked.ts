import { getSessionById, type Database } from '@goodboy/db';
import type { AgentId, SessionId, WorkspaceId } from '@goodboy/types';
import { canReachPullRequest } from '../../slices/turn/reach/canReachPullRequest';
import { readRunGuidance } from '../runGuidance/readRunGuidance';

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
  Promise.all([getSessionById(db, sessionId), readRunGuidance({ db, workspaceId, agentId })])
    .then(([session, guidance]) =>
      canReachPullRequest({ goal: session?.goal ?? '', content: '', guidance, merging: 'goal' }),
    )
    .catch((): boolean => false);
