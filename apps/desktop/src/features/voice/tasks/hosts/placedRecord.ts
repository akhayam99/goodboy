import type { InboxRecord } from '../../../inbox/types';

type Params = {
  readonly record: InboxRecord;
  readonly place: string;
};

export const placedRecord = ({ record, place }: Params): InboxRecord => ({
  ...record,
  key: `${record.provider}:${record.kind}:${place}${record.identifier}`,
  identifier: `${place.split('/').at(-1) ?? place} ${record.identifier}`,
});
