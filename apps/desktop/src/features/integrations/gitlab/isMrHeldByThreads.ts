import type { GitlabMergeRequest } from './client';

type Params = {
  readonly mr: Pick<GitlabMergeRequest, 'detailedMergeStatus' | 'hasResolvedBlockingDiscussions'>;
};

export const isMrHeldByThreads = ({ mr }: Params): boolean =>
  mr.detailedMergeStatus === 'discussions_not_resolved' ||
  mr.hasResolvedBlockingDiscussions === false;
