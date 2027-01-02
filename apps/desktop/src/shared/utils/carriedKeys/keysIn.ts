import { looksLikeKey } from './looksLikeKey';
import { privateKeysIn } from './privateKeysIn';

type Params = {
  readonly text: string;
};

const SHAPES: ReadonlyArray<RegExp> = [
  /\bghs_[A-Za-z0-9]{1,40}_ey[A-Za-z0-9_-]{10,2000}\.[A-Za-z0-9_-]{10,2000}\.[A-Za-z0-9_-]{10,2000}/g,
  /\bgh[pousr]_[A-Za-z0-9]{16,}/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/g,
  /\bxox[abceprs]-(?=[A-Za-z-]{0,60}[0-9])[A-Za-z0-9-]{10,}/g,
  /\bxoxd-(?=[A-Za-z%+/=_-]{0,60}[0-9])[A-Za-z0-9%+/=_-]{10,}/g,
  /\bxwfp-(?=[A-Za-z-]{0,60}[0-9])[A-Za-z0-9-]{10,}/g,
  /\bxapp-[0-9]-[A-Za-z0-9-]{10,}/g,
  /\bsk-(?=[A-Za-z_-]{0,60}[0-9])[A-Za-z0-9_-]{16,}/g,
  /\bglpat-(?=[A-Za-z_-]{0,60}[0-9])[A-Za-z0-9_-]{16,}/g,
  /\blin_(?:api|oauth)_[A-Za-z0-9]{16,}/g,
  /\bsntrys_[A-Za-z0-9+/=_-]{16,}/g,
  /\bsntryu_[A-Za-z0-9]{16,}/g,
  /\bATATT[A-Za-z0-9_=+/-]{20,}/g,
  /\bATBB[A-Za-z0-9_=+/-]{16,}/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  /\bAIza[A-Za-z0-9_-]{30,}/g,
  /\bya29\.[A-Za-z0-9_-]{20,}/g,
  /\bnpm_[A-Za-z0-9]{30,}/g,
  /\b[rs]k_(?:live|test)_[A-Za-z0-9]{16,}/g,
];

const URL_PASSWORD = /\b[A-Za-z][A-Za-z0-9+.-]{0,31}:\/\/[^\s/@:]{0,200}:([^\s/@]{1,400})@/g;

const LABELLED =
  /(?:key|token|secret|password|passwd|passphrase|pwd|authorization|bearer|credentials?)["'`*_\\]{0,6}[ \t]{0,3}[:=]["'`*_\\]{0,6}[ \t]{0,3}(?:(?:bearer|basic|token)[ \t]{1,3})?["'`*_\\]{0,6}([^\s"'`,;<>(){}[\]*_\\][^\s"'`,;<>(){}[\]\\]{7,3999})/gi;

const SCHEME = /\b(?:bearer|basic)[ \t]{1,3}([^\s"'`,;<>(){}[\]\\]{8,4000})/gi;

const TRAILING = '.:!?*';

const withoutTrailing = ({ text }: Params): string => {
  let end = text.length;
  while (end > 0 && TRAILING.includes(text.charAt(end - 1))) {
    end -= 1;
  }
  return text.slice(0, end);
};

export const keysIn = ({ text }: Params): ReadonlyArray<string> => {
  const found = new Set<string>(privateKeysIn({ text }));
  for (const shape of SHAPES) {
    for (const match of text.matchAll(shape)) {
      found.add(match[0].trimEnd());
    }
  }
  for (const match of text.matchAll(URL_PASSWORD)) {
    found.add(match[1] ?? '');
  }
  for (const pattern of [LABELLED, SCHEME]) {
    for (const match of text.matchAll(pattern)) {
      const value = withoutTrailing({ text: match[1] ?? '' });
      if (looksLikeKey({ value })) {
        found.add(value);
      }
    }
  }
  found.delete('');
  return [...found].sort((first, second) => second.length - first.length);
};
