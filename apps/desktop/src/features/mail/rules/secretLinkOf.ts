import { isDatedAccountCheck } from './isDatedAccountCheck';
import { MAIL_CODE_WORDS } from '../../../shared/utils/maskSecrets/MAIL_CODE_WORDS';
import { MAIL_LINK } from './MAIL_LINK';
import { MAIL_SECRET_WORDS } from './MAIL_SECRET_WORDS';
import type { MailLock } from './mailRuleTypes';

type Params = {
  readonly subject: string;
  readonly text: string;
  readonly isAutomatic: boolean;
};

type TailParams = { readonly tail: string };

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
const RESET_LINK = /[/?#&=._-](?:reset|passw(?:or)?d|otp)(?:[/?#&=._-]|$)/i;
const SIGN_IN_PAGE = /(?:sign|log)[-_]?in/i;
const ENTRY_KEY = /[?&](?:token|otp|code|key)=/i;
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

const isEntry = ({ tail }: TailParams): boolean =>
  MAGIC_LINK.test(tail) ||
  RESET_LINK.test(tail) ||
  (SIGN_IN_PAGE.test(tail) && ENTRY_KEY.test(tail));

export const secretLinkOf = ({ subject, text, isAutomatic }: Params): MailLock | null => {
  const isAsked = MAIL_SECRET_WORDS.action.test(text);
  const links = [...text.matchAll(MAIL_LINK)].map(([url]) => url);
  const isDated = links.length > 0 && isDatedAccountCheck({ text });
  const isCertainOnWord = MAIL_CODE_WORDS.weak.test(subject) || new Set(links).size < MANY_LINKS;
  let lock: MailLock | null = null;
  for (const url of links) {
    const rest = url.replace(SCHEME, '');
    const cut = rest.search(/[/?#]/);
    const tail = cut === -1 ? '' : rest.slice(cut, cut + MAX_TAIL);
    if (tail.length <= 1 || LEAVING.test(tail)) {
      continue;
    }
    const isSignIn = SIGN_IN.test(tail) || (isAutomatic && SERVICE_SIGN_IN.test(tail));
    const isKeyed = isSignIn && isToken({ tail });
    if (!isAsked && !isKeyed && !MAGIC.test(tail)) {
      continue;
    }
    const isCertain =
      isAsked || MAGIC_LINK.test(tail) || (isKeyed && isCertainOnWord && hasSignInWord({ tail }));
    if (isCertain && (!isDated || isEntry({ tail }))) {
      return 'certain';
    }
    lock = 'possible';
  }
  return lock;
};
