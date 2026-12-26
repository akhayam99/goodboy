import type { MailMessage } from '@goodboy/types';
import { MAIL_FACT_WORDS } from './MAIL_FACT_WORDS';
import { mailAmountOf } from './mailAmountOf';
import { mailWordingOf } from './mailWordingOf';

type Params = { readonly message: MailMessage };

export const isPaymentMail = ({ message }: Params): boolean => {
  const words = mailWordingOf({ message });
  return MAIL_FACT_WORDS.payment.test(words) && mailAmountOf({ text: words }) !== null;
};
