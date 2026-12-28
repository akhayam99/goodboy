import { formatAge } from '../../../shared/utils/time/formatAge';
import { ownTextOf } from '../rules/ownTextOf';
import { mailActionLabelOf } from './mailActionLabelOf';
import { mailAgeOf } from './mailAgeOf';
import { mailDueOf } from './mailDueOf';
import type { MailEntry } from './mailEntryTypes';
import { mailFaceOf } from './mailFaceOf';
import { mailFactOf } from './mailFactOf';
import { mailLineOf } from './mailLineOf';
import { mailSenderShownOf } from './mailSenderShownOf';
import { mailSubjectTextOf } from './mailSubjectTextOf';
import { mailTitleOf } from './mailTitleOf';
import type { MailImitation, MailKnownSender, MailViewRow } from './mailViewTypes';

type Params = {
  readonly row: MailViewRow;
  readonly imitation?: MailImitation | null;
  readonly senders?: ReadonlyMap<string, MailKnownSender>;
  readonly key?: string;
  readonly now: number;
};

const NO_SENDERS: ReadonlyMap<string, MailKnownSender> = new Map();

export const mailEntryOf = ({
  row: given,
  imitation = null,
  senders = NO_SENDERS,
  key = given.hash,
  now,
}: Params): MailEntry => {
  const message = given.mails.filter((mail) => mail.box === 'inbox').at(-1);
  const isRefuted = message?.isReported === true && !message.isVerified;
  const known =
    imitation === null && !isRefuted
      ? (senders.get(given.sender.address.toLowerCase()) ?? null)
      : null;
  const row = { ...given, sender: mailSenderShownOf({ sender: given.sender, known }) };
  const at = Math.max(...row.mails.map((mail) => mail.at));
  const isDueRead = row.turn === 'yours' && row.kind !== 'private' && message !== undefined;
  return {
    key,
    hash: row.hash,
    row,
    face: mailFaceOf({ row, known, isImitation: imitation !== null }),
    title: mailTitleOf({ row }),
    subject: mailSubjectTextOf({ row }),
    line: mailLineOf({ row }),
    age: mailAgeOf({ at, now }),
    ago: formatAge({ from: at, now }),
    due: isDueRead ? mailDueOf({ text: ownTextOf({ text: message.text }) }) : null,
    action: row.turn === 'yours' ? mailActionLabelOf({ work: row.work }) : null,
    fact: imitation === null && row.kind !== 'private' ? mailFactOf({ row, now }) : null,
    imitation,
    isLocked: message !== undefined && row.lockedIds.includes(message.id),
  };
};
