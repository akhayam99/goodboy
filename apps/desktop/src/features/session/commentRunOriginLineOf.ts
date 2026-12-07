import { commentPlaceOf } from '../resolve/commentPlaceOf';
import { COMMENT_RUN_COPY } from '../resolve/commentRunCopy';
import type { CommentRunHead } from '../resolve/commentRunHeadsOf';
import { commentRunOriginOf } from './commentRunOriginOf';

export type CommentRunOriginLine = {
  readonly who: string;
  readonly place: string | null;
  readonly state: string;
  readonly isResolved: boolean;
  readonly title: string;
  readonly label: string;
  readonly threadId: string;
};

type Params = {
  readonly heads: ReadonlyArray<CommentRunHead>;
};

type HeadParams = {
  readonly source: CommentRunHead;
};

const isResolvedHead = ({ source }: HeadParams): boolean => source.head?.resolved === true;

const fullPlaceOf = ({ source }: HeadParams): string | null => {
  const path = source.head?.path ?? null;
  if (path === null || path === '') {
    return null;
  }
  const line = source.head?.line ?? null;
  return line === null ? path : `${path}:${line}`;
};

const whoOf = ({ source }: HeadParams): string => {
  if (source.isNote) {
    return COMMENT_RUN_COPY.yourNote;
  }
  return source.head?.author ?? COMMENT_RUN_COPY.reviewComment;
};

export const commentRunOriginLineOf = ({ heads }: Params): CommentRunOriginLine | null => {
  const [first] = heads;
  if (first === undefined) {
    return null;
  }
  const places: Record<string, string> = {};
  for (const source of heads) {
    const place = fullPlaceOf({ source });
    if (place !== null) {
      places[source.threadId] = place;
    }
  }
  const title = commentRunOriginOf({ threadIds: heads.map((head) => head.threadId), places });
  if (heads.length > 1) {
    const open = heads.filter((source) => !isResolvedHead({ source }));
    const isResolved = open.length === 0;
    const state = isResolved
      ? COMMENT_RUN_COPY.resolved
      : COMMENT_RUN_COPY.openCount({ count: open.length });
    return {
      who: COMMENT_RUN_COPY.comments({ count: heads.length }),
      place: null,
      state,
      isResolved,
      title,
      label: COMMENT_RUN_COPY.showComments({ count: heads.length, state }),
      threadId: open[0]?.threadId ?? first.threadId,
    };
  }
  const isResolved = isResolvedHead({ source: first });
  const who = whoOf({ source: first });
  const place = commentPlaceOf({
    path: first.head?.path ?? null,
    line: first.head?.line ?? null,
  });
  const state = isResolved ? COMMENT_RUN_COPY.resolved : COMMENT_RUN_COPY.open;
  return {
    who,
    place,
    state,
    isResolved,
    title,
    label: COMMENT_RUN_COPY.showComment({ who, place, state, isNote: first.isNote }),
    threadId: first.threadId,
  };
};
