import type { MergeReach } from '@goodboy/core/auto';
import type { Database } from '@goodboy/db';
import type { AgentId, SessionId, WorkspaceId } from '@goodboy/types';
import { readMergeReach } from '../../../runtime/reach/readMergeReach';
import { readOwnGoal } from '../../../runtime/outsideText/readOwnGoal';
import { readRunGuidance } from '../../../runtime/runGuidance/readRunGuidance';

type Params = Readonly<{
  db: Database;
  sessionId: SessionId;
  workspaceId: WorkspaceId;
  agentId: AgentId;
}>;

export type ReachSources = Readonly<{
  goal: string;
  guidance: string | null;
  merging: MergeReach;
}>;

export const readReachSources = async ({
  db,
  sessionId,
  workspaceId,
  agentId,
}: Params): Promise<ReachSources> => {
  const [goal, guidance, { merging }] = await Promise.all([
    readOwnGoal({ db, sessionId }).catch((): string => ''),
    readRunGuidance({ db, workspaceId, agentId }).catch((): string | null => null),
    readMergeReach({ db, workspaceId }),
  ]);
  return { goal, guidance, merging };
};
