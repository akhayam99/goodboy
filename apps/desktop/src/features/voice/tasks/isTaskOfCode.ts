import type { InboxRecord } from '../../inbox/types';

type Params = {
  readonly record: InboxRecord;
  readonly code: string;
};

export const isTaskOfCode = ({ record, code }: Params): boolean => {
  const said = code.trim().toLowerCase();
  const identifier = record.identifier.toLowerCase();
  return (
    identifier === said ||
    record.url.toLowerCase() === said ||
    (said.startsWith('#') && identifier.endsWith(said))
  );
};
