import { codeFactOf } from './codeFactOf';
import { isParcelMail } from './isParcelMail';
import { isPaymentMail } from './isPaymentMail';
import { meetingFactOf } from './meetingFactOf';
import { moneyFactOf } from './moneyFactOf';
import { parcelFactOf } from './parcelFactOf';
import type { MailFact, MailViewRow } from './mailViewTypes';

type Params = {
  readonly row: MailViewRow;
  readonly now: number;
};

export const mailFactOf = ({ row, now }: Params): MailFact | null => {
  const message = row.mails.at(-1);
  if (message === undefined) {
    return null;
  }
  if (row.kind === 'meeting') {
    return meetingFactOf({ message, now });
  }
  if (row.kind === 'code') {
    return codeFactOf({ mails: row.mails });
  }
  if (row.kind === 'money') {
    return moneyFactOf({ message, isDue: row.turn === 'yours' });
  }
  if (isParcelMail({ message })) {
    return parcelFactOf({ message, now });
  }
  return isPaymentMail({ message }) ? moneyFactOf({ message, isDue: false }) : null;
};
