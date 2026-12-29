import type { MailMessage } from '@goodboy/types';
import { mailOpenedOf } from '../view/mailOpenedOf';
import { mailFactLineOf } from './mailFactLineOf';

type Params = { readonly mails: ReadonlyArray<MailMessage> };

const MAX_NAME = 100;

export const mailSignatureLineOf = ({ mails }: Params): string => {
  const opened = mailOpenedOf({ row: { mails } });
  if (opened === null || opened.box === 'sent' || !opened.isReported) {
    return 'Signature of the newest mail: unknown.';
  }
  if (!opened.isVerified || opened.signedBy === null) {
    return 'Signature of the newest mail: missing or not good.';
  }
  const name = mailFactLineOf({ text: opened.signedBy, max: MAX_NAME });
  return `Signature of the newest mail: good, by ${JSON.stringify(name)}.`;
};
