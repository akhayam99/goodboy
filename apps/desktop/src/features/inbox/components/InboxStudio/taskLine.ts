import type { WorkspaceId } from '@goodboy/types';
import type { SourceFailure } from '../../sourceFailureOf';
import type { InboxProvider } from '../../types';

type TaskDoor = {
  readonly workspaceId: WorkspaceId;
  readonly tool: InboxProvider;
};

export type TaskLine = {
  readonly key: string;
  readonly failure: SourceFailure;
  readonly door?: TaskDoor;
  readonly onAction: () => void;
};
