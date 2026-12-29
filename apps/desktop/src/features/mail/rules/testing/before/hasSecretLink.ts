import { MAIL_SECRET_WORDS } from './MAIL_SECRET_WORDS';

type Params = {
  readonly text: string;
  readonly isAutomatic: boolean;
};

type TailParams = { readonly tail: string };

const LINK =
  /\b[a-z][a-z0-9+.-]{0,20}:\/\/[^\s<>"'`)\]]+|(?<![\w@./-])(?:[a-z0-9-]{1,63}\.){1,4}[a-z]{2,12}[/?#][^\s<>"'`)\]]*/gi;
const SCHEME = /^[a-z][a-z0-9+.-]{0,20}:[/]{2}/i;
const LEAVING = /unsubscribe|unsub|opt-?out|preferences|disiscri|cancella|abmelden|desabonn/i;
const SIGN_IN =
  /sign[-_]?in|log[-_]?in|magic|token|otp|passw|reset|verif|activat|invit|accedi|accesso|reimposta|recupera|attiva|anmeld|bestaetig/i;
const SERVICE_SIGN_IN = /auth|confirm|conferma|session|unlock|recover|sign[-_]?up/i;
const MAGIC = /magic/i;
const SLUG = /^[a-z]+(?:[-_](?:[a-z]+|\d{1,4}))*(?:\.[a-z]{2,5})?$/i;
const MAX_TAIL = 2000;

const isToken = ({ tail }: TailParams): boolean =>
  tail
    .split(/[/?#&=;,]/)
    .some(
      (segment) =>
        (/^\d{6,}$/.test(segment) && segment.length >= 6) ||
        (segment.length >= 4 &&
          /\d/.test(segment) &&
          /[a-z]/i.test(segment) &&
          !SLUG.test(segment)) ||
        (segment.length >= 20 && !SLUG.test(segment) && !segment.includes('.')),
    );

export const hasSecretLink = ({ text, isAutomatic }: Params): boolean => {
  const isAsked = MAIL_SECRET_WORDS.action.test(text);
  for (const [url] of text.matchAll(LINK)) {
    const rest = url.replace(SCHEME, '');
    const cut = rest.search(/[/?#]/);
    const tail = cut === -1 ? '' : rest.slice(cut, cut + MAX_TAIL);
    if (tail.length <= 1 || LEAVING.test(tail)) {
      continue;
    }
    if (isAsked || MAGIC.test(tail)) {
      return true;
    }
    const isSignIn = SIGN_IN.test(tail) || (isAutomatic && SERVICE_SIGN_IN.test(tail));
    if (isSignIn && isToken({ tail })) {
      return true;
    }
  }
  return false;
};
