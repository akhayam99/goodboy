import { isRecord } from '@goodboy/types/helpers';
import { escapeControlCharsInStrings } from '../providers/shared/escapeControlCharsInStrings';
import { AUTO_BLOCK_ACTIONS } from './autoBlockActions';
import { objectEndOf } from './objectEndOf';

type Params = {
  readonly text: string;
};

type StartParams = Params & {
  readonly start: number;
};

type EndParams = Params & {
  readonly end: number;
  readonly isFenced: boolean;
};

export type BareBlockSpan = Readonly<{
  start: number;
  end: number;
  json: string;
  kind: 'json' | 'malformed' | 'partial';
}>;

const FENCE = '```';
const ACTION_HEAD = '{"action":"';
const LABEL_RE = /^[a-zA-Z0-9]*$/;

const HEAD_RE = /^\{"action":"(\w*)("?)/;

const isActionHead = ({ text, start }: StartParams): boolean => {
  const compact = text.slice(start, start + 200).replace(/\s/g, '');
  const head = HEAD_RE.exec(compact);
  if (head === null) {
    return compact.length >= 3 && ACTION_HEAD.startsWith(compact);
  }
  const [, name = '', quote] = head;
  return AUTO_BLOCK_ACTIONS.some((action) =>
    quote === '"' ? action === name : action.startsWith(name),
  );
};

const isLineStart = ({ text, start }: StartParams): boolean => {
  for (let index = start - 1; index >= 0; index -= 1) {
    const char = text[index];
    if (char === '\n') {
      return true;
    }
    if (char !== ' ' && char !== '\t' && char !== '\r') {
      return false;
    }
  }
  return true;
};

const LOOKBACK = 64;
const WORK_FACTOR = 8;

const fenceStartOf = ({ text, start }: StartParams): number => {
  const from = Math.max(0, start - LOOKBACK);
  const head = text.slice(from, start).trimEnd();
  const fence = head.lastIndexOf(FENCE);
  return fence >= 0 && LABEL_RE.test(head.slice(fence + FENCE.length)) ? from + fence : start;
};

type FenceParams = {
  readonly text: string;
  readonly from: number;
};

const BLANKS = ' \t\r\n';

const closingFenceEndOf = ({ text, from }: FenceParams): number => {
  let index = from;
  while (index < text.length && BLANKS.includes(text.charAt(index))) {
    index += 1;
  }
  if (!text.startsWith(FENCE, index)) {
    return from;
  }
  let after = index + FENCE.length;
  while (text[after] === ' ' || text[after] === '\t') {
    after += 1;
  }
  return after >= text.length || text[after] === '\n' ? after : from;
};

const spanEndOf = ({ text, end, isFenced }: EndParams): number | null => {
  let index = end;
  while (text[index] === ' ' || text[index] === '\t' || text[index] === '\r') {
    index += 1;
  }
  if (index < text.length && text[index] !== '\n') {
    const newline = text.indexOf('\n', index);
    if (text.slice(index, newline < 0 ? text.length : newline).trim() !== FENCE) {
      return null;
    }
  }
  return isFenced ? closingFenceEndOf({ text, from: end }) : end;
};

type CandidateParams = StartParams & {
  readonly json: string;
};

const spanKindOf = ({
  text,
  start,
  json,
}: CandidateParams): BareBlockSpan['kind'] | 'plain' | null => {
  try {
    const value: unknown = JSON.parse(escapeControlCharsInStrings({ value: json }));
    return isRecord(value) && AUTO_BLOCK_ACTIONS.some((action) => action === value['action'])
      ? 'json'
      : 'plain';
  } catch {
    return isActionHead({ text, start }) ? 'malformed' : null;
  }
};

export const bareBlockSpansOf = ({ text }: Params): ReadonlyArray<BareBlockSpan> => {
  const spans: BareBlockSpan[] = [];
  const contentEnd = text.trimEnd().length;
  const budget = WORK_FACTOR * text.length + 1_000;
  let work = 0;
  let start = text.indexOf('{');
  while (start >= 0 && work <= budget) {
    const from = fenceStartOf({ text, start });
    const end = objectEndOf({ text, from: start });
    work += (end ?? text.length) - start + LOOKBACK;
    if (end === null) {
      if (isActionHead({ text, start })) {
        return [
          ...spans,
          { start: from, end: text.length, json: text.slice(start), kind: 'partial' },
        ];
      }
      start = text.indexOf('{', start + 1);
      continue;
    }
    const spanEnd = spanEndOf({ text, end, isFenced: from < start });
    const isBlock = spanEnd !== null && (end >= contentEnd || isLineStart({ text, start }));
    const json = text.slice(start, end);
    const kind = isBlock ? spanKindOf({ text, start, json }) : null;
    if (spanEnd !== null && (kind === 'json' || kind === 'malformed')) {
      spans.push({ start: from, end: spanEnd, json, kind });
      start = text.indexOf('{', spanEnd);
      continue;
    }
    start = text.indexOf('{', kind === 'plain' ? end : start + 1);
  }
  return spans;
};
