import type { InboxRecord } from '../../inbox/types';

type Params = {
  readonly record: InboxRecord;
};

export const isReviewAsk = ({ record }: Params): boolean =>
  record.state !== 'done' &&
  record.payload.provider === 'github' &&
  record.payload.kind === 'pr' &&
  record.payload.role === 'review-requested';
