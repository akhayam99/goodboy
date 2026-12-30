import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import type { InboxRecord } from './types';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
};

export const knownRecordsOf = ({ state, workspaceId }: Params): ReadonlyArray<InboxRecord> => {
  const listed = state.inboxRecordIndex[workspaceId] ?? [];
  const found = state.taskFinds[workspaceId]?.records ?? [];
  if (found.length === 0) {
    return listed;
  }
  const known = new Map(listed.map((record) => [record.key, record]));
  for (const record of found) {
    const held = known.get(record.key);
    if (held === undefined || record.updatedAt > held.updatedAt) {
      known.set(record.key, record);
    }
  }
  return [...known.values()];
};
