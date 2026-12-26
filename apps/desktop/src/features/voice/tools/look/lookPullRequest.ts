import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { checkGroupOf } from '../../../integrations/github/checksRollup';
import { pullRequestAtOf } from '../../../commands/answers/pullRequestAtOf';
import type { PullRequestRef } from '../../../commands/resolvedArgs';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { pullRequestViewAt } from '../../../../store/slices/pull-request-view/pullRequestViewAt';
import type { LookParams } from './lookParams';

type Params = LookParams & {
  readonly pullRequest: PullRequestRef;
};

const MAX_DESCRIPTION_CHARS = 1_500;

export const lookPullRequest = ({ state, handles, now, pullRequest }: Params) => {
  const found = pullRequestAtOf({ state, pullRequest });
  if (found === null) {
    return { pullRequest: null };
  }
  const { pr, read } = found;
  const view = pullRequestViewAt({
    state,
    sessionId: found.sessionId,
    mountId: found.mountId,
    prNumber: read.number,
  })?.view;
  const body = view?.body.trim() ?? null;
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
      description:
        body === null
          ? 'Not read'
          : body === ''
            ? 'Empty'
            : untrustedBlock({
                source: 'a pull request description',
                text: body.slice(0, MAX_DESCRIPTION_CHARS),
              }),
      checks: (found.runs ?? []).map((run) => ({
        name: run.name,
        state: checkGroupOf({ conclusion: run.conclusion }),
      })),
      dataAge: read.fetchedAt === null ? null : formatAge({ from: read.fetchedAt, now }),
    },
  };
};
