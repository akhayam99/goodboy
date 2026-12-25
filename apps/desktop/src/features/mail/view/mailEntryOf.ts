import { formatAge } from '../../../shared/utils/time/formatAge';
import { ownTextOf } from '../rules/ownTextOf';
import { mailActionLabelOf } from './mailActionLabelOf';
import { mailAgeOf } from './mailAgeOf';
import { mailDueOf } from './mailDueOf';
import type { MailEntry } from './mailEntryTypes';
import { mailFaceOf } from './mailFaceOf';
import { mailFactOf } from './mailFactOf';
import { mailLineOf } from './mailLineOf';
import { mailSubjectTextOf } from './mailSubjectTextOf';
import { mailTitleOf } from './mailTitleOf';
import type { MailImitation, MailViewRow } from './mailViewTypes';

type Params = {
  readonly row: MailViewRow;
  readonly imitation?: MailImitation | null;
  readonly key?: string;
  readonly now: number;
};

export const mailEntryOf = ({ row, imitation = null, key = row.hash, now }: Params): MailEntry => {
  const at = Math.max(...row.mails.map((mail) => mail.at));
  const message = row.mails.filter((mail) => mail.box === 'inbox').at(-1);
  const isDueRead = row.turn === 'yours' && row.kind !== 'private' && message !== undefined;
  return {
    key,
    hash: row.hash,
    row,
    face: mailFaceOf({ row, isImitation: imitation !== null }),
    title: mailTitleOf({ row }),
    subject: mailSubjectTextOf({ row }),
    line: mailLineOf({ row }),
    age: mailAgeOf({ at, now }),
    ago: formatAge({ from: at, now }),
    due: isDueRead ? mailDueOf({ text: ownTextOf({ text: message.text }) }) : null,
    action: row.turn === 'yours' ? mailActionLabelOf({ work: row.work }) : null,
    fact: imitation === null && row.kind !== 'private' ? mailFactOf({ row, now }) : null,
    imitation,
  };
};
