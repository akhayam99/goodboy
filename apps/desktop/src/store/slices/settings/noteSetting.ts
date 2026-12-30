import { announceDataChanged } from '../../../shared/lib/dataChanged';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';

type Params = SliceDeps & {
  readonly key: string;
  readonly value: string;
};

export const noteSetting = ({ set, get, key, value }: Params): void => {
  set((state) => ({ settings: { ...state.settings, [key]: value } }));
  announceDataChanged({ change: { kind: 'setting', key } }).catch((error: unknown) =>
    get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't tell the other windows about a saved setting",
      error,
      severity: 'warning',
    }),
  );
};
