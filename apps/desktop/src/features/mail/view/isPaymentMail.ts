import type { MailMessage } from '@goodboy/types';
import { MAIL_FACT_WORDS } from './MAIL_FACT_WORDS';
import { mailAmountOf } from './mailAmountOf';
import { mailWordingOf } from './mailWordingOf';
import { moneyWayOf } from './moneyWayOf';

type Params = { readonly message: MailMessage };

export const isPaymentMail = ({ message }: Params): boolean => {
  if (mailAmountOf({ text: mailWordingOf({ message }) }) === null) {
    return false;
  }
  return MAIL_FACT_WORDS.payment.test(message.subject) || moneyWayOf({ message }) !== null;
};
