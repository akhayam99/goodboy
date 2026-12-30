import type { MailMessage } from '@goodboy/types';

type Params = { readonly message: MailMessage };

export const foldedMailOf = ({ message }: Params): MailMessage => ({
  ...message,
  from: { ...message.from, address: message.from.address.toLowerCase() },
  to: message.to.map((address) => address.toLowerCase()),
  cc: message.cc.map((address) => address.toLowerCase()),
});
