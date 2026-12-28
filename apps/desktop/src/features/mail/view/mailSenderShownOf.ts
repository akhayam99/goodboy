import { isBlankMailName } from './isBlankMailName';
import { mailNameWordsOf } from './mailNameWordsOf';
import type { MailKnownSender, MailSender } from './mailViewTypes';

type Params = {
  readonly sender: MailSender;
  readonly known: MailKnownSender | null;
};

type NameParams = { readonly name: string };

const joinedNameOf = ({ name }: NameParams): string =>
  mailNameWordsOf({ name }).join('').toLowerCase();

export const mailSenderShownOf = ({ sender, known }: Params): MailSender => {
  if (known === null || known.name === '' || known.name === sender.name) {
    return sender;
  }
  const own = joinedNameOf({ name: sender.name });
  const best = joinedNameOf({ name: known.name });
  const isVariant = own.startsWith(best) || best.startsWith(own);
  return isBlankMailName({ name: sender.name }) || (!known.isPerson && isVariant)
    ? { ...sender, name: known.name }
    : sender;
};
