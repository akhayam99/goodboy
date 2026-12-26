import type { MailMessage } from '@goodboy/types';

type Params = { readonly message: MailMessage };

export const mailUidKeyOf = ({ message }: Params): string =>
  `${message.accountId}:${message.box}:${message.uid}`;
