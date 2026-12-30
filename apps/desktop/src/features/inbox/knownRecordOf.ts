import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { knownRecordsOf } from './knownRecordsOf';
import type { InboxRecord } from './types';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
  readonly recordKey: string;
};

export const knownRecordOf = ({ state, workspaceId, recordKey }: Params): InboxRecord | null =>
  knownRecordsOf({ state, workspaceId }).find(({ key }) => key === recordKey) ?? null;
