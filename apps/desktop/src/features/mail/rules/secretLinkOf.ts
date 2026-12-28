import { MAIL_CODE_WORDS } from './MAIL_CODE_WORDS';
import { MAIL_SECRET_WORDS } from './MAIL_SECRET_WORDS';
import type { MailLock } from './mailRuleTypes';

type Params = {
  readonly subject: string;
  readonly text: string;
  readonly isAutomatic: boolean;
};

type TextParams = { readonly text: string };

type TailParams = { readonly tail: string };

const LINK =
  /\b[a-z][a-z0-9+.-]{0,20}:\/\/[^\s<>"'`)\]]+|(?<![\w@./-])(?:[a-z0-9-]{1,63}\.){1,4}[a-z]{2,12}[/?#][^\s<>"'`)\]]*/gi;
const SCHEME = /^[a-z][a-z0-9+.-]{0,20}:[/]{2}/i;
const LEAVING = /unsubscribe|unsub|opt-?out|preferences|disiscri|cancella|abmelden|desabonn/i;
const SIGN_IN =
  /sign[-_]?in|log[-_]?in|magic|token|otp|passw|reset|verif|activat|invit|accedi|accesso|reimposta|recupera|attiva|anmeld|bestaetig/i;
const SERVICE_SIGN_IN = /auth|confirm|conferma|session|unlock|recover|sign[-_]?up/i;
const MAGIC = /magic/i;
const MAGIC_LINK = /[/?#&=]magic(?:[-_]?(?:link|login|sign[-_]?in))?(?:[/?#&=]|$)/i;
const SLUG = /^[a-z]+(?:[-_](?:[a-z]+|\d{1,4}))*(?:\.[a-z]{2,5})?$/i;
const WORDS_ONLY = /^[a-z]{1,40}(?:[-_.][a-z]{1,40}){0,8}$/i;
const SIGN_IN_WORD =
  /^(?:sign-?in|log-?in|magic|token|otp|password|passwordless|passwd|reset|verify|verifica|verification|activate|activation|attiva|invite|invitation|invito|accedi|accesso|reimposta|recupera|anmelden|anmeldung|bestaetigen|auth|authenticate|confirm|confirmation|conferma|session|unlock|recover|recovery|sign-?up)$/i;
const ACCOUNT_CHECK =
  /(?<!\p{L})(?:(?:verify|confirm) (?:your|the|my) (?:new )?(?:account|identity)|(?:conferma|verifica) (?:il tuo |la tua )?(?:account|identit[aà]))(?!\p{L})/giu;
const DEADLINE =
  /(?<!\p{L})(?:by|before|until|entro(?: il)?|bis(?: zum)?|avant le|antes del)\s{1,3}(?:the )?(?:\d{1,2}[. ]{1,2}(?:jan|gen|ene|feb|f[eé]v|m[aä]r|a[pvb]r|ma[ygi]|ju[nil]|giu|lug|a[ug]g|ago|ao[uû]|se[pt]|o[ctk]t|nov|d[eé]c|di[ce]|dez)|(?:january|february|march|april|may|june|july|august|september|october|november|december) \d{1,2})/iu;
const SIGN_IN_CUE = /password|passwort|magic|sign[- ]?in|log[- ]?in|accedi|otp|one[- ]time/i;
const MAX_TAIL = 2000;
const MANY_LINKS = 4;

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

const hasSignInWord = ({ tail }: TailParams): boolean =>
  tail
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .split(/[/?#&=;,]/)
    .some(
      (segment) =>
        SIGN_IN_WORD.test(segment) ||
        (WORDS_ONLY.test(segment) &&
          segment.split(/[-_.]/).some((word) => SIGN_IN_WORD.test(word))),
    );

const isDatedAccountCheck = ({ text }: TextParams): boolean =>
  DEADLINE.test(text) &&
  !SIGN_IN_CUE.test(text) &&
  !MAIL_SECRET_WORDS.action.test(text.replace(ACCOUNT_CHECK, ' '));

export const secretLinkOf = ({ subject, text, isAutomatic }: Params): MailLock | null => {
  const isAsked = MAIL_SECRET_WORDS.action.test(text);
  const isDated = isAsked && isDatedAccountCheck({ text });
  const links = [...text.matchAll(LINK)].map(([url]) => url);
  const isCertainOnWord = MAIL_CODE_WORDS.weak.test(subject) || new Set(links).size < MANY_LINKS;
  let lock: MailLock | null = null;
  for (const url of links) {
    const rest = url.replace(SCHEME, '');
    const cut = rest.search(/[/?#]/);
    const tail = cut === -1 ? '' : rest.slice(cut, cut + MAX_TAIL);
    if (tail.length <= 1 || LEAVING.test(tail)) {
      continue;
    }
    if (isDated) {
      lock = 'possible';
      continue;
    }
    if (isAsked || MAGIC_LINK.test(tail)) {
      return 'certain';
    }
    const isSignIn = SIGN_IN.test(tail) || (isAutomatic && SERVICE_SIGN_IN.test(tail));
    if (isSignIn && isToken({ tail }) && isCertainOnWord && hasSignInWord({ tail })) {
      return 'certain';
    }
    if (MAGIC.test(tail) || (isSignIn && isToken({ tail }))) {
      lock = 'possible';
    }
  }
  return lock;
};
