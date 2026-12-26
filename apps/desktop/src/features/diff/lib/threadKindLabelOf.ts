import { REVIEW_SOURCE_LABEL } from '@goodboy/core/review-source';
import type { DiffThread } from '../components/DiffView/types';

type Params = {
  readonly thread: DiffThread;
};

export const threadKindLabelOf = ({ thread }: Params): string => {
  if (thread.source !== 'host') {
    return thread.kindLabel ?? 'Comment';
  }
  return `On ${thread.host === null ? 'the host' : REVIEW_SOURCE_LABEL[thread.host]}`;
};
