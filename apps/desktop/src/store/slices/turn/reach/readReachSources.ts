import type { MergeReach } from '@goodboy/core/auto';
import type { Database } from '@goodboy/db';
import type { AgentId, WorkspaceId } from '@goodboy/types';
import { readMergeReach } from '../../../runtime/reach/readMergeReach';
import { readRunGuidance } from '../../../runtime/runGuidance/readRunGuidance';

type Params = Readonly<{
  db: Database;
  workspaceId: WorkspaceId;
  agentId: AgentId;
}>;

export type ReachSources = Readonly<{
  guidance: string | null;
  merging: MergeReach;
}>;

export const readReachSources = async ({
  db,
  workspaceId,
  agentId,
}: Params): Promise<ReachSources> => {
  const [guidance, { merging }] = await Promise.all([
    readRunGuidance({ db, workspaceId, agentId }).catch((): string | null => null),
    readMergeReach({ db, workspaceId }),
  ]);
  return { guidance, merging };
};
