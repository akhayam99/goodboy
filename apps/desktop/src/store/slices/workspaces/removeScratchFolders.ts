import { projectFolderRemoveEmpty } from '../../../shared/lib/projectFolderRemoveEmpty';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly paths: ReadonlyArray<string>;
};

export const removeScratchFolders = async ({ get, paths }: Params): Promise<void> => {
  for (const path of paths) {
    await projectFolderRemoveEmpty({ path }).catch((error: unknown) =>
      get().reportError({
        recovery: CHECK_STATE,
        title: `The new folder at ${path} stays on disk`,
        error,
        severity: 'warning',
      }),
    );
  }
};
