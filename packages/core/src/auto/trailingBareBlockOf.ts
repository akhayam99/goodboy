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

type JsonParams = {
  readonly json: string;
};

export type TrailingBareBlock = Readonly<{
  start: number;
  json: string | null;
}>;

const FENCE = '```';
const FENCE_LANGUAGE_RE = /^[a-zA-Z0-9]*$/;
const ACTION_HEAD = '{"action":"';
const PARTIAL_HEAD_CHARS = 200;
const MAX_UNCLOSED = 32;

type ActionParams = {
  readonly name: unknown;
};

const isAction = ({ name }: ActionParams): boolean =>
  AUTO_BLOCK_ACTIONS.some((action) => action === name);

const hasAction = ({ json }: JsonParams): boolean => {
  try {
    const value: unknown = JSON.parse(escapeControlCharsInStrings({ value: json }));
    return isRecord(value) && isAction({ name: value['action'] });
  } catch {
    return false;
  }
};

const fenceStartOf = ({ text, start }: StartParams): number => {
  const head = text.slice(0, start).trimEnd();
  const fence = head.lastIndexOf(FENCE);
  if (fence < 0 || !FENCE_LANGUAGE_RE.test(head.slice(fence + FENCE.length))) {
    return start;
  }
  return fence;
};

const isPartialAction = ({ text, start }: StartParams): boolean => {
  const compact = text.slice(start, start + PARTIAL_HEAD_CHARS).replace(/\s/g, '');
  if (compact.length < ACTION_HEAD.length) {
    return compact.length >= 3 && ACTION_HEAD.startsWith(compact);
  }
  if (!compact.startsWith(ACTION_HEAD)) {
    return false;
  }
  const [name = '', ...rest] = compact.slice(ACTION_HEAD.length).split('"');
  return rest.length > 0
    ? isAction({ name })
    : AUTO_BLOCK_ACTIONS.some((action) => action.startsWith(name));
};

export const trailingBareBlockOf = ({ text }: Params): TrailingBareBlock | null => {
  let start = text.indexOf('{');
  let unclosed = 0;
  while (start >= 0 && unclosed < MAX_UNCLOSED) {
    const end = objectEndOf({ text, from: start });
    if (end === null && isPartialAction({ text, start })) {
      return { start: fenceStartOf({ text, start }), json: null };
    }
    const after = end === null ? null : text.slice(end).trim();
    if (end !== null && (after === '' || after === FENCE)) {
      const json = text.slice(start, end);
      return hasAction({ json }) ? { start: fenceStartOf({ text, start }), json } : null;
    }
    unclosed += end === null ? 1 : 0;
    start = text.indexOf('{', end ?? start + 1);
  }
  return null;
};
