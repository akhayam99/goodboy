import type { PullRequestHost, ResolveThread } from '@goodboy/types';
import type { FactRead } from '../../../../shared/lib/factRead';
import type { SessionGithubState } from '../../../../store/types';

type Params = {
  readonly threads: ReadonlyArray<ResolveThread> | undefined;
  readonly host: PullRequestHost;
  readonly github: Pick<SessionGithubState, 'detail' | 'detailError' | 'failedAt'> | null;
};

export const commentsReadOf = ({ threads, host, github }: Params): FactRead => {
  if (threads === undefined) {
    return 'reading';
  }
  if (host !== 'github' || (github !== null && github.detail !== null)) {
    return 'read';
  }
  return github !== null && (github.detailError !== null || github.failedAt !== null)
    ? 'failed'
    : 'reading';
};
