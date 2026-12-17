const SLOT_RE = /(\d+)/g;
const SLOT_OPEN = '';
const SLOT_CLOSE = '';
const FENCE_CLOSE_RE = /[ ]{0,3}(`{3,}|~{3,})[ \t]*(?:\n|$)/y;
const TRAILING_NEWLINE_RE = /\n$/;

type TextParams = {
  readonly text: string;
};

export type MaskedCode = {
  readonly text: string;
  readonly restore: (params: TextParams) => string;
};

type AtParams = {
  readonly text: string;
  readonly at: number;
};

type EndParams = {
  readonly end: number;
};

type InlineEnd = {
  readonly end: number;
  readonly run: number;
};

const runLengthOf = ({ text, at }: AtParams): number => {
  const char = text.charAt(at);
  let end = at;
  while (text.charAt(end) === char) {
    end += 1;
  }
  return end - at;
};

type FenceOpen = {
  readonly fence: string;
  readonly next: number;
};

const fenceOpenOf = ({ text, at }: AtParams): FenceOpen | null => {
  let mark = at;
  while (mark - at < 3 && text.charAt(mark) === ' ') {
    mark += 1;
  }
  const char = text.charAt(mark);
  if (char !== '`' && char !== '~') {
    return null;
  }
  const length = runLengthOf({ text, at: mark });
  if (length < 3) {
    return null;
  }
  const lineEnd = text.indexOf('\n', mark);
  const stop = lineEnd === -1 ? text.length : lineEnd;
  if (char === '`' && text.slice(mark + length, stop).includes('`')) {
    return null;
  }
  return { fence: char.repeat(length), next: lineEnd === -1 ? text.length : lineEnd + 1 };
};

const fenceEndOf = ({ text, at }: AtParams): number | null => {
  const open = fenceOpenOf({ text, at });
  if (open === null) {
    return null;
  }
  const { fence } = open;
  let line = open.next;
  while (line < text.length) {
    FENCE_CLOSE_RE.lastIndex = line;
    const close = FENCE_CLOSE_RE.exec(text);
    const closeFence = close?.[1] ?? '';
    if (
      close !== null &&
      closeFence.startsWith(fence.charAt(0)) &&
      closeFence.length >= fence.length
    ) {
      return line + close[0].replace(TRAILING_NEWLINE_RE, '').length;
    }
    const next = text.indexOf('\n', line);
    if (next === -1) {
      return text.length;
    }
    line = next + 1;
  }
  return text.length;
};

const inlineEndOf = ({ text, at }: AtParams): InlineEnd => {
  const run = runLengthOf({ text, at });
  const lineEnd = text.indexOf('\n', at);
  const limit = lineEnd === -1 ? text.length : lineEnd;
  let cursor = at + run;
  while (cursor < limit) {
    const tick = text.indexOf('`', cursor);
    if (tick === -1 || tick >= limit) {
      break;
    }
    const length = runLengthOf({ text, at: tick });
    if (length === run) {
      return { end: tick + length, run };
    }
    cursor = tick + length;
  }
  return { end: -1, run };
};

const isLineStart = ({ text, at }: AtParams): boolean => at === 0 || text.charAt(at - 1) === '\n';

export const maskCode = ({ text }: TextParams): MaskedCode => {
  const spans: string[] = [];
  const restore = ({ text: masked }: TextParams): string =>
    masked.replace(SLOT_RE, (_slot, index: string) => spans[Number(index)] ?? '');
  if (!text.includes('`') && !text.includes('~~~')) {
    return { text, restore };
  }
  let out = '';
  let at = 0;
  const mask = ({ end }: EndParams): void => {
    spans.push(text.slice(at, end));
    out += `${SLOT_OPEN}${spans.length - 1}${SLOT_CLOSE}`;
    at = end;
  };
  while (at < text.length) {
    const char = text.charAt(at);
    if ((char === '`' || char === '~' || char === ' ') && isLineStart({ text, at })) {
      const fenceEnd = fenceEndOf({ text, at });
      if (fenceEnd !== null) {
        mask({ end: fenceEnd });
        continue;
      }
    }
    if (char === '`') {
      const { end, run } = inlineEndOf({ text, at });
      if (end === -1) {
        out += text.slice(at, at + run);
        at += run;
        continue;
      }
      mask({ end });
      continue;
    }
    out += char;
    at += 1;
  }
  return { text: out, restore };
};
