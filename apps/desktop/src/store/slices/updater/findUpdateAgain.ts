import { check, type Update } from '@tauri-apps/plugin-updater';
import { formatError } from '@goodboy/ui';
import { setPendingUpdate } from './pendingUpdate';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
};

export const findUpdateAgain = async ({ set, get }: Params): Promise<Update | null> => {
  try {
    const update = await check();
    setPendingUpdate(update);
    set({
      updaterStatus: update === null ? 'uptodate' : 'available',
      updateVersion: update?.version ?? null,
      updateFailure: null,
    });
    return update;
  } catch (error) {
    set({
      updaterStatus: 'error',
      updateFailure: { phase: 'check', message: formatError(error) },
    });
    await get().reportError({
      title: "Couldn't check for updates",
      error,
      recovery: { action: { kind: 'retry-update' } },
    });
    return null;
  }
};
