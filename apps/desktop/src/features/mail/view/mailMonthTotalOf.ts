import { mailMoneyStateOf } from '../rules/mailMoneyStateOf';
import { phrasePatternOf } from '../rules/phrasePatternOf';
import { amountLabelOf } from './amountLabelOf';
import { isPaymentMail } from './isPaymentMail';
import { mailAmountOf } from './mailAmountOf';
import type { MailTotal, MailViewRow } from './mailViewTypes';
import { mailWordingOf } from './mailWordingOf';
import { mailMoneyWaysOf } from '../rules/mailMoneyWaysOf';
import { ownTextOf } from '../rules/ownTextOf';

type Params = {
  readonly rows: ReadonlyArray<MailViewRow>;
  readonly now: number;
};

type RowParams = { readonly row: MailViewRow };

const PAPER = phrasePatternOf({
  phrases: ['receipt|ricevuta|quietanza|quittung|(?<!paiement |virement )re[cç]u|recibo'],
});

const isReceipt = ({ row }: RowParams): boolean => {
  const message = row.mails.at(-1);
  if (message === undefined || row.turn !== 'done') {
    return false;
  }
  if (row.kind !== 'money' && !isPaymentMail({ message })) {
    return false;
  }
  if (mailMoneyStateOf({ mail: message }) === 'open') {
    return false;
  }
  const { subject, text } = message;
  const ways = mailMoneyWaysOf({ subject, text: ownTextOf({ text }) });
  return ways.size === 0 ? PAPER.test(subject) : !ways.has('in');
};

export const mailMonthTotalOf = ({ rows, now }: Params): MailTotal | null => {
  const month = new Date(now);
  month.setDate(1);
  month.setHours(0, 0, 0, 0);
  const amounts = rows
    .filter((row) => row.lastMailAt >= month.getTime() && isReceipt({ row }))
    .map(
      (row) =>
        row.mails
          .map((message) => mailAmountOf({ text: mailWordingOf({ message }) }))
          .filter((amount) => amount !== null)
          .at(-1) ?? null,
    );
  const currency = amounts[0]?.currency;
  if (currency === undefined) {
    return null;
  }
  if (amounts.some((amount) => amount === null || amount.currency !== currency)) {
    return null;
  }
  const cents = amounts.reduce((sum, amount) => sum + (amount?.cents ?? 0), 0);
  return { cents, currency, label: amountLabelOf({ cents, currency }) };
};
