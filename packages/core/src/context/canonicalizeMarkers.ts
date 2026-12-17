import { MARKER_NAMES } from './markerNames';

const BLOCK_NAMES: ReadonlySet<string> = new Set(MARKER_NAMES.block);
const OTHER_NAMES: ReadonlySet<string> = new Set(MARKER_NAMES.other);
const KNOWN_NAMES: ReadonlyArray<string> = [
  ...MARKER_NAMES.block,
  ...MARKER_NAMES.self,
  ...MARKER_NAMES.other,
];
const NAMES_ALT = [...KNOWN_NAMES].sort((a, b) => b.length - a.length).join('|');
const ANGLE = String.raw`(?:\\?<|&lt;)`;
const NEEDS_WORK_RE = new RegExp(
  String.raw`\\[<>]|&(?:lt|gt|quot|apos|#39);|<<\s|<<\/?[A-Z]|=\s*[“”]|${ANGLE}{1,2}[ \t]*\/?${ANGLE}?\/?(?:${NAMES_ALT})(?![\w-])`,
);
const OPEN_RE = new RegExp(
  String.raw`(?:${ANGLE}{2}[ \t]*(\/?)|${ANGLE}(\/)${ANGLE}?)(${NAMES_ALT})(?![\w-])`,
  'gi',
);
const MAX_TAG_CHARS = 600;
const QUOTE_RE = /^(?:\\?"|&quot;|[“”])/;
const CLOSE_RE = /^(?:\\?>|&gt;)/;
const ATTR_PAIR_RE = /[\w-]+\s*=\s*(?:"[^"]*"|[^\s"'<>]+)/g;
const NEWLINE_GAP_RE = /^\n[ \t]*\n/;
const BARE_ATTR_RE = /"[^"]*"|(?<![\w-])([\w-]+)=([^\s"'<>]+)/g;
const QUOTED_RE = /"[^"]*"/g;
const TAIL_RE = /<{1,2}\/?([a-z-]*)$/i;

type ScanParams = {
  readonly text: string;
  readonly from: number;
};

type Scanned = {
  readonly inner: string;
  readonly end: number;
  readonly closeLength: number;
};

const scanInner = ({ text, from }: ScanParams): Scanned | null => {
  let isQuoted = false;
  const limit = Math.min(text.length, from + MAX_TAG_CHARS);
  for (let i = from; i < limit; i += 1) {
    const rest = text.slice(i, i + 8);
    if (rest.startsWith('\n') && NEWLINE_GAP_RE.test(text.slice(i, i + 40))) {
      return null;
    }
    const quote = QUOTE_RE.exec(rest);
    if (quote !== null) {
      isQuoted = !isQuoted;
      i += quote[0].length - 1;
      continue;
    }
    if (isQuoted) {
      continue;
    }
    const first = CLOSE_RE.exec(rest);
    if (first === null) {
      if (rest.startsWith('<')) {
        return null;
      }
      continue;
    }
    const second = CLOSE_RE.exec(text.slice(i + first[0].length, i + first[0].length + 8));
    const closeLength = first[0].length + (second === null ? 0 : second[0].length);
    return {
      inner: text.slice(from, i),
      end: i + closeLength,
      closeLength: second === null ? 1 : 2,
    };
  }
  return null;
};

type InnerParams = {
  readonly inner: string;
};

const joinWrapped = ({ inner }: InnerParams): string =>
  inner
    .replace(QUOTED_RE, (value) => {
      if (!value.includes('\n')) {
        return value;
      }
      const body = value.slice(1, -1);
      const isToken = !/[ \t]/.test(body.replace(/\s*\n\s*/g, ''));
      return `"${body.replace(/\s*\n\s*/g, isToken ? '' : ' ')}"`;
    })
    .replace(/\s*\n\s*/g, ' ');

const cleanInner = ({ inner }: InnerParams): string => {
  const unescaped = inner
    .replace(/\\(["'<>])/g, '$1')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
  const curly = unescaped.replace(/=\s*[“”]([^“”"]*)[“”]/g, '="$1"');
  return joinWrapped({ inner: curly }).replace(
    BARE_ATTR_RE,
    (whole, key?: string, value?: string) =>
      key === undefined ? whole : `${key}="${value ?? ''}"`,
  );
};

type NameParams = {
  readonly text: string;
  readonly name: string;
  readonly from: number;
};

const isCloserAt = ({ text, name, from }: NameParams): boolean =>
  new RegExp(String.raw`^${ANGLE}{1,2}\/${ANGLE}?${name}(?![\w-])`, 'i').test(
    text.slice(from, from + 40),
  );

type TailParams = {
  readonly text: string;
};

const unclosedBlockName = ({ text }: TailParams): string | null => {
  const open = new RegExp(
    String.raw`<<(${NAMES_ALT})(?:[ \t\n][^<>]*)?>>|<<\/(${NAMES_ALT})>>`,
    'g',
  );
  const stack: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = open.exec(text)) !== null) {
    const opened = match[1];
    const closed = match[2];
    if (opened !== undefined && BLOCK_NAMES.has(opened)) {
      stack.push(opened);
    }
    if (closed !== undefined) {
      const at = stack.lastIndexOf(closed);
      if (at >= 0) {
        stack.splice(at, 1);
      }
    }
  }
  return stack.at(-1) ?? null;
};

const closeTail = ({ text }: TailParams): string => {
  const tail = TAIL_RE.exec(text);
  if (tail === null) {
    return text;
  }
  const typed = (tail[1] ?? '').toLowerCase();
  const name = unclosedBlockName({ text: text.slice(0, tail.index) });
  if (name === null || !name.startsWith(typed)) {
    return text;
  }
  const hasSlash = tail[0].includes('/');
  if (typed !== '' && !hasSlash) {
    return text;
  }
  return `${text.slice(0, tail.index)}<</${name}>>`;
};

type CanonicalParams = {
  readonly text: string;
};

export const canonicalizeMarkers = ({ text }: CanonicalParams): string => {
  if (!text.includes('<') && !text.includes('&')) {
    return text;
  }
  if (!NEEDS_WORK_RE.test(text) && !TAIL_RE.test(text)) {
    return text;
  }
  OPEN_RE.lastIndex = 0;
  let out = '';
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = OPEN_RE.exec(text)) !== null) {
    const from = match.index + match[0].length;
    const scanned = scanInner({ text, from });
    if (scanned === null) {
      continue;
    }
    const isShortLead = match[2] !== undefined;
    const slash = match[1] === '/' || isShortLead ? '/' : '';
    const name = (match[3] ?? '').toLowerCase();
    const isBlock = BLOCK_NAMES.has(name);
    const isOther = OTHER_NAMES.has(name);
    if (isShortLead && scanned.closeLength !== 2) {
      continue;
    }
    if (slash === '/' && !isBlock && !isOther) {
      continue;
    }
    if (slash === '/' && scanned.inner.trim() !== '') {
      continue;
    }
    if (scanned.closeLength === 1 && slash === '') {
      if (joinWrapped({ inner: scanned.inner }).replace(ATTR_PAIR_RE, '').trim() !== '') {
        continue;
      }
      if (isBlock && !isCloserAt({ text, name, from: scanned.end })) {
        continue;
      }
      if (isOther) {
        continue;
      }
    }
    const inner = slash === '/' ? '' : cleanInner({ inner: scanned.inner });
    out += `${text.slice(cursor, match.index)}<<${slash}${name}${inner}>>`;
    cursor = scanned.end;
    OPEN_RE.lastIndex = scanned.end;
  }
  return closeTail({ text: out + text.slice(cursor) });
};
