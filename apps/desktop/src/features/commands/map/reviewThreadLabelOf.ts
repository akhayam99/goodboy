import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { reviewThreadRowOf } from './reviewThreadRowOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly threadId: string;
};

export const reviewThreadLabelOf = ({ state, sessionId, threadId }: Params): string => {
  const row = reviewThreadRowOf({ state, sessionId, threadId });
  if (row === null) {
    return 'a review comment';
  }
  const head = row.commentThread?.head ?? null;
  const path = row.reviewerNote?.path ?? head?.path ?? null;
  const author = row.reviewerNote?.author ?? head?.author ?? null;
  const by = author === null ? '' : ` by ${author}`;
  if (path === null) {
    return `the comment${by}`;
  }
  return `the comment${by} on ${path.split('/').at(-1) ?? path}`;
};
