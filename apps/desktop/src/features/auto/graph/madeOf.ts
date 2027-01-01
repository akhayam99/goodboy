import { projectIdOfPlace, publishOfResult } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import type { PullRequestHost } from '@goodboy/types';
import { requestHostOfRemote } from '../../../store/slices/review-source/requestHostOfRemote';
import { recordField, textField } from '../chat/readJson';
import { delegationMountIdOf } from '../delegationMountIdOf';
import type { DelegationResultView } from '../chat/delegationResultOf';
import type { RunGraphMade } from './runGraphTypes';

type Params = {
  readonly delegation: AutoDelegation;
  readonly view: DelegationResultView | null;
  readonly gitlabHosts: ReadonlyArray<string>;
};

type PullRequestParams = {
  readonly result: unknown;
  readonly gitlabHosts: ReadonlyArray<string>;
};

const pullRequestOf = ({ result, gitlabHosts }: PullRequestParams): RunGraphMade['pullRequest'] => {
  const verified = recordField({ source: result, key: 'verified' });
  const record = recordField({ source: verified, key: 'pullRequest' });
  if (record === null) {
    return null;
  }
  const url = textField({ source: record, key: 'url' });
  const host: PullRequestHost | null = requestHostOfRemote({ url, gitlabHosts });
  return { host, url };
};

export const madeOf = ({ delegation, view, gitlabHosts }: Params): RunGraphMade => ({
  changedFileCount: view?.changedFileCount ?? 0,
  changedPaths: view?.changedPaths ?? [],
  changedTotals: view?.totals ?? null,
  isPushed: publishOfResult({ result: delegation.result })?.state === 'pushed',
  isInFolder: projectIdOfPlace({ placeId: delegationMountIdOf({ delegation }) ?? '' }) !== null,
  pullRequest: pullRequestOf({ result: delegation.result, gitlabHosts }),
  reportCount: (view?.artifacts ?? []).filter((artifact) => artifact.kind === 'report').length,
  questionCount: view?.questions.length ?? 0,
});
