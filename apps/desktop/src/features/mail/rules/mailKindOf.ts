import { hostEventOf } from './hostEventOf';
import { isAutomaticMail } from './isAutomaticMail';
import { isSecretMail } from './isSecretMail';
import type { MailItem, MailKind } from './mailRuleTypes';
import { MAIL_WORDS } from './mailWords';
import { ownTextOf } from './ownTextOf';

type Params = { readonly mail: MailItem };

const MONEY = [MAIL_WORDS.invoice, MAIL_WORDS.receipt, MAIL_WORDS.unpaid];

export const mailKindOf = ({ mail }: Params): MailKind => {
  const { subject } = mail;
  const words = `${subject}\n${ownTextOf({ text: mail.text })}`;
  const isAutomatic = isAutomaticMail({ mail });
  if (hostEventOf({ mail }) !== null) {
    return 'code';
  }
  if (isSecretMail({ mail, isAutomatic })) {
    return 'private';
  }
  if (mail.invite !== null) {
    return 'meeting';
  }
  if (!isAutomatic) {
    return 'person';
  }
  if (MONEY.some((pattern) => pattern.test(subject))) {
    return 'money';
  }
  const hasUnsubscribe = mail.headers['list-unsubscribe'] !== undefined;
  const isService = MAIL_WORDS.order.test(subject) || MAIL_WORDS.act.test(words);
  return hasUnsubscribe && !isService ? 'news' : 'notice';
};
