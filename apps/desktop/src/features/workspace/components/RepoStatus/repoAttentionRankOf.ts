import type { BaseDivergence } from '@goodboy/types';
import type { RepoPull } from '../../../../store/slices/repo-divergence/state';
import { isRefusalOpen } from './isRefusalOpen';

type Params = {
  readonly report: BaseDivergence | undefined;
  readonly pull: RepoPull | undefined;
};

const ATTENTION_RANK: Readonly<Record<BaseDivergence['state'], number | null>> = {
  behind: 0,
  diverged: 1,
  missing: 2,
  'fetch-failed': 3,
  'up-to-date': null,
  ahead: null,
  'no-upstream': null,
  'no-base': null,
};

const REFUSED_RANK = 1;

export const repoAttentionRankOf = ({ report, pull }: Params): number | null => {
  const rank = report === undefined ? null : ATTENTION_RANK[report.state];
  return rank === null && pull?.kind === 'refused' && isRefusalOpen({ report })
    ? REFUSED_RANK
    : rank;
};
