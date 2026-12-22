import { brandId, type IsoDateTime, type MountId, type PullRequestState } from '@goodboy/types';
import type { AppStore } from '../../../../../store/store';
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

const MOUNT = brandId<MountId>({ value: 'mount-s2' });

const FETCHED_AT = brandId<IsoDateTime>({ value: '2026-12-15T11:00:00.000Z' });

const requestStateOf = ({ fx, commandId }: WorldParams): Partial<AppStore> => {
  if (commandId === 'pullRequest.create') {
    return { sessionGithub: {} };
  }
  const github = {
    ...reviewGithubOf({
      pr: { author: { login: 'mara-l', avatarUrl: null }, ...PULL_REQUESTS[commandId] },
    }),
    fetchedAt: FETCHED_AT,
  };
  return {
    sessionGithub: { [fx.s2.id]: github },
    mountGithub: {
      [MOUNT]: {
        ...github,
        mountId: MOUNT,
        projectId: fx.payments.id,
        revision: 1,
        repository: 'northwind/payments-api',
        host: 'github.com',
        branch: 'nw/webhook-retry',
        prs: github.pr === null ? [] : [github.pr],
        links: [],
      },
    },
  };
};

export const reviewPullRequestWorld = ({ fx, commandId, ...rest }: WorldParams): CaseWorld =>
  reviewCaseOf({
    state: {
      githubStatus: { mode: 'gh-cli', available: true, user: 'mara-l' },
      ...requestStateOf({ ...rest, fx, commandId }),
    },
  });
