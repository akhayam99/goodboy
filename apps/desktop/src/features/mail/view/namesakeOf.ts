import type { MailMessage } from '@goodboy/types';
import { hostEventOf } from '../rules/hostEventOf';
import { mailNameWordsOf } from './mailNameWordsOf';
import { mailSkeletonOf } from './mailSkeletonOf';
import type { MailSender } from './mailViewTypes';

type Params = {
  readonly message: MailMessage;
  readonly knownPeople: ReadonlyArray<MailSender>;
};

type NameParams = { readonly name: string };

const shownNameOf = ({ name }: NameParams): string | null => {
  const words = mailNameWordsOf({ name });
  return words.length < 2 ? null : mailSkeletonOf({ text: words.join(' ') });
};

export const namesakeOf = ({ message, knownPeople }: Params): string | null => {
  const address = message.from.address.toLowerCase();
  const isKnown = knownPeople.some((person) => person.address.toLowerCase() === address);
  const shown = shownNameOf({ name: message.from.name });
  const isMine = message.box !== 'inbox';
  if (isMine || isKnown || shown === null || hostEventOf({ mail: message }) !== null) {
    return null;
  }
  return knownPeople.find(({ name }) => shownNameOf({ name }) === shown)?.name ?? null;
};
