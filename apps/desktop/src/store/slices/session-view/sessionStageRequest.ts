import type { MountId, SessionId, SessionStageInfo } from '@goodboy/types';
import {
  sessionMountViews,
  type MountRequestState,
  type MountRequestView,
} from '../project-mounts/mountRowModel';
import { requestIdentityKeyOf } from '../project-mounts/workRecord/requestIdentityKeyOf';
import { branchRequestOf } from '../project-mounts/workRecord/branchRequestOf';
import type { AppState } from '../../types';
import { pullRequestKindOf } from '../../../shared/utils/pullRequestKind';
import { isPullRequestApproved } from './pullRequestGroup';
import type { StagePullRequest } from './attentionFactsOf';

export type StageRequest = Readonly<{
  pr: StagePullRequest;
  requestLabel: string;
  title: string;
  mountId: MountId;
  requests: NonNullable<SessionStageInfo['requests']>;
}>;

export type SessionStageRequestState = MountRequestState &
  Pick<AppState, 'sessionMounts' | 'sessionProjectMounts'> &
  Partial<Pick<AppState, 'mountPrLinks'>>;

type Params = {
  readonly state: SessionStageRequestState;
  readonly sessionId: SessionId;
};

type BranchRequest = Readonly<{
  request: MountRequestView;
  mountId: MountId;
}>;

type RankParams = {
  readonly request: MountRequestView;
};

const rankOf = ({ request }: RankParams): number => {
  if (request.state === 'closed') {
    return 0;
  }
  if (request.state === 'merged') {
    return 1;
  }
  if (request.checks === 'failure') {
    return 6;
  }
  if (request.reviewDecision === 'changes_requested') {
    return 5;
  }
  if (isPullRequestApproved({ pr: request })) {
    return 4;
  }
  if (request.state === 'queued') {
    return 2;
  }
  return 3;
};

const branchRequestsOf = ({ state, sessionId }: Params): ReadonlyArray<BranchRequest> => {
  const seen = new Set<string>();
  return sessionMountViews({ state, sessionId }).flatMap((view) => {
    const request = branchRequestOf({ state, view });
    if (request === null || (!view.isAttached && request.state !== 'merged')) {
      return [];
    }
    const key = requestIdentityKeyOf({ request });
    if (seen.has(key)) {
      return [];
    }
    seen.add(key);
    return [{ request, mountId: view.id }];
  });
};

export const sessionStageRequestOf = ({ state, sessionId }: Params): StageRequest | null => {
  const ranked = branchRequestsOf({ state, sessionId })
    .map(({ request, mountId }, index) => ({
      request,
      mountId,
      index,
      rank: rankOf({ request }),
    }))
    .sort((first, second) =>
      second.rank === first.rank ? first.index - second.index : second.rank - first.rank,
    );
  const [worst] = ranked;
  if (worst === undefined) {
    return null;
  }
  const pr: StagePullRequest = worst.request;
  return {
    pr,
    requestLabel: worst.request.label,
    title: worst.request.title,
    mountId: worst.mountId,
    requests: ranked.map(({ request }) => ({
      key: requestIdentityKeyOf({ request }),
      number: request.number,
      state: pullRequestKindOf({ state: request.state, isDraft: request.isDraft }),
      host: request.provider,
    })),
  };
};
