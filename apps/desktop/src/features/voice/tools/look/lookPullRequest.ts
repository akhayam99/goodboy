import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { checkGroupOf, checksRunsOf } from '../../../integrations/github/checksRollup';
import { pullRequestReadOf } from '../../../commands/answers/pullRequestReadOf';
import type { PullRequestRef } from '../../../commands/resolvedArgs';
import { branchGithubOf } from '../../../../store/slices/github/branchGithubOf';
import { sessionPullRequestOf } from '../../../../store/slices/review-source/sessionPullRequestOf';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import type { LookParams } from './lookParams';
import { pullRequestOwnerOf } from './pullRequestOwnerOf';

type Params = LookParams & {
  readonly pullRequest: PullRequestRef;
};

export const lookPullRequest = ({ state, handles, now, pullRequest }: Params) => {
  const sessionId = pullRequestOwnerOf({ state, pullRequest });
  const pr = sessionId === null ? null : sessionPullRequestOf({ state, sessionId });
  const read = sessionId === null ? null : pullRequestReadOf({ state, sessionId });
  if (sessionId === null || pr === null || read === null || pr.number !== pullRequest.number) {
    return { pullRequest: null };
  }
  const github = branchGithubOf({ state, sessionId });
  const runs = checksRunsOf({ pr, detail: github?.detail ?? null }) ?? [];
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
      checks: runs.map((run) => ({
        name: run.name,
        state: checkGroupOf({ conclusion: run.conclusion }),
      })),
      dataAge: read.fetchedAt === null ? null : formatAge({ from: read.fetchedAt, now }),
    },
  };
};
