import { isAssignedRecord } from '../../inbox/isForMeRecord';
import type { InboxRecord } from '../../inbox/types';

type Params = {
  readonly record: InboxRecord;
};

export const isOpenTrackerTask = ({ record }: Params): boolean =>
  record.kind === 'issue' && record.state !== 'done' && isAssignedRecord({ record });
