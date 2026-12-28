import type { BaseDivergence } from '@goodboy/types';
import type { RepoPull } from '../../../../store/slices/repo-divergence/state';
import { isRefusalOpen } from './isRefusalOpen';

type Params = {
  readonly report: BaseDivergence | undefined;
  readonly pull: RepoPull | undefined;
};

export const isRepoBehind = ({ report, pull }: Params): boolean => {
  if (report?.state === 'behind' || report?.state === 'diverged') {
    return true;
  }
  if (pull === undefined || pull.behind === 0) {
    return false;
  }
  return pull.kind === 'pulling' || isRefusalOpen({ report });
};
