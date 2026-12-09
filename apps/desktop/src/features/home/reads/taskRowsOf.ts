import type { InboxProvider, InboxRecord } from '../../inbox/types';

type Params = {
  readonly records: ReadonlyArray<InboxRecord>;
  readonly newKeys: ReadonlyArray<string>;
  readonly limit: number;
};

export type TaskRow = Readonly<{
  key: string;
  provider: InboxProvider;
  identifier: string;
  title: string;
  context: string;
  isError: boolean;
  isOpenable: boolean;
}>;

export type TaskRows = Readonly<{
  total: number;
  errorCount: number;
  rows: ReadonlyArray<TaskRow>;
  errorRows: ReadonlyArray<TaskRow>;
}>;

export const taskRowsOf = ({ records, newKeys, limit }: Params): TaskRows => {
  const fresh = new Set(newKeys);
  const all = records
    .filter((record) => fresh.has(record.key))
    .map((record): TaskRow => ({
      key: record.key,
      provider: record.provider,
      identifier: record.identifier,
      title: record.title,
      context: record.context,
      isError: record.kind === 'error',
      isOpenable: record.url !== '',
    }));
  const errors = all.filter((row) => row.isError);
  const cap = Math.max(0, limit);
  return {
    total: all.length,
    errorCount: errors.length,
    rows: all.slice(0, cap),
    errorRows: errors.slice(0, cap),
  };
};
