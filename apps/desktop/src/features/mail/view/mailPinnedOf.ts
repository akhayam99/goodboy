import type { MailMessage } from '@goodboy/types';
import { isMailRowClosed } from './isMailRowClosed';
import { mailEntryOf } from './mailEntryOf';
import type { MailEntry } from './mailEntryTypes';
import { mailIndexIn } from './mailIndexIn';
import type { MailKnownSender } from './mailViewTypes';

type Params = {
  readonly entry: MailEntry;
  readonly message: MailMessage;
  readonly senders: ReadonlyMap<string, MailKnownSender>;
  readonly now: number;
};

export const mailPinnedOf = ({ entry, message, senders, now }: Params): MailEntry => {
  const { row, imitation } = entry;
  const at = mailIndexIn({ mails: row.mails, message });
  const isSent = message.box === 'sent';
  const next = row.mails.findIndex((mail, index) => index > at && (isSent || mail.box === 'inbox'));
  const newer = row.mails[next];
  if (at < 0 || newer === undefined) {
    return entry;
  }
  const mails = row.mails.slice(0, next);
  const lastMailAt = Math.min(Math.max(...mails.map((mail) => mail.at)), newer.at - 1);
  const sender = message.box === 'inbox' ? message.from : row.sender;
  const kind = isMailRowClosed({ mails, closedIds: row.closedIds }) ? 'private' : row.kind;
  return mailEntryOf({
    row: { ...row, kind, mails, sender, lastMailAt },
    imitation,
    senders,
    now,
  });
};
