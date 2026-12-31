import { FILE_NAME } from './FILE_NAME';

type TextParams = { readonly text: string };

type Params = TextParams & { readonly isAboutCode?: boolean };

type UrlParams = {
  readonly url: string;
  readonly before: string;
};

type SegmentParams = { readonly segment: string };

const URL_PATTERN =
  /\b[a-z][a-z0-9+.-]{0,20}:\/\/[^\s<>"'`)\]]+|(?<![\w@./-])(?:[a-z0-9-]{1,63}\.){1,4}[a-z]{2,12}[/?#][^\s<>"'`)\]]*/gi;
const SCHEME = /^[a-z][a-z0-9+.-]{0,20}:[/]{2}/i;
const TRAILING = new Set(['.', ',', ';', ':', '!', '?']);
const SENSITIVE_TAIL =
  /sign[-_]?in|sign[-_]?up|log[-_]?in|magic|reset|verif|confirm|auth|activat|invit|token|passw|otp|unlock|recover|session|accedi|accesso|conferma|reimposta|recupera|attiva/i;
const SENSITIVE_LEAD =
  /sign(?:[- ]?in| into)|log(?:[- ]?in)|magic link|reset|verify|confirm your|accedi|link (?:di|per l['’ ]?)accesso|reimposta|conferma (?:il tuo|la tua)/i;
const LINE_OF_FILE = /\.[a-z][a-z0-9]{0,7}:\d{1,7}(?::\d{1,5})?$/i;
const LEAD_REACH = 120;
const OPAQUE_MIXED = 24;
const OPAQUE_ANY = 40;

const isOpaque = ({ segment }: SegmentParams): boolean =>
  segment.length >= OPAQUE_ANY ||
  (segment.length >= OPAQUE_MIXED && /[a-z]/i.test(segment) && /\d/.test(segment));

const trailingAt = ({ text }: TextParams): number => {
  let end = text.length;
  while (end > 0 && TRAILING.has(text.charAt(end - 1))) {
    end -= 1;
  }
  return end;
};

const isFilePath = ({ text }: TextParams): boolean =>
  !SCHEME.test(text) &&
  !/[?#]/.test(text) &&
  (FILE_NAME.test(text.slice(0, text.indexOf('/'))) ||
    FILE_NAME.test(text) ||
    LINE_OF_FILE.test(text));

const maskedUrlOf = ({ url, before }: UrlParams): string => {
  const scheme = SCHEME.exec(url)?.[0] ?? '';
  const rest = url.slice(scheme.length);
  const cut = rest.search(/[/?#]/);
  const authority = cut === -1 ? rest : rest.slice(0, cut);
  const host = authority.slice(authority.lastIndexOf('@') + 1);
  const tail = cut === -1 ? '' : rest.slice(cut);
  if (tail.length <= 1) {
    return `${scheme}${host}${tail}`;
  }
  if (SENSITIVE_TAIL.test(tail) || SENSITIVE_LEAD.test(before)) {
    return `${scheme}${host}/[link]`;
  }
  const kept = tail
    .split(/([/?#&=;,])/)
    .map((segment) => (isOpaque({ segment }) ? '[token]' : segment))
    .join('');
  return `${scheme}${host}${kept}`;
};

export const maskMailUrls = ({ text, isAboutCode = false }: Params): string =>
  text.replace(URL_PATTERN, (found: string, offset: number) => {
    const end = trailingAt({ text: found });
    const url = found.slice(0, end);
    if (isAboutCode && isFilePath({ text: url })) {
      return found;
    }
    const before = text.slice(Math.max(0, offset - LEAD_REACH), offset);
    return `${maskedUrlOf({ url, before })}${found.slice(end)}`;
  });
