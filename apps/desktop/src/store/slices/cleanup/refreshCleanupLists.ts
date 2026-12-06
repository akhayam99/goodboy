import { READ_FAILED } from '../notifications/errorRecovery';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
};

export const refreshCleanupLists = async ({ get }: Params): Promise<void> => {
  try {
    await get().loadStorage({ shouldMeasureAll: false });
    await get().loadCleanup();
  } catch (error) {
    await get().reportError({
      recovery: READ_FAILED,
      title: "Couldn't refresh the storage lists",
      error,
      severity: 'warning',
    });
  }
};
