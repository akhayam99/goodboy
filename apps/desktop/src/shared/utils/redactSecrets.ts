const OPAQUE_SECRET_PATTERNS: ReadonlyArray<RegExp> = [
  /\bghs_[A-Za-z0-9]{1,40}_ey[A-Za-z0-9_-]{10,2000}\.[A-Za-z0-9_-]{10,2000}\.[A-Za-z0-9_-]{10,2000}/g,
  /\bgh[pousr]_[A-Za-z0-9]{16,}/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/g,
  /\bxox[abceprs]-[A-Za-z0-9-]{10,}/g,
  /\bxoxd-[A-Za-z0-9%+/=_-]{10,}/g,
  /\bxwfp-[A-Za-z0-9-]{10,}/g,
  /\bxapp-[0-9]-[A-Za-z0-9-]{10,}/g,
  /\bsk-[A-Za-z0-9_-]{16,}/g,
  /\bglpat-[A-Za-z0-9_-]{16,}/g,
  /\blin_(?:api|oauth)_[A-Za-z0-9]{16,}/g,
  /\bsntrys_[A-Za-z0-9+/=_-]{16,}/g,
  /\bsntryu_[A-Za-z0-9]{16,}/g,
  /\bATATT[A-Za-z0-9_=+/-]{20,}/g,
  /\bATBB[A-Za-z0-9_=+/-]{16,}/g,
  /\bey[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  /\bAIza[A-Za-z0-9_-]{30,}/g,
  /\bya29\.[A-Za-z0-9_-]{20,}/g,
  /\bnpm_[A-Za-z0-9]{30,}/g,
  /\b[rs]k_live_[A-Za-z0-9]{16,}/g,
];

const PRIVATE_KEY_PATTERN =
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[A-Za-z0-9+/=\s]*(?:-----END [A-Z0-9 ]*PRIVATE KEY-----)?/g;

const URL_USERINFO_PATTERN = /([A-Za-z][A-Za-z0-9+.-]{0,31}:\/\/)[^/@\s]+@/g;

const BEARER_PATTERN = /\b(bearer)(\s+)[^\s"',;&]+/gi;

const SECRET_LABELS = String.raw`authorization|api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|secret[_-]?(?:access[_-]?)?key|password|passwd|\bpwd|secret`;

const SECRET_LABEL = String.raw`((?:${SECRET_LABELS})\\?["']?)`;

const AUTH_SCHEME = String.raw`(?:bearer|basic|digest|token|jwt|apikey|negotiate|dpop)\s+`;

const SECRET_VALUE = String.raw`(\[redacted\]|\\"(?:[^"\\\n]|\\\\\\"|\\[^"\n])*\\"|\\"[^\s"',;&\\]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|[^\s"',;&\[{][^\s"',;&]*)`;

const LABELLED_SECRET_PATTERN = new RegExp(
  String.raw`${SECRET_LABEL}(?:(\s*[:=]\s*)|(\s+))(?:${AUTH_SCHEME})?${SECRET_VALUE}`,
  'gi',
);

const TOKEN_LABEL_PATTERN = new RegExp(
  String.raw`((?:token|bearer)\\?["']?)(\s*[:=]\s*)(?:(?:bearer|basic|token)\s+)?${SECRET_VALUE}`,
  'gi',
);

const NESTED_PATTERN = new RegExp(
  String.raw`((?:${SECRET_LABELS}|token|bearer)\\?["']?\s*[:=]\s*)[\[{]`,
  'gi',
);

const MIN_LOOSE_VALUE = 6;

const REDACTED = '[redacted]';

type StringEndParams = {
  readonly text: string;
  readonly from: number;
  readonly quote?: string;
};

type SubtreeParams = { readonly text: string; readonly open: number };

type TextParams = { readonly text: string };

const stringEnd = ({ text, from, quote }: StringEndParams): number => {
  let i = from;
  while (i < text.length) {
    const next = text[i + 1];
    if (text[i] !== '\\') {
      i += 1;
      if (text[i - 1] === quote) {
        return i;
      }
      continue;
    }
    if (quote === undefined && next === '"') {
      return i + 2;
    }
    i += 2;
    if (quote === undefined && next === '\\') {
      i += text[i] === '\\' ? 2 : 1;
    }
  }
  return text.length;
};

const subtreeEnd = ({ text, open }: SubtreeParams): number => {
  let depth = 0;
  let i = open;
  while (i < text.length) {
    const c = text[i];
    if (c === '\\' && text[i + 1] === '"') {
      i = stringEnd({ text, from: i + 2 });
      continue;
    }
    if (c === '"' || c === "'") {
      i = stringEnd({ text, from: i + 1, quote: c });
      continue;
    }
    i += 1;
    if (c === '[' || c === '{') {
      depth += 1;
    }
    if (c === ']' || c === '}') {
      depth -= 1;
      if (depth <= 0) {
        return i;
      }
    }
  }
  return text.length;
};

const maskSubtrees = ({ text }: TextParams): string => {
  let out = '';
  let at = 0;
  for (const match of text.matchAll(NESTED_PATTERN)) {
    const open = match.index + match[0].length - 1;
    if (match.index < at) {
      continue;
    }
    out += text.slice(at, open) + REDACTED;
    at = subtreeEnd({ text, open });
  }
  return out + text.slice(at);
};

export const redactSecrets = ({ text }: { readonly text: string }): string => {
  const withoutUserinfo = text.replace(URL_USERINFO_PATTERN, `$1${REDACTED}@`);
  const withoutKeys = withoutUserinfo.replace(PRIVATE_KEY_PATTERN, REDACTED);
  const withoutOpaque = OPAQUE_SECRET_PATTERNS.reduce(
    (current, pattern) => current.replace(pattern, REDACTED),
    withoutKeys,
  );
  const withoutLabelled = withoutOpaque
    .replace(BEARER_PATTERN, `$1$2${REDACTED}`)
    .replace(
      LABELLED_SECRET_PATTERN,
      (
        match: string,
        label: string,
        strictSeparator: string | undefined,
        looseSeparator: string | undefined,
        value: string,
      ) => {
        if (strictSeparator !== undefined) {
          return `${label}${strictSeparator}${REDACTED}`;
        }
        if (value.length < MIN_LOOSE_VALUE) {
          return match;
        }
        return `${label}${looseSeparator ?? ''}${REDACTED}`;
      },
    )
    .replace(
      TOKEN_LABEL_PATTERN,
      (_match, label: string, separator: string) => `${label}${separator}${REDACTED}`,
    );
  return maskSubtrees({ text: withoutLabelled });
};
