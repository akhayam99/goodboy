import type { MailMessage } from '@goodboy/types';
import { amountLabelOf } from './amountLabelOf';
import { MAIL_MONEY_WORDS } from '../rules/MAIL_MONEY_WORDS';
import { MAIL_FACT_WORDS } from './MAIL_FACT_WORDS';
import { mailAmountOf } from './mailAmountOf';
import type { MailFact } from './mailViewTypes';
import { mailWordingOf } from './mailWordingOf';
import { moneyWayOf } from './moneyWayOf';

type Params = {
  readonly message: MailMessage;
  readonly isDue: boolean;
};

const MINUS = '\u2212';

export const moneyFactOf = ({ message, isDue }: Params): MailFact | null => {
  const words = mailWordingOf({ message });
  const amount = mailAmountOf({ text: words });
  if (amount === null) {
    return null;
  }
  const label = amountLabelOf(amount);
  if (isDue && MAIL_MONEY_WORDS.back.test(message.subject)) {
    return { big: label, small: message.subject, step: null };
  }
  if (isDue) {
    const { name, address } = message.from;
    return { big: label, small: `To pay, ${name === '' ? address : name}`, step: null };
  }
  const way = moneyWayOf({ message });
  if (way === null) {
    return { big: label, small: message.subject, step: null };
  }
  if (way === 'in') {
    const sender = (MAIL_FACT_WORDS.sentBy.exec(words) ?? MAIL_FACT_WORDS.gotFrom.exec(words))?.[1];
    return {
      big: `+${label}`,
      small: sender === undefined ? message.subject : `From ${sender}`,
      step: null,
    };
  }
  const payee = MAIL_FACT_WORDS.paidTo.exec(words)?.[1];
  return {
    big: `${MINUS}${label}`,
    small: payee === undefined ? message.subject : `Paid to ${payee}`,
    step: null,
  };
};
