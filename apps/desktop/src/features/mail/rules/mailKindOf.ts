import { hostEventOf } from './hostEventOf';
import { isActionAsked } from './isActionAsked';
import { isAutomaticMail } from './isAutomaticMail';
import { isBulkMail } from './isBulkMail';
import { isPersonMail } from './isPersonMail';
import { mailLockOf } from './mailLockOf';
import { mailMoneyStateOf } from './mailMoneyStateOf';
import type { MailItem, MailKind, MailLock } from './mailRuleTypes';
import { MAIL_WORDS } from './mailWords';

type Params = {
  readonly mail: MailItem;
  readonly lock?: MailLock | null;
  readonly isWrittenTo?: boolean;
  readonly isAnswer?: boolean;
};

const BILL = /(?<!\p{L})(?:invoice|fattura|bolletta|rechnung|facture|factura)(?!\p{L})/iu;

export const mailKindOf = ({
  mail,
  lock = mailLockOf({ mail }),
  isWrittenTo = false,
  isAnswer = false,
}: Params): MailKind => {
  const { subject } = mail;
  if (hostEventOf({ mail }) !== null) {
    return 'code';
  }
  if (lock === 'certain') {
    return 'private';
  }
  if (mail.invite !== null) {
    return 'meeting';
  }
  if (!isAutomaticMail({ mail }) && isPersonMail({ mail, isWrittenTo, isAnswer })) {
    return 'person';
  }
  if (BILL.test(subject) || MAIL_WORDS.receipt.test(subject) || MAIL_WORDS.unpaid.test(subject)) {
    return 'money';
  }
  const isAsked = isActionAsked({ mail });
  if (MAIL_WORDS.campaign.test(subject) && !isAsked) {
    return 'news';
  }
  if (mailMoneyStateOf({ mail }) !== null) {
    return 'money';
  }
  if (MAIL_WORDS.invoice.test(subject)) {
    return 'money';
  }
  return isBulkMail({ mail }) && !isAsked && !MAIL_WORDS.order.test(subject) ? 'news' : 'notice';
};
