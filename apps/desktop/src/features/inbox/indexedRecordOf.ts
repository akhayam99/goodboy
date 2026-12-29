import { brandId, type WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { knownRecordOf } from './knownRecordOf';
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
  const ids = new Set<string>([
    ...(state.currentWorkspaceId === null ? [] : [state.currentWorkspaceId]),
    ...Object.keys(state.inboxRecordIndex),
    ...Object.keys(state.taskFinds),
  ]);
  for (const id of ids) {
    const workspaceId = brandId<WorkspaceId>({ value: id });
    const record = knownRecordOf({ state, workspaceId, recordKey });
    if (record !== null) {
      return { workspaceId, record };
    }
  }
  return null;
};
