import type { WorkspaceId } from '@goodboy/types';
import type { InboxRecord } from '../../../features/inbox/types';
import { taskFindsInitialState, type TaskFindsState } from '../task-finds/state';

export type InboxIndexState = TaskFindsState & {
  readonly inboxRecordIndex: Readonly<Record<WorkspaceId, ReadonlyArray<InboxRecord>>>;
};

export const inboxIndexInitialState: InboxIndexState = {
  inboxRecordIndex: {},
  ...taskFindsInitialState,
};
