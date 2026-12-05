import type { MergeReach } from '@goodboy/core/auto';
import { MERGE_REACH_COPY } from './mergeReachCopy';

type Params = {
  readonly workspaceName: string;
  readonly merging: MergeReach;
};

const NO_RELEASE = 'A run never releases or deploys on its own.';

export const mergeReachSentenceOf = ({ workspaceName, merging }: Params): string =>
  `In ${workspaceName}: ${MERGE_REACH_COPY[merging].sentence} ${NO_RELEASE}`;
