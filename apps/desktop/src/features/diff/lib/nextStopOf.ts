import type { FileDiff } from '@goodboy/types';
import type { DiffThread } from '../components/DiffView/types';
import { nextFileOf } from './nextFileOf';
import type { ViewedState } from './reviewedFiles';

type Params = {
  readonly files: ReadonlyArray<FileDiff>;
  readonly waiting: ReadonlyArray<DiffThread>;
  readonly seenThreadIds: ReadonlySet<string>;
  readonly stateOf: (file: FileDiff) => ViewedState;
  readonly active: string | null;
};

export type NextStop =
  | { readonly kind: 'thread'; readonly thread: DiffThread }
  | { readonly kind: 'file'; readonly path: string };

export const nextStopOf = ({
  files,
  waiting,
  seenThreadIds,
  stateOf,
  active,
}: Params): NextStop | null => {
  const unseen = waiting.find((thread) => !seenThreadIds.has(thread.id));
  if (unseen !== undefined) {
    return { kind: 'thread', thread: unseen };
  }
  const path = nextFileOf({ files, stateOf, active });
  if (path !== null) {
    return { kind: 'file', path };
  }
  const [first] = waiting;
  return first === undefined ? null : { kind: 'thread', thread: first };
};
