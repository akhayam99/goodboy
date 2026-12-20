import type { PullRequestState } from '@goodboy/types';
import { pullRequestGroupOf } from '../../../../store/slices/session-view/pullRequestGroup';

type Params = {
  readonly pr: PullRequestState;
};

export const pullRequestWordOf = ({ pr }: Params): string => {
  const group = pullRequestGroupOf({ pr });
  switch (group) {
    case 'draft':
      return 'Draft';
    case 'queued':
      return 'In the merge queue';
    case 'reviewed':
      return 'Approved';
    case 'merged':
      return 'Merged';
    case 'closed':
      return 'Closed';
    case 'not-open':
    case 'reviewable':
      break;
    default: {
      const exhaustive: never = group;
      return exhaustive;
    }
  }
  if (pr.checks === 'failure') {
    return 'Checks failing';
  }
  if (pr.checks === 'pending') {
    return 'Checks running';
  }
  return 'In review';
};
