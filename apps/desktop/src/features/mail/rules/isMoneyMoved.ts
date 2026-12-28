import { MAIL_MONEY_WORDS } from './MAIL_MONEY_WORDS';
import { mailMoneyWayOf } from './mailMoneyWayOf';

type Params = { readonly subject: string };

export const isMoneyMoved = ({ subject }: Params): boolean =>
  mailMoneyWayOf({ subject, text: '' }) !== null ||
  (MAIL_MONEY_WORDS.settled.test(subject) && !MAIL_MONEY_WORDS.stopped.test(subject));
