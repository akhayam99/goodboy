import { hostEventOf } from './hostEventOf';
import { isAutomaticMail } from './isAutomaticMail';
import { isDatedAccountCheck } from './isDatedAccountCheck';
import { isOfferSubject } from './isOfferSubject';
import { MAIL_PLAIN_CODE } from '../../../shared/utils/maskSecrets/MAIL_PLAIN_CODE';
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
  const text = `${mail.subject}\n${mail.text}`.replace(UNSEEN, '');
  const isListed = mail.headers['list-unsubscribe'] !== undefined;
  const isNamed = MAIL_SECRET_WORDS.named.test(subject);
  if (isNamed && !(isListed && isOfferSubject({ subject, text }))) {
    return 'certain';
  }
  if (isAutomatic && MAIL_SECRET_WORDS.automaticNamed.test(subject)) {
    return 'certain';
  }
  if (isAutomatic && MAIL_SECRET_WORDS.linkUse.test(text)) {
    return 'certain';
  }
  const isPressed = isAutomatic && MAIL_SECRET_WORDS.linkPress.test(text);
  if (isPressed && !isDatedAccountCheck({ text })) {
    return 'certain';
  }
  if (MAIL_SECRET_WORDS.credential.test(text)) {
    return 'certain';
  }
  const code = secretCodeOf({ text, isAutomatic, isListed });
  if (code === 'certain') {
    return code;
  }
  const link = secretLinkOf({ subject, text, isAutomatic });
  return link ?? code ?? (isNamed || isPressed ? 'possible' : null);
};
