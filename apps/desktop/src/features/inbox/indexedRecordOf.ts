import { brandId, type WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import type { InboxRecord } from './types';

type Params = {
  readonly state: AppStore;
  readonly recordKey: string;
};

export type IndexedRecord = {
  readonly workspaceId: WorkspaceId;
  readonly record: InboxRecord;
};

export const indexedRecordOf = ({ state, recordKey }: Params): IndexedRecord | null => {
  for (const [workspaceId, records] of Object.entries(state.inboxRecordIndex)) {
    const record = records.find((candidate) => candidate.key === recordKey);
    if (record !== undefined) {
      return { workspaceId: brandId<WorkspaceId>({ value: workspaceId }), record };
    }
  }
  return null;
};
