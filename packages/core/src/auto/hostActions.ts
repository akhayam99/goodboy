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

const BLOCK_RE =
  /<<(pr-comment|thread-reply|thread-resolve)((?:[ \t]+[a-z]+="[^"\n]*")*)>>([\s\S]*?)<<\/\1>>/g;
const ID_RE = /[ \t]id="([^"\n]+)"/;

type TextParams = {
  readonly text: string;
};

type ActionParams = {
  readonly action: HostAction;
};

type KeyParams = ActionParams & {
  readonly treeId: string;
};

export const hostActionsOf = ({ text }: TextParams): ReadonlyArray<HostAction> => {
  const actions: HostAction[] = [];
  for (const match of text.matchAll(BLOCK_RE)) {
    const body = (match[3] ?? '').trim();
    const threadId = ID_RE.exec(match[2] ?? '')?.[1]?.trim() ?? '';
    if (match[1] === 'pr-comment' && body !== '') {
      actions.push({ kind: 'comment', body });
    }
    if (match[1] === 'thread-reply' && body !== '' && isReviewThreadId(threadId)) {
      actions.push({ kind: 'reply', threadId, body });
    }
    if (match[1] === 'thread-resolve' && isReviewThreadId(threadId)) {
      actions.push({ kind: 'resolve', threadId });
    }
  }
  return actions.slice(0, AUTO_HOST_ACTIONS_MAX);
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
