import type { MailMessage } from '@goodboy/types';
import type { MailSender } from './mailViewTypes';

type Params = { readonly messages: ReadonlyArray<MailMessage> };

export const knownMailPeopleOf = ({ messages }: Params): ReadonlyArray<MailSender> => {
  const written = new Set(
    messages
      .filter((message) => message.box === 'sent')
      .flatMap((message) => [...message.to, ...message.cc])
      .map((address) => address.toLowerCase()),
  );
  const people = new Map<string, MailSender>(
    [...written].map((address) => [address, { name: '', address }]),
  );
  for (const { box, from, isReported, isVerified } of messages) {
    const address = from.address.toLowerCase();
    const isRefuted = isReported && !isVerified;
    if (box === 'inbox' && !isRefuted && written.has(address) && from.name !== '') {
      people.set(address, { name: from.name, address });
    }
  }
  return [...people.values()];
};
