import type { BaseDivergence } from '@goodboy/types';

type Params = {
  readonly report: BaseDivergence | undefined;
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

export const repoAttentionRankOf = ({ report }: Params): number | null =>
  report === undefined ? null : ATTENTION_RANK[report.state];
