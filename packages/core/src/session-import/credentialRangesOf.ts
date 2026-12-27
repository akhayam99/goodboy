import type { SecretRange } from './types';

type Params = {
  readonly text: string;
};

const CREDENTIALS: ReadonlyArray<{ readonly label: string; readonly pattern: RegExp }> = [
  { label: 'bearer-token', pattern: /(\bbearer\s{1,4})([\w.~+/=-]{16,})/gi },
  {
    label: 'url-password',
    pattern: /(\b[a-z][a-z0-9+.-]{0,31}:\/\/[^\s/@:]{0,128}:)([^\s/@]{1,256})(?=@)/gi,
  },
  { label: 'npm-token', pattern: /(\b)(npm_[A-Za-z0-9]{30,})/g },
  { label: 'payment-key', pattern: /(\b)([rs]k_live_[A-Za-z0-9]{16,})/g },
];

export const credentialRangesOf = ({ text }: Params): ReadonlyArray<SecretRange> =>
  CREDENTIALS.flatMap(({ label, pattern }) =>
    Array.from(text.matchAll(pattern), (match) => ({
      start: match.index + (match[1]?.length ?? 0),
      end: match.index + match[0].length,
      label,
    })),
  );
