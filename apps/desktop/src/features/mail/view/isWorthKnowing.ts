import { isOutreachMail } from '../rules/isOutreachMail';
import { ownTextOf } from '../rules/ownTextOf';
import { isParcelMail } from './isParcelMail';
import { isPaymentMail } from './isPaymentMail';
import { lastHostEventOf } from './lastHostEventOf';
import type { MailViewRow } from './mailViewTypes';

type Params = {
  readonly row: MailViewRow;
  readonly now: number;
};

const RECENT_MS = 3 * 24 * 60 * 60 * 1000;

export const isWorthKnowing = ({ row, now }: Params): boolean => {
  const message = row.mails.at(-1);
  if (row.turn !== 'done' || message === undefined) {
    return false;
  }
  if (row.kind === 'meeting') {
    return true;
  }
  if (now - row.lastMailAt > RECENT_MS || row.kind === 'news' || row.kind === 'private') {
    return false;
  }
  if (row.kind === 'code') {
    const kind = lastHostEventOf({ mails: row.mails })?.kind;
    return kind === 'closed' || kind === 'passed';
  }
  if (row.kind === 'money' || isParcelMail({ message }) || isPaymentMail({ message })) {
    return true;
  }
  const isOutreach =
    row.isFirstContact &&
    isOutreachMail({ subject: message.subject, text: ownTextOf({ text: message.text }) });
  return row.kind === 'person' && message.box === 'inbox' && !isOutreach;
};
