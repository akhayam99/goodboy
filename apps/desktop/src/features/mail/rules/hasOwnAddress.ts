import { mailNamePartsOf } from './mailNamePartsOf';
import type { MailPerson } from './mailRuleTypes';

type Params = { readonly from: MailPerson };

const MIN_WORD = 3;

export const hasOwnAddress = ({ from }: Params): boolean => {
  const { words, locals, labels } = mailNamePartsOf({ from });
  if (words.length < 2) {
    return false;
  }
  const local = locals.join('');
  return words.some(
    (word) => word.length >= MIN_WORD && !labels.includes(word) && local.includes(word),
  );
};
