import type { WorkspaceId } from '@goodboy/types';
import type { InboxRecord } from '../../../features/inbox/types';
import type { SliceDeps } from '../../slice-types';

type PublishParams = {
  readonly workspaceId: WorkspaceId;
  readonly records: ReadonlyArray<InboxRecord>;
};

export const createInboxIndexSlice = ({ set }: SliceDeps) => ({
  publishInboxRecords: ({ workspaceId, records }: PublishParams): void =>
    set((state) =>
      state.inboxRecordIndex[workspaceId] === records
        ? {}
        : { inboxRecordIndex: { ...state.inboxRecordIndex, [workspaceId]: records } },
    ),
});
export { inboxIndexInitialState } from './state';
