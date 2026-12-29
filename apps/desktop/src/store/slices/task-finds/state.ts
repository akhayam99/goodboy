import type { WorkspaceId } from '@goodboy/types';
import type { InboxRecord } from '../../../features/inbox/types';
import type { FoundTasks, TaskRead } from '../../../features/voice/tasks/types';

export type TaskFinds = {
  readonly records: ReadonlyArray<InboxRecord>;
  readonly finds: Readonly<Partial<Record<string, FoundTasks>>>;
  readonly reads: Readonly<Partial<Record<string, TaskRead>>>;
};

export type TaskFindsState = {
  readonly taskFinds: Readonly<Partial<Record<WorkspaceId, TaskFinds>>>;
};

export const taskFindsInitialState: TaskFindsState = {
  taskFinds: {},
};
