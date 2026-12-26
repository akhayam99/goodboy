import type { PullRequestHost } from '@goodboy/types';
import type { SessionGithubState } from '../../../../store/types';

type Params = {
  readonly host: PullRequestHost;
  readonly github: Pick<SessionGithubState, 'fetchedAt' | 'failedAt'> | null;
  readonly isViewUnreachable: boolean;
};

export const unreachableSinceOf = ({ host, github, isViewUnreachable }: Params): string | null => {
  if (host !== 'github') {
    return isViewUnreachable ? '' : null;
  }
  if (github === null || github.failedAt === null) {
    return null;
  }
  const isStale = github.fetchedAt === null || github.failedAt > github.fetchedAt;
  return isStale ? (github.fetchedAt ?? '') : null;
};
