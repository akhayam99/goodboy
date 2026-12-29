import { bitbucketRepoSlug } from '../../../../store/slices/mount-request/bitbucketRepoSlug';
import { adaptBitbucketPrs } from '../../../inbox/adapters/bitbucket';
import { isAssignedRecord } from '../../../inbox/isForMeRecord';
import {
  bitbucketListPullRequests,
  type BitbucketPullRequestState,
} from '../../../integrations/bitbucket/client';
import { taskFitOf } from '../taskFitOf';
import type { HostParams, HostRead, TaskStateAsk } from '../types';
import { NoPlaceError } from './NoPlaceError';
import { placedRecord } from './placedRecord';
import { readPlaces } from './readPlaces';
import { repoPathsOf } from './repoPathsOf';

const PAGE = 50;
const STATES: Readonly<Record<TaskStateAsk, ReadonlyArray<BitbucketPullRequestState>>> = {
  open: ['OPEN'],
  done: ['MERGED', 'DECLINED'],
  all: ['OPEN', 'MERGED', 'DECLINED'],
};

export const bitbucketTasksOf = async ({
  scope,
  ask,
  isMine,
  timeUp,
}: HostParams): Promise<HostRead> => {
  const config = scope.bitbucket;
  if (config === null) {
    throw new NoPlaceError('Bitbucket has no account here');
  }
  const paths = await repoPathsOf({
    projects: scope.projects,
    host: 'bitbucket',
    gitlabHost: null,
  });
  const pages = await Promise.all(
    STATES[ask.state].map((state) =>
      readPlaces({
        places: paths,
        pageSize: PAGE,
        timeUp,
        read: async ({ place: projectPath }) => {
          const repo = {
            workspaceId: scope.workspaceId,
            workspaceSlug: config.workspaceSlug,
            repoSlug: bitbucketRepoSlug({ projectPath }) ?? projectPath,
            email: config.email,
          };
          const rows = await bitbucketListPullRequests({ ...repo, state });
          return adaptBitbucketPrs({
            groups: [{ key: 'open', label: 'Open', rows }],
            repo,
            accountId: config.accountId ?? null,
          }).map((record) => placedRecord({ record, place: record.context }));
        },
      }),
    ),
  );
  const records = pages
    .flatMap(({ found }) => found)
    .filter((record) => !isMine || isAssignedRecord({ record }))
    .filter(
      (record) =>
        ask.phrases.length === 0 || taskFitOf({ record, phrases: ask.phrases }).place !== null,
    );
  return {
    records,
    isPartial: pages.some(({ isPartial }) => isPartial),
    unread: pages.find((page) => page.unread !== null)?.unread ?? null,
  };
};
