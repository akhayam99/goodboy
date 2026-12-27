import { findSecretRanges } from '../secret-scan';
import { credentialRangesOf } from './credentialRangesOf';
import type { SecretRange } from './types';

type Params = {
  readonly text: string;
};

export type RedactedText = {
  readonly text: string;
  readonly hidden: number;
};

const KEY_OPEN = '-----BEGIN ';
const KEY_CLOSE = '-----END ';
const DASHES = '-----';
const PRIVATE_KEY = 'PRIVATE KEY';
const MAX_KEY_HEADER = 80;
const PREFIXED_KEYS = /\bsk-(ant|proj)-[A-Za-z0-9_-]{20,}/g;

const privateKeyRangesOf = ({ text }: Params): ReadonlyArray<SecretRange> => {
  const ranges: SecretRange[] = [];
  let start = text.indexOf(KEY_OPEN);
  while (start >= 0) {
    const headerStart = start + KEY_OPEN.length;
    const header = text.slice(headerStart, headerStart + MAX_KEY_HEADER);
    const headerEnd = header.indexOf(DASHES);
    if (headerEnd < 0 || !header.slice(0, headerEnd).includes(PRIVATE_KEY)) {
      start = text.indexOf(KEY_OPEN, headerStart);
      continue;
    }
    const close = text.indexOf(KEY_CLOSE, headerStart);
    const closeEnd = close < 0 ? -1 : text.indexOf(DASHES, close + KEY_CLOSE.length);
    const end = closeEnd < 0 ? text.length : closeEnd + DASHES.length;
    ranges.push({ start, end, label: 'private-key' });
    start = text.indexOf(KEY_OPEN, end);
  }
  return ranges;
};

const prefixedKeyRangesOf = ({ text }: Params): ReadonlyArray<SecretRange> =>
  Array.from(text.matchAll(PREFIXED_KEYS), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
    label: match[1] === 'ant' ? 'anthropic-key' : 'openai-key',
  }));

export const redactSecrets = ({ text }: Params): RedactedText => {
  const ranges = [
    ...privateKeyRangesOf({ text }),
    ...prefixedKeyRangesOf({ text }),
    ...credentialRangesOf({ text }),
    ...findSecretRanges({ text }).map(({ kind, value, index }) => ({
      start: index,
      end: index + value.length,
      label: kind,
    })),
  ].sort((left, right) =>
    left.start === right.start ? right.end - left.end : left.start - right.start,
  );
  const parts: string[] = [];
  let cursor = 0;
  let hidden = 0;
  for (const range of ranges) {
    if (range.start < cursor) {
      if (range.end > cursor) {
        cursor = range.end;
      }
      continue;
    }
    parts.push(text.slice(cursor, range.start), `[redacted: ${range.label}]`);
    cursor = range.end;
    hidden += 1;
  }
  parts.push(text.slice(cursor));
  return { text: parts.join(''), hidden };
};
