import type { SessionId } from '@goodboy/types';
import { reviewToSendOf } from './reviewToSendOf';
import type {
  GetFn,
  PublishPrReviewOpts,
  PublishPrReviewResult,
  SendPrReviewParams,
} from './types';

type Params = {
  readonly get: GetFn;
  readonly send: (params: SendPrReviewParams) => Promise<PublishPrReviewResult>;
};

export const publishPrReview = ({ get, send }: Params) => {
  return async (sessionId: SessionId, opts: PublishPrReviewOpts): Promise<PublishPrReviewResult> =>
    send({ sessionId, opts, review: reviewToSendOf({ get, sessionId, opts }) });
};
