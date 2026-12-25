import { hostEventOf } from './hostEventOf';
import { isAutomaticMail } from './isAutomaticMail';
import type { MailItem, MailKind } from './mailRuleTypes';
import { MAIL_WORDS } from './mailWords';
import { ownTextOf } from './ownTextOf';

type Params = { readonly mail: MailItem };

type PrivateParams = Params & { readonly isAutomatic: boolean };

const LONE_CODE = /(?<![\p{L}\d])\d{3,4}[ -]?\d{3,4}(?![\p{L}\d])/u;
const MONEY = [MAIL_WORDS.invoice, MAIL_WORDS.receipt, MAIL_WORDS.unpaid];

const isPrivateMail = ({ mail, isAutomatic }: PrivateParams): boolean => {
  const { subject } = mail;
  if (MAIL_WORDS.private.test(subject)) {
    return true;
  }
  const text = ownTextOf({ text: mail.text });
  const canHoldCode = isAutomatic ? !MAIL_WORDS.act.test(subject) : LONE_CODE.test(text);
  return canHoldCode && MAIL_WORDS.private.test(text);
};

export const mailKindOf = ({ mail }: Params): MailKind => {
  const { subject } = mail;
  const words = `${subject}\n${ownTextOf({ text: mail.text })}`;
  const isAutomatic = isAutomaticMail({ mail });
  if (isPrivateMail({ mail, isAutomatic })) {
    return 'private';
  }
  if (hostEventOf({ mail }) !== null) {
    return 'code';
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
