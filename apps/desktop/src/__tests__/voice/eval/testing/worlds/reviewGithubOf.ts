import type { PrComment, PullRequestState } from '@goodboy/types';
import type { SessionGithubState } from '../../../../../store/types';
import { githubOf } from '../../../../../test/storyHarness/northwindFixture';

type Params = {
  readonly comments?: ReadonlyArray<PrComment>;
  readonly pr?: Partial<PullRequestState>;
};

export const reviewGithubOf = ({ comments = [], pr = {} }: Params): SessionGithubState => {
  const base = githubOf({
    title: 'Retry webhooks without double credit',
    headBranch: 'nw/webhook-retry',
  });
  return {
    ...base,
    pr:
      base.pr === null
        ? null
        : {
            ...base.pr,
            url: 'https://example.com/northwind/payments-api/pull/318',
            headSha: 'c0ffee1',
            ...pr,
          },
    detail:
      comments.length > 0
        ? { prNumber: 318, comments, reviews: [], reviewRequests: [], checks: [] }
        : null,
  };
};
