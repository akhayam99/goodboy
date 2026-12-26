import { mailMonthTotalOf } from './mailMonthTotalOf';
import type { MailPile, MailPileName, MailSender, MailViewRow } from './mailViewTypes';

type Params = {
  readonly name: MailPileName;
  readonly rows: ReadonlyArray<MailViewRow>;
  readonly allRows: ReadonlyArray<MailViewRow>;
  readonly now: number;
};

const SHOWN_SENDERS = 3;

export const mailPileOf = ({ name, rows, allRows, now }: Params): MailPile => {
  const incoming = rows
    .flatMap((row) => row.mails)
    .filter((mail) => mail.box === 'inbox')
    .sort((left, right) => right.at - left.at);
  const senders = new Map<string, MailSender>();
  for (const { from } of incoming) {
    const address = from.address.toLowerCase();
    senders.set(address, senders.get(address) ?? from);
  }
  return {
    name,
    rows,
    count: rows.reduce((sum, row) => sum + row.mails.length, 0),
    senders: [...senders.values()].slice(0, SHOWN_SENDERS),
    monthTotal: name === 'receipts' ? mailMonthTotalOf({ rows: allRows, now }) : null,
  };
};
