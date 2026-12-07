import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
};

export const scheduleSearchBackfill = ({ get }: Params): Promise<void> =>
  get()
    .backfillSearchIndex()
    .catch(() => undefined);
