import { PULL_REQUEST_NOUNS } from '@goodboy/core/review-source';
import type { PullRequestHost } from '@goodboy/types';

type Params = {
  readonly merged: number;
  readonly total: number;
  readonly host: PullRequestHost;
};

export const mergedShareWordsOf = ({ merged, total, host }: Params): string =>
  `${merged} of ${total} ${PULL_REQUEST_NOUNS[host].long}s merged`;
