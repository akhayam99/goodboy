import type { MailMessage } from '@goodboy/types';
import { ownTextOf } from '../rules/ownTextOf';

type Params = { readonly message: MailMessage };

export const mailWordingOf = ({ message }: Params): string =>
  `${message.subject}\n${ownTextOf({ text: message.text })}`;
