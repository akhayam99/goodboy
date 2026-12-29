import { isBulkMail } from './isBulkMail';
import type { MailItem } from './mailRuleTypes';
import { MAIL_WORDS } from './mailWords';
import { ownTextOf } from './ownTextOf';

type Params = { readonly mail: MailItem };

export const isActionAsked = ({ mail }: Params): boolean => {
  const { subject } = mail;
  const words = `${subject}\n${ownTextOf({ text: mail.text })}`;
  if (MAIL_WORDS.act.test(words)) {
    return true;
  }
  if (MAIL_WORDS.campaign.test(subject)) {
    return false;
  }
  return MAIL_WORDS.expiry.test(isBulkMail({ mail }) ? subject : words);
};
