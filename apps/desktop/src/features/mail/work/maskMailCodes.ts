import { isCodeShaped } from '../rules/isCodeShaped';
import { MAIL_CODE_SHAPE } from '../rules/MAIL_CODE_SHAPE';
import { MAIL_CODE_WORDS } from '../rules/MAIL_CODE_WORDS';
import { MAIL_PLAIN_CODE } from '../rules/MAIL_PLAIN_CODE';

type Params = { readonly text: string };

const CANDIDATE = new RegExp(
  String.raw`(?<![\p{L}\p{N}_])(?:${MAIL_CODE_SHAPE})(?![\p{L}\p{N}_])`,
  'gu',
);
const PASSWORD_VALUE =
  /(?<!\p{L})((?:password|passwort|kennwort|contrase[nñ]a|mot de passe|passcode|pin)[ \t]{0,3}(?:temporanea|temporary|provvisoria|provisoire|temporal)?[ \t]{0,3}[:=][ \t]{0,3}|(?:password|passwort|kennwort|contrase[nñ]a|mot de passe|passcode|pin)[ \t]{1,3}(?:is|[eè]|ist|est|es)[ \t]{1,3}(?=[^\s]{0,40}[\d!#$%^&*]))[^\s]{1,200}/giu;
const REACH = 80;

export const maskMailCodes = ({ text }: Params): string =>
  text.replace(PASSWORD_VALUE, '$1[secret]').replace(CANDIDATE, (found: string, offset: number) => {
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
