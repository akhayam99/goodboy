import { hasOwnAddress } from './hasOwnAddress';
import { mailNamePartsOf } from './mailNamePartsOf';
import type { MailPerson } from './mailRuleTypes';

type Params = { readonly from: MailPerson };

const MIN_LABEL = 3;
const MAX_WORDS = 8;

export const hasCompanyName = ({ from }: Params): boolean => {
  if (hasOwnAddress({ from })) {
    return false;
  }
  const { words, labels } = mailNamePartsOf({ from });
  const shown = words.slice(0, MAX_WORDS);
  if (shown.length === 0) {
    return false;
  }
  if (labels.includes(shown.join(''))) {
    return true;
  }
  return shown.some((_first, start) =>
    shown.some((_last, end) => {
      const joined = shown.slice(start, end + 1).join('');
      return joined.length >= MIN_LABEL && labels.includes(joined);
    }),
  );
};
