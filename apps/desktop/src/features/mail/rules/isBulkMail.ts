import { MAIL_ROLE_ADDRESS } from './MAIL_ROLE_ADDRESS';
import { mailClosingOf } from './mailClosingOf';
import type { MailItem } from './mailRuleTypes';
import { MAIL_WORDS } from './mailWords';

type Params = { readonly mail: MailItem };

export const isBulkMail = ({ mail }: Params): boolean =>
  mail.headers['list-unsubscribe'] !== undefined ||
  MAIL_ROLE_ADDRESS.campaign.test(mail.from.address) ||
  MAIL_WORDS.unsubscribe.test(mailClosingOf({ text: mail.text }));
