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
const CLOSING_FENCE_RE = /^\s*```[ \t]*(?=\n|$)/;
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
  const newline = text.lastIndexOf('\n', start - 1);
  return text.slice(newline < 0 ? 0 : newline + 1, start).trim() === '';
};

const fenceStartOf = ({ text, start }: StartParams): number => {
  const head = text.slice(0, start).trimEnd();
  const fence = head.lastIndexOf(FENCE);
  return fence >= 0 && LABEL_RE.test(head.slice(fence + FENCE.length)) ? fence : start;
};

const spanEndOf = ({ text, end, isFenced }: EndParams): number | null => {
  const newline = text.indexOf('\n', end);
  const sameLine = text.slice(end, newline < 0 ? text.length : newline).trim();
  if (sameLine !== '' && sameLine !== FENCE) {
    return null;
  }
  const closing = isFenced ? CLOSING_FENCE_RE.exec(text.slice(end)) : null;
  return end + (closing === null ? 0 : closing[0].length);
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
  let start = text.indexOf('{');
  while (start >= 0) {
    const from = fenceStartOf({ text, start });
    const end = objectEndOf({ text, from: start });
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
    const isBlock =
      spanEnd !== null && (text.slice(end).trim() === '' || isLineStart({ text, start }));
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
