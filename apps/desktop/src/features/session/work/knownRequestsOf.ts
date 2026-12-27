import { brandId, type MountId, type PullRequestState } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import {
  mountRequestOf,
  type MountRequestView,
} from '../../../store/slices/project-mounts/mountRowModel';
import { storedRequestOf } from '../../../store/slices/project-mounts/workRecord/storedRequestOf';
import { pullRequestKindOf } from '../../../shared/utils/pullRequestKind';
import type { KnownRequest } from './workResultsOf';

type Params = {
  readonly hosts: Pick<AppStore, 'mountGithub' | 'mountRequests' | 'mountPrLinks'>;
  readonly own: PullRequestState | null;
};

type ReadParams = {
  readonly request: Pick<MountRequestView, 'number' | 'state' | 'isDraft' | 'url'>;
  readonly sign: '#' | '!';
  readonly mountId: MountId | null;
};

const knownOf = ({ request, sign, mountId }: ReadParams): KnownRequest => ({
  url: request.url,
  number: request.number,
  label: `${sign}${request.number}`,
  state: pullRequestKindOf({ state: request.state, isDraft: request.isDraft }),
  mountId,
});

export const knownRequestsOf = ({ hosts, own }: Params): ReadonlyArray<KnownRequest> => {
  const mountIds = [
    ...new Set([
      ...Object.keys(hosts.mountGithub),
      ...Object.keys(hosts.mountRequests),
      ...Object.keys(hosts.mountPrLinks),
    ]),
  ].map((value) => brandId<MountId>({ value }));
  const found = mountIds.flatMap((mountId): ReadonlyArray<KnownRequest> => {
    const live = mountRequestOf({ state: hosts, mountId });
    const link = hosts.mountPrLinks[mountId];
    const shown = [live, link === undefined ? null : storedRequestOf({ link })].flatMap(
      (request) => request ?? [],
    );
    return [
      ...(hosts.mountGithub[mountId]?.prs ?? []).map((request) =>
        knownOf({ request, sign: '#', mountId }),
      ),
      ...shown.map((request) =>
        knownOf({ request, sign: request.provider === 'gitlab' ? '!' : '#', mountId }),
      ),
    ];
  });
  const all = [
    ...found,
    ...(own === null ? [] : [knownOf({ request: own, sign: '#', mountId: null })]),
  ];
  const seen = new Set<string>();
  return all.filter(({ url }) => {
    if (url === null || url === '' || seen.has(url)) {
      return false;
    }
    seen.add(url);
    return true;
  });
};
