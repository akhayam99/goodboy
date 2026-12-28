import { hasSecretCode } from './hasSecretCode';
import { hasSecretLink } from './hasSecretLink';
import { MAIL_PLAIN_CODE } from './MAIL_PLAIN_CODE';
import { MAIL_SECRET_WORDS } from './MAIL_SECRET_WORDS';
import type { MailItem } from '../../mailRuleTypes';

type Params = {
  readonly mail: MailItem;
  readonly isAutomatic: boolean;
};

const UNSEEN = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g;

export const isSecretMail = ({ mail, isAutomatic }: Params): boolean => {
  const subject = mail.subject.replace(UNSEEN, '').replace(MAIL_PLAIN_CODE, ' ');
  if (MAIL_SECRET_WORDS.named.test(subject)) {
    return true;
  }
  if (isAutomatic && MAIL_SECRET_WORDS.automaticNamed.test(subject)) {
    return true;
  }
  const text = `${mail.subject}\n${mail.text}`.replace(UNSEEN, '');
  if (isAutomatic && MAIL_SECRET_WORDS.linkUse.test(text)) {
    return true;
  }
  return (
    MAIL_SECRET_WORDS.credential.test(text) ||
    hasSecretCode({ text, isAutomatic }) ||
    hasSecretLink({ text, isAutomatic })
  );
};
