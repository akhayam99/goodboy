import { hostEventOf } from './hostEventOf';
import { isAutomaticMail } from './isAutomaticMail';
import { MAIL_PLAIN_CODE } from './MAIL_PLAIN_CODE';
import { MAIL_SECRET_WORDS } from './MAIL_SECRET_WORDS';
import type { MailItem, MailLock } from './mailRuleTypes';
import { secretCodeOf } from './secretCodeOf';
import { secretLinkOf } from './secretLinkOf';

type Params = { readonly mail: MailItem };

const UNSEEN = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g;

export const mailLockOf = ({ mail }: Params): MailLock | null => {
  if (hostEventOf({ mail }) !== null) {
    return null;
  }
  const isAutomatic = isAutomaticMail({ mail });
  const subject = mail.subject.replace(UNSEEN, '').replace(MAIL_PLAIN_CODE, ' ');
  if (MAIL_SECRET_WORDS.named.test(subject)) {
    return 'certain';
  }
  if (isAutomatic && MAIL_SECRET_WORDS.automaticNamed.test(subject)) {
    return 'certain';
  }
  const text = `${mail.subject}\n${mail.text}`.replace(UNSEEN, '');
  if (isAutomatic && MAIL_SECRET_WORDS.linkUse.test(text)) {
    return 'certain';
  }
  if (MAIL_SECRET_WORDS.credential.test(text)) {
    return 'certain';
  }
  const code = secretCodeOf({ text, isAutomatic });
  if (code === 'certain') {
    return code;
  }
  return secretLinkOf({ subject, text, isAutomatic }) ?? code;
};
