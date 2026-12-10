import type { WorkspaceId } from '@goodboy/types';
import type { InboxProvider } from '../../../features/inbox/types';
import type { NewTaskRow } from '../../../features/inbox/newTaskRow';
import type { TaskArrivals } from '../../../features/inbox/taskArrivals';

export type TaskArrivalsState = {
  readonly taskArrivals: Readonly<Record<WorkspaceId, TaskArrivals>>;
  readonly taskNewKeys: Readonly<Record<WorkspaceId, ReadonlyArray<string>>>;
  readonly taskFeedLoading: Readonly<Record<WorkspaceId, boolean>>;
  readonly taskFeedFailed: Readonly<Record<WorkspaceId, ReadonlyArray<InboxProvider>>>;
  readonly taskFeedRetries: Readonly<Record<WorkspaceId, number>>;
  readonly taskNewRows: Readonly<Record<WorkspaceId, ReadonlyArray<NewTaskRow>>>;
};

export const taskArrivalsInitialState: TaskArrivalsState = {
  taskArrivals: {},
  taskNewKeys: {},
  taskFeedLoading: {},
  taskFeedFailed: {},
  taskFeedRetries: {},
  taskNewRows: {},
};
