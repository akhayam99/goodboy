import { instantOf } from '../../shared/utils/compareIsoDesc';
import type { InboxRecord } from './types';

type Params = {
  readonly records: ReadonlyArray<InboxRecord>;
  readonly key: string | null;
};

export const newestRecordOf = ({ records, key }: Params): InboxRecord | null =>
  records
    .filter((record) => record.key === key)
    .reduce<InboxRecord | null>(
      (newest, record) =>
        newest === null ||
        instantOf({ iso: record.updatedAt }) > instantOf({ iso: newest.updatedAt })
          ? record
          : newest,
      null,
    );
