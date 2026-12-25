import { pullRequestReviewersOf } from '@goodboy/core/review-source';
import type { PrDetail, PullRequestReviewer, PullRequestView } from '@goodboy/types';

type Params = {
  readonly detail: Pick<PrDetail, 'reviews' | 'reviewRequests'> | null;
  readonly view: Pick<PullRequestView, 'reviewers'> | null;
};

const NO_REVIEWERS: ReadonlyArray<PullRequestReviewer> = [];

export const requestReviewersOf = ({ detail, view }: Params): ReadonlyArray<PullRequestReviewer> =>
  detail === null
    ? (view?.reviewers ?? NO_REVIEWERS)
    : pullRequestReviewersOf({ reviews: detail.reviews, requests: detail.reviewRequests });
