import type { MailMessage } from '@goodboy/types';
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
  const next = row.mails.findIndex((mail, index) => index > at && mail.box === 'inbox');
  const newer = row.mails[next];
  if (at < 0 || newer === undefined) {
    return entry;
  }
  const mails = row.mails.slice(0, next);
  const lastMailAt = Math.min(Math.max(...mails.map((mail) => mail.at)), newer.at - 1);
  const sender = message.box === 'inbox' ? message.from : row.sender;
  return mailEntryOf({ row: { ...row, mails, sender, lastMailAt }, imitation, senders, now });
};
