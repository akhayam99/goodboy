import type { MailMessage } from '@goodboy/types';
import { mailMoneyWayOf, type MailMoneyWay } from '../rules/mailMoneyWayOf';
import { ownTextOf } from '../rules/ownTextOf';

type Params = { readonly message: MailMessage };

export const moneyWayOf = ({ message }: Params): MailMoneyWay | null =>
  mailMoneyWayOf({ subject: message.subject, text: ownTextOf({ text: message.text }) });
