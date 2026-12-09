import { lookupPullRequest, type GhRunOptions } from '@goodboy/core/github';
import type { IsoDateTime, PullRequestState } from '@goodboy/types';
import { tauriGhRunner } from '../../../features/integrations/github/github';

type GoneParams = {
  readonly pr: PullRequestState;
  readonly observedAt: IsoDateTime;
};

export const goneRequestOf = ({ pr, observedAt }: GoneParams): PullRequestState => ({
  ...pr,
  state: 'closed',
  isDraft: false,
  isAutoMerge: false,
  mergeQueue: null,
  updatedAt: observedAt,
});

type Params = {
  readonly repository: string;
  readonly known: PullRequestState;
  readonly opts: GhRunOptions;
  readonly observedAt: IsoDateTime;
};

export const verifiedPullRequestOf = async ({
  repository,
  known,
  opts,
  observedAt,
}: Params): Promise<PullRequestState> => {
  const looked = await lookupPullRequest({
    runner: tauriGhRunner,
    repo: repository,
    number: known.number,
    opts,
  });
  return looked.kind === 'found' ? looked.pr : goneRequestOf({ pr: known, observedAt });
};
