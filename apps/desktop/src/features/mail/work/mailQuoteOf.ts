import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import type { MailMessage } from '@goodboy/types';
import { cutText } from './cutText';
import { maskMailSecrets } from './maskMailSecrets';

type Params = { readonly message: MailMessage };

const MAX_QUOTED = 6000;

export const mailQuoteOf = ({ message }: Params): string => {
  const { from, subject, text } = message;
  const whole = `From: ${from.name} <${from.address}>\nSubject: ${subject}\n\n${text}`;
  return untrustedBlock({
    source: 'a mail',
    text: cutText({ text: maskMailSecrets({ text: whole }), max: MAX_QUOTED }),
  });
};
