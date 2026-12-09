import { isForMeRecord } from './isForMeRecord';
import type { InboxRecord } from './types';

type Params = {
  readonly record: InboxRecord;
  readonly isStarred: boolean;
};

export const isNewTaskCandidate = ({ record, isStarred }: Params): boolean =>
  record.kind === 'error' || isForMeRecord({ record, isStarred });
