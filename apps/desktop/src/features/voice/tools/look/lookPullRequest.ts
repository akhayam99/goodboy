import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import type { SessionId } from '@goodboy/types';
import { checkGroupOf, checksRunsOf } from '../../../integrations/github/checksRollup';
import { pullRequestReadOf } from '../../../commands/answers/pullRequestReadOf';
import { sessionPullRequestsOf } from '../../../commands/resolve/sessionPullRequestsOf';
import type { PullRequestRef } from '../../../commands/resolvedArgs';
import { branchGithubOf } from '../../../../store/slices/github/branchGithubOf';
import { sessionPullRequestOf } from '../../../../store/slices/review-source/sessionPullRequestOf';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import type { LookParams } from './lookParams';

type Params = LookParams & {
  readonly pullRequest: PullRequestRef;
};

type OwnerParams = Pick<Params, 'state' | 'pullRequest'>;

const pullRequestOwnerOf = ({ state, pullRequest }: OwnerParams): SessionId | null =>
  state.sessions
    .filter(
      (session) =>
        session.deletedAt == null &&
        sessionPullRequestsOf({ state, sessionId: session.id }).some(
          (pr) => pr.repo === pullRequest.repo && pr.number === pullRequest.number,
        ),
    )
    .at(0)?.id ?? null;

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
