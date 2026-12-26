import type { MailMessage } from '@goodboy/types';
import { imitationOf } from './imitationOf';
import { knownMailPeopleOf } from './knownMailPeopleOf';
import { MAIL_BRANDS } from './MAIL_BRANDS';
import type { MailImitation } from './mailViewTypes';

type Params = { readonly messages: ReadonlyArray<MailMessage> };

export const imitatedMailsOf = ({ messages }: Params): ReadonlyMap<MailMessage, MailImitation> => {
  const knownPeople = knownMailPeopleOf({ messages });
  return new Map(
    messages
      .filter((message) => message.box === 'inbox')
      .flatMap((message) => {
        const imitation = imitationOf({ message, knownPeople, knownBrands: MAIL_BRANDS });
        return imitation === null ? [] : [[message, imitation] as const];
      }),
  );
};
