import { formatIntl } from '../../../shared/utils/time/formatIntl';
import { countNoun } from '../../../shared/utils/countNoun';
import type { MailPile } from './mailViewTypes';

type Params = { readonly pile: MailPile };

const sendersOf = ({ pile }: Params): number =>
  new Set(
    pile.rows.flatMap((row) =>
      row.mails
        .filter((mail) => mail.box === 'inbox')
        .map((mail) => mail.from.address.toLowerCase()),
    ),
  ).size;

export const mailPileNoteOf = ({ pile }: Params): string => {
  if (pile.name === 'receipts') {
    return pile.monthTotal === null ? '' : `${pile.monthTotal.label} this month`;
  }
  if (pile.name === 'waiting') {
    const latest = pile.rows[0];
    if (latest === undefined) {
      return '';
    }
    const name = latest.sender.name === '' ? latest.sender.address : latest.sender.name;
    const day = formatIntl({ at: latest.lastMailAt, options: { weekday: 'long' } });
    return `${name}, since ${day}`;
  }
  const codes = pile.rows.filter((row) => row.kind === 'private').length;
  if (pile.name === 'notices' && codes > 0) {
    return `${countNoun({ count: codes, one: 'code', many: 'codes' })}, closed to agents`;
  }
  return countNoun({ count: sendersOf({ pile }), one: 'sender', many: 'senders' });
};
