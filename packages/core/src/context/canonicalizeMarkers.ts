import { canonicalizeMarkerEdits, NEEDS_WORK_RE } from './canonicalizeMarkerEdits';
import { MARKER_NAMES } from './markerNames';

const BLOCK_NAMES: ReadonlySet<string> = new Set(MARKER_NAMES.block);
const KNOWN_NAMES: ReadonlyArray<string> = [
  ...MARKER_NAMES.block,
  ...MARKER_NAMES.self,
  ...MARKER_NAMES.other,
];
const NAMES_ALT = [...KNOWN_NAMES].sort((a, b) => b.length - a.length).join('|');
const TAIL_RE = /<{1,2}\/?([a-z-]*)$/i;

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
  let out = '';
  let cursor = 0;
  for (const edit of canonicalizeMarkerEdits({ text })) {
    out += text.slice(cursor, edit.start) + edit.text;
    cursor = edit.end;
  }
  return closeTail({ text: out + text.slice(cursor) });
};
