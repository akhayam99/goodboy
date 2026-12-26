import { canonicalizeMarkers } from '../context/canonicalizeMarkers';
import { isReviewThreadId } from '../context/marker-parsing';
import { sha256Hex } from '../slug/sha256';
import { AUTO_HOST_ACTIONS_MAX } from './hostActionsMax';
import { isHostBranchName } from './isHostBranchName';
import { isHostMountRef } from './isHostMountRef';

export { AUTO_HOST_ACTIONS_MAX };

export type HostAction =
  | Readonly<{ kind: 'comment'; body: string }>
  | Readonly<{ kind: 'reply'; threadId: string; body: string }>
  | Readonly<{ kind: 'resolve'; threadId: string }>
  | Readonly<{ kind: 'retarget'; base: string }>
  | Readonly<{ kind: 'close' }>
  | Readonly<{ kind: 'deleteBranch'; name: string }>
  | Readonly<{ kind: 'renameBranch'; from: string; to: string; mount?: string }>
  | Readonly<{ kind: 'dropArea'; mount: string }>;

export type HostActionOutcome = Readonly<{
  kind: 'done' | 'already' | 'unsupported' | 'failed' | 'asked';
  line: string;
  previousBase?: string;
}>;

const TAGS = [
  'pr-comment',
  'thread-reply',
  'thread-resolve',
  'pr-retarget',
  'pr-close',
  'branch-delete',
  'branch-rename',
  'area-drop',
] as const;
const OPEN = '<<';
const OPEN_END = '>>';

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
  readonly name: string;
};

const attrOf = ({ attrs, name }: AttrsParams): string => {
  const marker = ` ${name}="`;
  const start = attrs.indexOf(marker);
  if (start < 0) {
    return '';
  }
  const from = start + marker.length;
  const end = attrs.indexOf('"', from);
  return end < 0 ? '' : attrs.slice(from, end).trim();
};

type ReadParams = TextParams & {
  readonly max: number;
};

const readHostActions = ({ text: rawText, max }: ReadParams): ReadonlyArray<HostAction> => {
  const text = canonicalizeMarkers({ text: rawText });
  const actions: HostAction[] = [];
  const unclosed = new Set<string>();
  let cursor = 0;
  while (actions.length < max) {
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
    const attrs = text.slice(open + OPEN.length + tag.length, openEnd);
    const threadId = attrOf({ attrs, name: 'id' });
    const base = attrOf({ attrs, name: 'base' });
    const branch = attrOf({ attrs, name: 'name' });
    const from = attrOf({ attrs, name: 'from' });
    const to = attrOf({ attrs, name: 'to' });
    const mount = attrOf({ attrs, name: 'mount' });
    if (tag === 'pr-comment' && body !== '') {
      actions.push({ kind: 'comment', body });
    }
    if (tag === 'thread-reply' && body !== '' && isReviewThreadId(threadId)) {
      actions.push({ kind: 'reply', threadId, body });
    }
    if (tag === 'thread-resolve' && isReviewThreadId(threadId)) {
      actions.push({ kind: 'resolve', threadId });
    }
    if (tag === 'pr-retarget' && isHostBranchName({ name: base })) {
      actions.push({ kind: 'retarget', base });
    }
    if (tag === 'pr-close') {
      actions.push({ kind: 'close' });
    }
    if (tag === 'branch-delete' && isHostBranchName({ name: branch })) {
      actions.push({ kind: 'deleteBranch', name: branch });
    }
    if (
      tag === 'branch-rename' &&
      isHostBranchName({ name: from }) &&
      isHostBranchName({ name: to }) &&
      from !== to &&
      (mount === '' || isHostMountRef({ value: mount }))
    ) {
      actions.push({ kind: 'renameBranch', from, to, ...(mount === '' ? {} : { mount }) });
    }
    if (tag === 'area-drop' && isHostMountRef({ value: mount })) {
      actions.push({ kind: 'dropArea', mount });
    }
  }
  return actions;
};

export const hostActionsOf = ({ text }: TextParams): ReadonlyArray<HostAction> =>
  readHostActions({ text, max: AUTO_HOST_ACTIONS_MAX });

export const hostActionsLeftOutOf = ({ text }: TextParams): number =>
  Math.max(
    0,
    readHostActions({ text, max: Number.POSITIVE_INFINITY }).length - AUTO_HOST_ACTIONS_MAX,
  );

const keyTargetOf = ({ action }: ActionParams): string => {
  if (action.kind === 'retarget') {
    return action.base;
  }
  if (action.kind === 'deleteBranch') {
    return action.name;
  }
  if (action.kind === 'renameBranch') {
    const names = `${action.from}>${action.to}`;
    return action.mount === undefined ? names : `${names}@${action.mount}`;
  }
  if (action.kind === 'dropArea') {
    return action.mount;
  }
  if (action.kind === 'close') {
    return '';
  }
  return action.kind === 'comment' ? '' : action.threadId;
};

const keyBodyOf = ({ action }: ActionParams): string =>
  action.kind === 'comment' || action.kind === 'reply' ? action.body : '';

export const hostActionKeyOf = ({ treeId, action }: KeyParams): string =>
  sha256Hex(
    JSON.stringify([treeId, action.kind, keyTargetOf({ action }), keyBodyOf({ action })]),
  ).slice(0, 16);

type KeyOnlyParams = {
  readonly key: string;
};

export const hostActionMarkerOf = ({ key }: KeyOnlyParams): string =>
  `<!-- goodboy-action:${key} -->`;

export const hostActionLabelOf = ({ action }: ActionParams): string => {
  if (action.kind === 'comment') {
    return 'comment on the pull request';
  }
  if (action.kind === 'reply') {
    return `reply to thread ${action.threadId}`;
  }
  if (action.kind === 'resolve') {
    return `resolve thread ${action.threadId}`;
  }
  if (action.kind === 'retarget') {
    return `change the base of the pull request to ${action.base}`;
  }
  if (action.kind === 'close') {
    return 'close the pull request and keep its branch';
  }
  if (action.kind === 'renameBranch') {
    const names = `rename the branch ${action.from} to ${action.to}`;
    return action.mount === undefined ? names : `${names} in ${action.mount}`;
  }
  if (action.kind === 'dropArea') {
    return `drop the area ${action.mount}`;
  }
  return `delete the remote branch ${action.name}`;
};
