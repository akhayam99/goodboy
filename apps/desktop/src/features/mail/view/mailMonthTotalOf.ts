import { MAIL_WORDS } from '../rules/mailWords';
import { amountLabelOf } from './amountLabelOf';
import { isPaymentMail } from './isPaymentMail';
import { mailAmountOf } from './mailAmountOf';
import type { MailTotal, MailViewRow } from './mailViewTypes';
import { mailWordingOf } from './mailWordingOf';
import { moneyWayOf } from './moneyWayOf';

type Params = {
  readonly rows: ReadonlyArray<MailViewRow>;
  readonly now: number;
};

type RowParams = { readonly row: MailViewRow };

const isReceipt = ({ row }: RowParams): boolean => {
  const message = row.mails.at(-1);
  if (message === undefined || row.turn !== 'done') {
    return false;
  }
  if (row.kind !== 'money' && !isPaymentMail({ message })) {
    return false;
  }
  const way = moneyWayOf({ message });
  if (way !== null) {
    return way === 'out';
  }
  return MAIL_WORDS.receipt.test(message.subject) || MAIL_WORDS.invoice.test(message.subject);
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
