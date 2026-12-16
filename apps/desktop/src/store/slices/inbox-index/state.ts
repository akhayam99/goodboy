import type { WorkspaceId } from '@goodboy/types';
import type { InboxRecord } from '../../../features/inbox/types';

export type InboxIndexState = {
  readonly inboxRecordIndex: Readonly<Record<WorkspaceId, ReadonlyArray<InboxRecord>>>;
};

export const inboxIndexInitialState: InboxIndexState = {
  inboxRecordIndex: {},
};
