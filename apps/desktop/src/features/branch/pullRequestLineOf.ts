import type { PullRequestHost, PullRequestState } from '@goodboy/types';
import { joinFacts } from '../../shared/utils/joinFacts';
import { pullRequestKindOf } from '../../shared/utils/pullRequestKind';
import { pullRequestNumberLabel } from './pullRequestNumberLabel';
import { pullRequestStateWordOf } from './pullRequestStateWordOf';

type Params = {
  readonly pr: PullRequestState;
  readonly host: PullRequestHost;
};

export const pullRequestLineOf = ({ pr, host }: Params): string =>
  joinFacts({
    facts: [
      pullRequestNumberLabel({ host, number: pr.number }),
      pullRequestStateWordOf({
        state: pullRequestKindOf({ state: pr.state, isDraft: pr.isDraft }),
      }),
      pr.baseBranch === '' ? null : `into ${pr.baseBranch}`,
    ],
  });
