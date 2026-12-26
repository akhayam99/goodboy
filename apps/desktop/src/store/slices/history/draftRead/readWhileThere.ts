import { selectMountById } from '../../project-mounts/selectors';
import type { GetFn, HistoryMountInput } from '../types';

type Params = HistoryMountInput & {
  readonly get: GetFn;
  readonly read: () => Promise<void>;
};

export const readWhileThere = async ({ get, sessionId, mountId, read }: Params): Promise<void> => {
  const isThere = (): boolean => selectMountById({ state: get(), sessionId, mountId }) !== null;
  const wasThere = isThere();
  try {
    await read();
  } catch (error) {
    if (wasThere && !isThere()) {
      return;
    }
    throw error;
  }
};
