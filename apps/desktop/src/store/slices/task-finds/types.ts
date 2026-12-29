import type { WorkspaceId } from '@goodboy/types';
import type { TaskAsk } from '../../../features/voice/tasks/types';

export type LoadTaskFindParams = {
  readonly workspaceId: WorkspaceId;
  readonly ask: TaskAsk;
};

export type LoadTaskReadParams = {
  readonly workspaceId: WorkspaceId;
  readonly recordKey: string;
};
