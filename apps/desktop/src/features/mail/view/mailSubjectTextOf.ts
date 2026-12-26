import type { MailViewRow } from './mailViewTypes';

type Params = { readonly row: MailViewRow };

const PREFIXES = /^(?:(?:re|r|aw|risp|fwd?|i)\s?:\s?){1,10}/i;
const HOST_PREFIX = /^\[[^\]\n]{1,200}\]\s?/;
const HOST_SUFFIX = /\s\((?:PR|Issue) #\d{1,9}\)$/;

const PRIVATE_MAIL_SUBJECT = 'A code or a sign-in link';

export const mailSubjectTextOf = ({ row }: Params): string => {
  if (row.kind === 'private') {
    return PRIVATE_MAIL_SUBJECT;
  }
  const subject = (row.mails.at(-1)?.subject ?? '').trim().replace(PREFIXES, '');
  if (row.kind !== 'code') {
    return subject === '' ? 'No subject' : subject;
  }
  return subject.replace(HOST_PREFIX, '').replace(HOST_SUFFIX, '');
};
