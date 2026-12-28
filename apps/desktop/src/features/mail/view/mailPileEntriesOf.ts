import { mailEntryOf } from './mailEntryOf';
import type { MailEntry } from './mailEntryTypes';
import { mailUidKeyOf } from './mailUidKeyOf';
import type { MailKnownSender, MailViewRow } from './mailViewTypes';

type Params = {
  readonly row: MailViewRow;
  readonly senders: ReadonlyMap<string, MailKnownSender>;
  readonly now: number;
};

export const mailPileEntriesOf = ({ row, senders, now }: Params): ReadonlyArray<MailEntry> => {
  if (row.kind !== 'news') {
    return [mailEntryOf({ row, senders, now })];
  }
  return [...row.mails]
    .sort((left, right) => right.at - left.at)
    .map((message) =>
      mailEntryOf({
        row: {
          ...row,
          kind: row.closedIds.includes(message.id) ? 'private' : row.kind,
          mails: [message],
          sender: message.from,
        },
        key: `${row.hash}:${mailUidKeyOf({ message })}`,
        senders,
        now,
      }),
    );
};
