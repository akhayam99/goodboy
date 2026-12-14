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

type CandidateParams = StartParams & {
  readonly json: string;
};

export type BareBlockSpan = Readonly<{
  start: number;
  end: number;
  json: string;
  kind: 'json' | 'malformed';
}>;

const FENCE = '```';
const FENCE_LANGUAGE_RE = /^[a-zA-Z0-9]*$/;
const ACTION_HEAD = '{"action":"';
const HEAD_CHARS = 200;

type NameParams = {
  readonly name: unknown;
};

const isActionName = ({ name }: NameParams): boolean =>
  AUTO_BLOCK_ACTIONS.some((action) => action === name);

const hasActionHead = ({ text, start }: StartParams): boolean => {
  const compact = text.slice(start, start + HEAD_CHARS).replace(/\s/g, '');
  if (!compact.startsWith(ACTION_HEAD)) {
    return false;
  }
  const [name = '', ...rest] = compact.slice(ACTION_HEAD.length).split('"');
  return rest.length > 0 && isActionName({ name });
};

const spanKindOf = ({ text, start, json }: CandidateParams): BareBlockSpan['kind'] | null => {
  try {
    const value: unknown = JSON.parse(escapeControlCharsInStrings({ value: json }));
    return isRecord(value) && isActionName({ name: value['action'] }) ? 'json' : null;
  } catch {
    return hasActionHead({ text, start }) ? 'malformed' : null;
  }
};

const isLineStart = ({ text, start }: StartParams): boolean => {
  const newline = text.lastIndexOf('\n', start - 1);
  return text.slice(newline < 0 ? 0 : newline + 1, start).trim() === '';
};

const fenceStartOf = ({ text, start }: StartParams): number => {
  const head = text.slice(0, start).trimEnd();
  const fence = head.lastIndexOf(FENCE);
  if (fence < 0) {
    return start;
  }
  const label = head.slice(fence + FENCE.length);
  return FENCE_LANGUAGE_RE.test(label) ? fence : start;
};

const CLOSING_FENCE_RE = /^\s*```[ \t]*(?=\n|$)/;

const spanEndOf = ({ text, end, isFenced }: EndParams): number | null => {
  const newline = text.indexOf('\n', end);
  const sameLine = text.slice(end, newline < 0 ? text.length : newline).trim();
  if (sameLine !== '' && sameLine !== FENCE) {
    return null;
  }
  const closing = isFenced ? CLOSING_FENCE_RE.exec(text.slice(end)) : null;
  return end + (closing === null ? 0 : closing[0].length);
};

export const bareBlockSpansOf = ({ text }: Params): ReadonlyArray<BareBlockSpan> => {
  const spans: BareBlockSpan[] = [];
  let start = text.indexOf('{');
  while (start >= 0) {
    const end = objectEndOf({ text, from: start });
    if (end === null) {
      return spans;
    }
    const isFenced = fenceStartOf({ text, start }) < start;
    const spanEnd = isLineStart({ text, start }) ? spanEndOf({ text, end, isFenced }) : null;
    const json = text.slice(start, end);
    const kind = spanEnd === null ? null : spanKindOf({ text, start, json });
    if (spanEnd !== null && kind !== null) {
      spans.push({ start: fenceStartOf({ text, start }), end: spanEnd, json, kind });
      start = text.indexOf('{', spanEnd);
      continue;
    }
    start = text.indexOf('{', start + 1);
  }
  return spans;
};
