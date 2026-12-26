import type { MailMessage } from '@goodboy/types';
import { ownTextOf } from '../rules/ownTextOf';
import { amountLabelOf } from './amountLabelOf';
import { lastHostEventOf } from './lastHostEventOf';
import { mailAmountOf } from './mailAmountOf';
import type { MailViewRow } from './mailViewTypes';
import { mailWordingOf } from './mailWordingOf';

type Params = { readonly row: MailViewRow };

type TextParams = { readonly message: MailMessage };

const MAX_LINE = 160;
const GREETING = /^(?:hi|hello|hey|dear|ciao|buongiorno|salve)\b[^\n]{0,60}[,!.]?$/i;
const PRIVATE_LINE = 'Closed. Read it in your mail app.';

const firstWordsOf = ({ message }: TextParams): string => {
  const lines = ownTextOf({ text: message.text })
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
  const opened = lines.length > 1 && GREETING.test(lines[0] ?? '') ? lines.slice(1) : lines;
  const firstName = message.from.name.split(' ')[0] ?? '';
  const isSigned = opened.length > 1 && opened.at(-1) === firstName;
  const body = isSigned ? opened.slice(0, -1) : opened;
  const line = body.join(' ').slice(0, MAX_LINE);
  return `${line.charAt(0).toUpperCase()}${line.slice(1)}`;
};

export const mailLineOf = ({ row }: Params): string => {
  if (row.kind === 'private') {
    return PRIVATE_LINE;
  }
  const message = row.mails.filter((mail) => mail.box === 'inbox').at(-1) ?? row.mails.at(-1);
  if (message === undefined) {
    return '';
  }
  if (row.kind === 'money' && row.turn === 'yours') {
    const amount = mailAmountOf({ text: mailWordingOf({ message }) });
    if (amount !== null) {
      return `${amountLabelOf(amount)} to pay`;
    }
  }
  if (row.kind === 'code' && lastHostEventOf({ mails: row.mails })?.kind === 'review') {
    const asker = row.mails[0]?.from.name ?? '';
    const more = row.mails.length - 1;
    const since = more > 0 ? ` ${more} more ${more === 1 ? 'mail' : 'mails'} since` : '';
    return `${asker === '' ? 'Someone' : asker} asked for your review.${since}`;
  }
  return firstWordsOf({ message });
};
