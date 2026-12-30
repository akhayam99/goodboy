import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import type { MailMessage } from '@goodboy/types';
import { ownTextOf } from '../rules/ownTextOf';
import { mailOpenedOf } from '../view/mailOpenedOf';
import { cleanAnswerText } from './cleanAnswerText';
import { cutText } from '../../../shared/utils/maskSecrets/cutText';
import { maskMailSecrets } from '../../../shared/utils/maskSecrets/maskMailSecrets';

type Params = { readonly mails: ReadonlyArray<MailMessage> };

type QuotedParams = {
  readonly message: MailMessage;
  readonly isOpened: boolean;
};

type Quoted = {
  readonly message: MailMessage;
  readonly text: string;
  readonly isCut: boolean;
};

type Kept = {
  readonly quotes: ReadonlyArray<Quoted>;
  readonly left: number;
};

const MAX_OPENED = 8000;
const MAX_OTHER = 1500;
const MAX_ALL = 14_000;
const MAX_HOSTS = 10;

const quotedOf = ({ message, isOpened }: QuotedParams): Quoted => {
  const { from, subject, at } = message;
  const own = isOpened ? message.text : ownTextOf({ text: message.text });
  const hosts = message.linkHosts.slice(0, MAX_HOSTS).join(', ');
  const whole = cleanAnswerText({
    text: [
      `From: ${from.name} <${from.address}>`,
      `Date: ${new Date(at).toISOString().slice(0, 10)}`,
      `Subject: ${subject}`,
      ...(hosts === '' ? [] : [`Its links go to: ${hosts}`]),
      '',
      own,
    ].join('\n'),
  });
  const max = isOpened ? MAX_OPENED : MAX_OTHER;
  return {
    message,
    text: cutText({ text: maskMailSecrets({ text: whole }), max }),
    isCut: message.isTextCut || whole.length > max,
  };
};

export const mailThreadQuoteOf = ({ mails }: Params): string => {
  const opened = mailOpenedOf({ row: { mails } });
  if (opened === null) {
    return '';
  }
  const main = quotedOf({ message: opened, isOpened: true });
  const { quotes } = mails
    .filter((message) => message !== opened)
    .reduceRight<Kept>(
      (state, message) => {
        const quoted = quotedOf({ message, isOpened: false });
        return state.left < quoted.text.length
          ? { ...state, left: 0 }
          : { quotes: [...state.quotes, quoted], left: state.left - quoted.text.length };
      },
      { quotes: [], left: MAX_ALL - main.text.length },
    );
  const shown = [main, ...quotes].sort((a, b) => a.message.at - b.message.at);
  const missing = mails.length - shown.length;
  return [
    ...(missing === 0 ? [] : [`Older mails of this conversation left out: ${missing}.`]),
    ...(main.isCut ? ['The end of the newest mail is left out.'] : []),
    ...shown.map(({ message, text }, index) => {
      const place = shown.length === 1 ? 'a mail' : `a mail, ${index + 1} of ${shown.length}`;
      const source = message.box === 'sent' ? `${place}, written by the person` : place;
      return untrustedBlock({ source, text });
    }),
  ].join('\n\n');
};
