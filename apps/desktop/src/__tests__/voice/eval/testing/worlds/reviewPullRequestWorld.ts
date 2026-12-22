import type { PullRequestState } from '@goodboy/types';
import type { CaseWorld, WorldParams } from './caseWorld';
import { reviewCaseOf } from './reviewCaseOf';
import { reviewGithubOf } from './reviewGithubOf';

const PULL_REQUESTS: Readonly<Record<string, Partial<PullRequestState>>> = {
  'pullRequest.mergeWhenGreen': { checks: 'pending' },
  'pullRequest.remindWhenGreen': { checks: 'pending' },
  'pullRequest.cancelAutoMerge': { checks: 'pending', isAutoMerge: true },
  'pullRequest.markReady': { isDraft: true },
  'pullRequest.writeReview': { author: { login: 'nadia-p', avatarUrl: null } },
  'pullRequest.reopen': { state: 'closed', mergeable: null },
};

export const reviewPullRequestWorld = ({ fx, commandId }: WorldParams): CaseWorld =>
  reviewCaseOf({
    state: {
      githubStatus: { mode: 'gh-cli', available: true, user: 'mara-l' },
      sessionGithub:
        commandId === 'pullRequest.create'
          ? {}
          : {
              [fx.s2.id]: reviewGithubOf({
                pr: {
                  author: { login: 'mara-l', avatarUrl: null },
                  ...PULL_REQUESTS[commandId],
                },
              }),
            },
    },
  });
