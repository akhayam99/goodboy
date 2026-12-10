import type { WorkspaceId } from '@goodboy/types';
import type { NewTaskRow } from '../../../features/inbox/newTaskRow';
import type { TaskArrivals } from '../../../features/inbox/taskArrivals';

export type TaskArrivalsState = {
  readonly taskArrivals: Readonly<Record<WorkspaceId, TaskArrivals>>;
  readonly taskNewKeys: Readonly<Record<WorkspaceId, ReadonlyArray<string>>>;
  readonly taskFeedLoading: Readonly<Record<WorkspaceId, boolean>>;
  readonly taskNewRows: Readonly<Record<WorkspaceId, ReadonlyArray<NewTaskRow>>>;
};

export const taskArrivalsInitialState: TaskArrivalsState = {
  taskArrivals: {},
  taskNewKeys: {},
  taskFeedLoading: {},
  taskNewRows: {},
};
