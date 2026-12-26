import {
  pullRequestReviewerGroupsOf,
  REVIEW_SOURCE_CAPABILITIES,
} from '@goodboy/core/review-source';
import type { PullRequestHost, PullRequestReviewer } from '@goodboy/types';

type Params = {
  readonly host: PullRequestHost;
  readonly reviewers: ReadonlyArray<PullRequestReviewer>;
};

export const askAgainLoginsOf = ({ host, reviewers }: Params): ReadonlyArray<string> =>
  REVIEW_SOURCE_CAPABILITIES[host].canAskAgain
    ? pullRequestReviewerGroupsOf({ reviewers })
        .people.filter((reviewer) => reviewer.state === 'changes_requested')
        .map((reviewer) => reviewer.person.login)
    : [];
