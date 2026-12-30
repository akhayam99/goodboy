import { isCodeShaped } from './isCodeShaped';
import { MAIL_CODE_SHAPE } from './MAIL_CODE_SHAPE';
import { MAIL_CODE_WORDS } from './MAIL_CODE_WORDS';
import { MAIL_PLAIN_CODE } from './MAIL_PLAIN_CODE';
import { maskPasswords } from './maskPasswords';

type Params = { readonly text: string };

const CANDIDATE = new RegExp(
  String.raw`(?<![\p{L}\p{N}]_{0,2})(?:${MAIL_CODE_SHAPE})(?!_{0,2}[\p{L}\p{N}])`,
  'gu',
);
const REACH = 80;

export const maskMailCodes = ({ text }: Params): string =>
  maskPasswords({ text }).replace(CANDIDATE, (found: string, offset: number) => {
    const around = text
      .slice(Math.max(0, offset - REACH), offset + found.length + REACH)
      .replace(MAIL_PLAIN_CODE, ' ');
    const isNamed = MAIL_CODE_WORDS.named.test(around) || MAIL_CODE_WORDS.weak.test(around);
    if (!isCodeShaped({ found, isNamed })) {
      return found;
    }
    const hasCue = isNamed || MAIL_CODE_WORDS.strong.test(around);
    return hasCue ? '[code]' : found;
  });
