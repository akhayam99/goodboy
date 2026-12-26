import type { MailMessage } from '@goodboy/types';
import { amountLabelOf } from './amountLabelOf';
import { MAIL_FACT_WORDS } from './MAIL_FACT_WORDS';
import { mailAmountOf } from './mailAmountOf';
import type { MailFact } from './mailViewTypes';
import { mailWordingOf } from './mailWordingOf';

type Params = {
  readonly message: MailMessage;
  readonly isDue: boolean;
};

export const moneyFactOf = ({ message, isDue }: Params): MailFact | null => {
  const words = mailWordingOf({ message });
  const amount = mailAmountOf({ text: words });
  if (amount === null) {
    return null;
  }
  const label = amountLabelOf(amount);
  if (isDue) {
    const { name, address } = message.from;
    return { big: label, small: `To pay, ${name === '' ? address : name}`, step: null };
  }
  if (MAIL_FACT_WORDS.incoming.test(words)) {
    const sender = MAIL_FACT_WORDS.sentBy.exec(words)?.[1];
    return {
      big: `+${label}`,
      small: sender === undefined ? message.subject : `From ${sender}`,
      step: null,
    };
  }
  const payee = MAIL_FACT_WORDS.paidTo.exec(words)?.[1];
  return {
    big: label,
    small: payee === undefined ? message.subject : `Paid to ${payee}`,
    step: null,
  };
};
