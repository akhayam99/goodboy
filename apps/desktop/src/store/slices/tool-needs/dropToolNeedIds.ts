import type { SliceDeps } from '../../slice-types';
import { changeToolNeeds } from './changeToolNeeds';

type Params = {
  readonly ids: ReadonlyArray<string>;
};

export const dropToolNeedIds =
  ({ set }: Pick<SliceDeps, 'set'>) =>
  ({ ids: gone }: Params): void =>
    changeToolNeeds({
      set,
      change: ({ need }) => {
        const ids = need.ids.filter((id) => !gone.includes(id));
        return ids.length === need.ids.length
          ? need
          : { ...need, ids, failure: ids.length === 0 ? null : need.failure };
      },
    });
