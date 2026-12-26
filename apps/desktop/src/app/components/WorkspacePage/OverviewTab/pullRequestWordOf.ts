import type { PullRequestState } from '@goodboy/types';
import { requestGlanceOf } from '../../../../features/branch/requestGlanceOf';
import { pullRequestKindOf } from '../../../../shared/utils/pullRequestKind';

type Params = {
  readonly pr: PullRequestState;
};

export const pullRequestWordOf = ({ pr }: Params): string =>
  requestGlanceOf({
    facts: {
      state: pullRequestKindOf({ state: pr.state, isDraft: pr.isDraft }),
      checks: pr.checks,
      review: pr.reviewDecision,
      isMergeable: pr.mergeable,
      isHeldByThreads: pr.isHeldByThreads === true,
    },
  }).short;
