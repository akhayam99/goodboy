import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { checkGroupOf } from '../../../integrations/github/checksRollup';
import { pullRequestAtOf } from '../../../commands/answers/pullRequestAtOf';
import type { PullRequestRef } from '../../../commands/resolvedArgs';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import type { LookParams } from './lookParams';

type Params = LookParams & {
  readonly pullRequest: PullRequestRef;
};

export const lookPullRequest = ({ state, handles, now, pullRequest }: Params) => {
  const found = pullRequestAtOf({ state, pullRequest });
  if (found === null) {
    return { pullRequest: null };
  }
  const { pr, read } = found;
  const mergeable = pr.mergeable === null ? 'unknown' : pr.mergeable ? 'yes' : 'no';
  return {
    pullRequest: {
      handle: handles.handleOf({ kind: 'pullRequest', value: pullRequest }),
      number: read.number,
      title: untrustedBlock({ source: 'a pull request title', text: read.title }),
      state: read.state,
      review: read.reviewDecision ?? 'none',
      mergeable,
      checksRollup: read.checksState,
      checks: (found.runs ?? []).map((run) => ({
        name: run.name,
        state: checkGroupOf({ conclusion: run.conclusion }),
      })),
      dataAge: read.fetchedAt === null ? null : formatAge({ from: read.fetchedAt, now }),
    },
  };
};
