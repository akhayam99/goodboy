import { isPaymentMail } from './isPaymentMail';
import type { MailPileName, MailViewRow } from './mailViewTypes';

type Params = { readonly row: MailViewRow };

export const mailPileNameOf = ({ row }: Params): MailPileName => {
  if (row.turn === 'theirs') {
    return 'waiting';
  }
  if (row.kind === 'news') {
    return 'news';
  }
  const message = row.mails.at(-1);
  if (row.kind === 'money' || (message !== undefined && isPaymentMail({ message }))) {
    return 'receipts';
  }
  return row.kind === 'notice' || row.kind === 'code' || row.kind === 'private'
    ? 'notices'
    : 'other';
};
