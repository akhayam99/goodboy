import { ownValue } from '@goodboy/core/own-value';
import type { DiffView, MountId, SessionId } from '@goodboy/types';
import { STORAGE_PREFIXES, persistedPref } from '../../../shared/lib/storage-keys';

export type ViewedState = 'none' | 'viewed' | 'stale' | 'checking' | 'unread';

export type ReviewedMark = {
  readonly content: string;
  readonly at?: number;
  readonly blob?: string;
};

type CountsOnlyMark = string;

export type ReviewedMap = Readonly<Record<string, ReviewedMark | CountsOnlyMark>>;

const viewKeyOf = (view: DiffView): string => {
  if (view.kind === 'commit') {
    return `commit:${view.sha}`;
  }
  if (view.kind === 'working') {
    return `working:${view.scope}`;
  }
  return 'branch';
};

type TargetParams = {
  readonly sessionId: SessionId | null;
  readonly view: DiffView;
  readonly mountId: MountId | null;
  readonly scope?: string | null;
};

export const reviewedKeyOf = ({
  sessionId,
  view,
  mountId,
  scope = null,
}: TargetParams): string | null => {
  if (sessionId === null) {
    return null;
  }
  const owner = mountId === null ? sessionId : `${sessionId}:${mountId}`;
  return `${STORAGE_PREFIXES.diffReviewed}${owner}:${scope ?? viewKeyOf(view)}`;
};

const NOTHING_REVIEWED: ReviewedMap = {};

type KeyParams = {
  readonly key: string | null;
};

const reviewedPref = ({ key }: { readonly key: string }) =>
  persistedPref<ReviewedMap>({
    key,
    fallback: NOTHING_REVIEWED,
    parse: (raw) => {
      const parsed: unknown = JSON.parse(raw);
      return parsed !== null && typeof parsed === 'object' ? (parsed as ReviewedMap) : undefined;
    },
  });

export const readReviewedMap = ({ key }: KeyParams): ReviewedMap =>
  key === null ? NOTHING_REVIEWED : reviewedPref({ key }).read();

type SaveParams = {
  readonly key: string | null;
  readonly current: ReviewedMap;
  readonly contents: ReadonlyMap<string, string | null>;
  readonly at?: number;
};

export const saveReviewedContents = ({
  key,
  current,
  contents,
  at = Date.now(),
}: SaveParams): ReviewedMap => {
  const before = key === null ? current : readReviewedMap({ key });
  const kept = Object.entries(before).filter(([path]) => !contents.has(path));
  const added = [...contents].flatMap(([path, content]) =>
    content === null ? [] : [[path, { content, at }] as const],
  );
  const next: ReviewedMap = Object.fromEntries([...kept, ...added]);
  if (key !== null) {
    reviewedPref({ key }).write(next);
  }
  return next;
};

type BlobParams = {
  readonly key: string | null;
  readonly current: ReviewedMap;
  readonly contents: ReadonlyMap<string, string | null>;
  readonly blobs: Readonly<Record<string, string>>;
};

export const saveReviewedBlobs = ({ key, current, contents, blobs }: BlobParams): ReviewedMap => {
  const before = key === null ? current : readReviewedMap({ key });
  const next: ReviewedMap = Object.fromEntries(
    Object.entries(before).map(([path, mark]) => {
      const blob = ownValue({ table: blobs, key: path });
      const isSameLook = typeof mark !== 'string' && mark.content === contents.get(path);
      return [path, blob !== undefined && isSameLook ? { ...mark, blob } : mark] as const;
    }),
  );
  if (key !== null) {
    reviewedPref({ key }).write(next);
  }
  return next;
};

type StateParams = {
  readonly path: string;
  readonly map: ReviewedMap;
  readonly content: string | null;
};

export const viewedStateOf = ({ path, map, content }: StateParams): ViewedState => {
  const saved = ownValue({ table: map, key: path });
  if (saved === undefined || typeof saved === 'string') {
    return 'none';
  }
  if (content === null) {
    return 'checking';
  }
  return saved.content === content ? 'viewed' : 'stale';
};
