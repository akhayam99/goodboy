import type { AgentId, SessionId, WorkspaceId } from '@goodboy/types';
import type { PullRequestRef } from '../resolvedArgs';

export type WatchArgs = {
  readonly condition: string;
  readonly pullRequest?: PullRequestRef;
  readonly session?: SessionId;
  readonly agent?: AgentId;
  readonly then?: string;
  readonly workspace?: WorkspaceId;
};
