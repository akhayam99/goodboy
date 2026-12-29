import type { AppStore } from '../../../store/store';
import { indexedRecordOf } from '../../inbox/indexedRecordOf';
import { knownRecordsOf } from '../../inbox/knownRecordsOf';
import { newestRecordOf } from '../../inbox/newestRecordOf';
import type { InboxRecord } from '../../inbox/types';
import { trackerItemsOf } from './trackerItemsOf';

type Params = {
  readonly state: AppStore;
  readonly id: string;
};

export const taskRecordOf = ({ state, id }: Params): InboxRecord | null => {
  const workspaceId = state.currentWorkspaceId;
  const here = [
    ...trackerItemsOf({ state }).map(({ record }) => record),
    ...(workspaceId === null ? [] : knownRecordsOf({ state, workspaceId })),
  ];
  return (
    newestRecordOf({ records: here, key: id }) ??
    indexedRecordOf({ state, recordKey: id })?.record ??
    null
  );
};
