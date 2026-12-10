import { AUTO_BLOCK_ACTIONS } from './autoBlockActions';

type Params = {
  readonly text: string;
};

export type BareBlockRange = Readonly<{
  start: number;
  end: number;
  isComplete: boolean;
}>;

type EndParams = {
  readonly text: string;
  readonly from: number;
};

const OBJECT_START_RE = /\{\s*"action"\s*:\s*"([a-z]+)"/g;
const FENCE_BEFORE_RE = /```[a-zA-Z]*[ \t]*\n?[ \t]*$/;
const FENCE_AFTER_RE = /^[ \t]*\n?[ \t]*```/;
const ACTION_PREFIX = '{"action":"';

const objectEndOf = ({ text, from }: EndParams): number | null => {
  let depth = 0;
  let isInString = false;
  let isEscaped = false;
  for (let index = from; index < text.length; index += 1) {
    const char = text[index];
    if (isInString) {
      if (isEscaped) {
        isEscaped = false;
        continue;
      }
      if (char === '\\') {
        isEscaped = true;
        continue;
      }
      isInString = char !== '"';
      continue;
    }
    if (char === '"') {
      isInString = true;
      continue;
    }
    if (char === '{') {
      depth += 1;
      continue;
    }
    if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        return index + 1;
      }
    }
  }
  return null;
};

type FenceParams = {
  readonly text: string;
  readonly start: number;
  readonly end: number;
};

const withFenceOf = ({ text, start, end }: FenceParams): BareBlockRange => {
  const before = FENCE_BEFORE_RE.exec(text.slice(0, start));
  if (before === null) {
    return { start, end, isComplete: true };
  }
  const after = FENCE_AFTER_RE.exec(text.slice(end));
  return {
    start: start - before[0].length,
    end: after === null ? end : end + after[0].length,
    isComplete: true,
  };
};

const partialTailOf = ({ text }: Params): BareBlockRange | null => {
  const start = text.lastIndexOf('{');
  if (start < 0) {
    return null;
  }
  const compact = text.slice(start).replace(/\s/g, '');
  const isPrefix = compact.length >= 3 && ACTION_PREFIX.startsWith(compact);
  const named = /^\{"action":"([a-z]*)$/.exec(compact);
  const isNamePrefix =
    named !== null && AUTO_BLOCK_ACTIONS.some((action) => action.startsWith(named[1] ?? ''));
  if (!isPrefix && !isNamePrefix) {
    return null;
  }
  const before = FENCE_BEFORE_RE.exec(text.slice(0, start));
  return {
    start: start - (before === null ? 0 : before[0].length),
    end: text.length,
    isComplete: false,
  };
};

export const bareBlockRangesOf = ({ text }: Params): ReadonlyArray<BareBlockRange> => {
  const ranges: BareBlockRange[] = [];
  let from = 0;
  OBJECT_START_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = OBJECT_START_RE.exec(text)) !== null) {
    if (match.index < from || !AUTO_BLOCK_ACTIONS.some((action) => action === match?.[1])) {
      continue;
    }
    const end = objectEndOf({ text, from: match.index });
    if (end === null) {
      const before = FENCE_BEFORE_RE.exec(text.slice(0, match.index));
      ranges.push({
        start: match.index - (before === null ? 0 : before[0].length),
        end: text.length,
        isComplete: false,
      });
      return ranges;
    }
    const range = withFenceOf({ text, start: match.index, end });
    ranges.push(range);
    from = range.end;
    OBJECT_START_RE.lastIndex = range.end;
  }
  const tail = partialTailOf({ text });
  if (tail !== null && tail.start >= from) {
    ranges.push(tail);
  }
  return ranges;
};
