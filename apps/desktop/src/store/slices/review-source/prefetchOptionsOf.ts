import type { RefreshPrOptions } from '../github/refreshMountPr';
import type { PrefetchedRequest } from './prefetchGithubBranches';

type Params = {
  readonly request: PrefetchedRequest | undefined;
};

export const prefetchOptionsOf = ({
  request,
}: Params): Pick<RefreshPrOptions, 'prefetched' | 'prefetchError'> => {
  if (request === undefined) {
    return {};
  }
  return request.kind === 'out'
    ? { prefetchError: request.error }
    : { prefetched: request.requests };
};
