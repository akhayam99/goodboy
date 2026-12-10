import type { InboxProvider, InboxRecord } from './types';

type Params = {
  readonly record: InboxRecord;
};

export type NewTaskRow = Readonly<{
  key: string;
  provider: InboxProvider;
  identifier: string;
  title: string;
  context: string;
  isError: boolean;
  isOpenable: boolean;
}>;

export const newTaskRowOf = ({ record }: Params): NewTaskRow => ({
  key: record.key,
  provider: record.provider,
  identifier: record.identifier,
  title: record.title,
  context: record.context,
  isError: record.kind === 'error',
  isOpenable: record.url !== '',
});
