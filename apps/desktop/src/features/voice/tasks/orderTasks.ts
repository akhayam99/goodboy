import type { InboxRecord } from '../../inbox/types';
import { taskFitOf } from './taskFitOf';
import type { TaskPhrase } from './types';

type Params = {
  readonly records: ReadonlyArray<InboxRecord>;
  readonly phrases: ReadonlyArray<TaskPhrase>;
};

type AtParams = {
  readonly record: InboxRecord;
};

const updatedMsOf = ({ record }: AtParams): number => {
  const at = Date.parse(record.updatedAt);
  return Number.isNaN(at) ? 0 : at;
};

export const orderTasks = ({ records, phrases }: Params): ReadonlyArray<InboxRecord> =>
  records
    .map((record) => ({
      record,
      rank: taskFitOf({ record, phrases }).place === 'title' ? 0 : 1,
      at: updatedMsOf({ record }),
    }))
    .sort((a, b) => (a.rank === b.rank ? b.at - a.at : a.rank - b.rank))
    .map(({ record }) => record);
