import type { InboxRecord } from './types';

type Params = {
  readonly records: ReadonlyArray<Pick<InboxRecord, 'key'>>;
  readonly newKeys?: ReadonlySet<string>;
};

export const newCountWord = ({ records, newKeys }: Params): string => {
  const arrived = records.filter((record) => newKeys?.has(record.key) === true).length;
  return arrived === 0 ? '' : `${arrived.toLocaleString('en-US')} new`;
};
