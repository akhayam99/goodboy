import type { MailMessage } from '@goodboy/types';
import { mailMoneyStateOf } from '../rules/mailMoneyStateOf';
import { mailMoneyWayOf } from '../rules/mailMoneyWayOf';
import type { MailMoneyWay } from '../rules/mailMoneyWaysOf';
import { ownTextOf } from '../rules/ownTextOf';

type Params = { readonly message: MailMessage };

export const moneyWayOf = ({ message }: Params): MailMoneyWay | null =>
  mailMoneyStateOf({ mail: message }) === 'open'
    ? null
    : mailMoneyWayOf({ subject: message.subject, text: ownTextOf({ text: message.text }) });
