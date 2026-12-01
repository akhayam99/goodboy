import { placeholderRecordOf } from '../integrations/starred/placeholderRecordOf';
import type { InboxRecord } from './types';
import type { StarredRow } from './useInboxStars';

type Params = {
  readonly rows: ReadonlyArray<StarredRow>;
  readonly record: InboxRecord;
};

export const starredRowOf = ({ rows, record }: Params): StarredRow | undefined =>
  rows.find(
    (candidate) =>
      candidate.record?.key === record.key ||
      placeholderRecordOf(candidate.issue)?.key === record.key,
  );
