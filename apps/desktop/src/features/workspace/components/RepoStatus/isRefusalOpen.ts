import type { BaseDivergence } from '@goodboy/types';

type Params = {
  readonly report: BaseDivergence | undefined;
};

export const isRefusalOpen = ({ report }: Params): boolean =>
  report?.state !== 'up-to-date' && report?.state !== 'ahead';
