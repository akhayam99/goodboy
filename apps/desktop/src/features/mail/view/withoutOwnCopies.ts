import type { MailMessage } from '@goodboy/types';

type Params = { readonly messages: ReadonlyArray<MailMessage> };

type KeyParams = { readonly message: MailMessage };

const copyKeyOf = ({ message }: KeyParams): string =>
  `${message.id} ${message.from.address.toLowerCase()}`;

export const withoutOwnCopies = ({ messages }: Params): ReadonlyArray<MailMessage> => {
  const incoming = new Set(
    messages.filter(({ box }) => box === 'inbox').map((message) => copyKeyOf({ message })),
  );
  return messages.filter(
    (message) => message.box === 'inbox' || !incoming.has(copyKeyOf({ message })),
  );
};
