import { mailEntryOf } from './mailEntryOf';
import type { MailEntry } from './mailEntryTypes';
import { mailUidKeyOf } from './mailUidKeyOf';
import type { MailViewRow } from './mailViewTypes';

type Params = {
  readonly row: MailViewRow;
  readonly now: number;
};

export const mailPileEntriesOf = ({ row, now }: Params): ReadonlyArray<MailEntry> => {
  if (row.kind !== 'news') {
    return [mailEntryOf({ row, now })];
  }
  return [...row.mails]
    .sort((left, right) => right.at - left.at)
    .map((message) =>
      mailEntryOf({
        row: { ...row, mails: [message], sender: message.from },
        key: `${row.hash}:${mailUidKeyOf({ message })}`,
        now,
      }),
    );
};
