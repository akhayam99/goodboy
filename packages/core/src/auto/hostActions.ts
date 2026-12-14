import { isReviewThreadId } from '../context/marker-parsing';
import { sha256Hex } from '../slug/sha256';

export const AUTO_HOST_ACTIONS_MAX = 20;

export type HostAction =
  | Readonly<{ kind: 'comment'; body: string }>
  | Readonly<{ kind: 'reply'; threadId: string; body: string }>
  | Readonly<{ kind: 'resolve'; threadId: string }>;

export type HostActionOutcome = Readonly<{
  kind: 'done' | 'already' | 'unsupported' | 'failed';
  line: string;
}>;

const TAGS = ['pr-comment', 'thread-reply', 'thread-resolve'] as const;
const OPEN = '<<';
const OPEN_END = '>>';
const ID_ATTR = ' id="';

type TextParams = {
  readonly text: string;
};

type ActionParams = {
  readonly action: HostAction;
};

type KeyParams = ActionParams & {
  readonly treeId: string;
};

type TagParams = {
  readonly text: string;
  readonly at: number;
};

const tagAt = ({ text, at }: TagParams): (typeof TAGS)[number] | null =>
  TAGS.find((tag) => text.startsWith(tag, at) && /[ \t>]/.test(text.charAt(at + tag.length))) ??
  null;

type AttrsParams = {
  readonly attrs: string;
};

const threadIdOf = ({ attrs }: AttrsParams): string => {
  const start = attrs.indexOf(ID_ATTR);
  if (start < 0) {
    return '';
  }
  const from = start + ID_ATTR.length;
  const end = attrs.indexOf('"', from);
  return end < 0 ? '' : attrs.slice(from, end).trim();
};

export const hostActionsOf = ({ text }: TextParams): ReadonlyArray<HostAction> => {
  const actions: HostAction[] = [];
  const unclosed = new Set<string>();
  let cursor = 0;
  while (actions.length < AUTO_HOST_ACTIONS_MAX) {
    const open = text.indexOf(OPEN, cursor);
    if (open < 0) {
      break;
    }
    const tag = tagAt({ text, at: open + OPEN.length });
    const openEnd = tag === null ? -1 : text.indexOf(OPEN_END, open + OPEN.length + tag.length);
    if (tag === null || openEnd < 0 || unclosed.has(tag)) {
      cursor = open + OPEN.length;
      continue;
    }
    const closeMarker = `<</${tag}>>`;
    const close = text.indexOf(closeMarker, openEnd + OPEN_END.length);
    if (close < 0) {
      unclosed.add(tag);
      cursor = open + OPEN.length;
      continue;
    }
    cursor = close + closeMarker.length;
    const body = text.slice(openEnd + OPEN_END.length, close).trim();
    const threadId = threadIdOf({ attrs: text.slice(open + OPEN.length + tag.length, openEnd) });
    if (tag === 'pr-comment' && body !== '') {
      actions.push({ kind: 'comment', body });
    }
    if (tag === 'thread-reply' && body !== '' && isReviewThreadId(threadId)) {
      actions.push({ kind: 'reply', threadId, body });
    }
    if (tag === 'thread-resolve' && isReviewThreadId(threadId)) {
      actions.push({ kind: 'resolve', threadId });
    }
  }
  return actions;
};

export const hostActionKeyOf = ({ treeId, action }: KeyParams): string =>
  sha256Hex(
    JSON.stringify([
      treeId,
      action.kind,
      action.kind === 'comment' ? '' : action.threadId,
      action.kind === 'resolve' ? '' : action.body,
    ]),
  ).slice(0, 16);

type KeyOnlyParams = {
  readonly key: string;
};

export const hostActionMarkerOf = ({ key }: KeyOnlyParams): string =>
  `<!-- goodboy-action:${key} -->`;

export const hostActionLabelOf = ({ action }: ActionParams): string =>
  action.kind === 'comment'
    ? 'comment on the pull request'
    : action.kind === 'reply'
      ? `reply to thread ${action.threadId}`
      : `resolve thread ${action.threadId}`;
