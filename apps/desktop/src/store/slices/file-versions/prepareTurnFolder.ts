import { fileVersionsFolderStatus } from '../../../features/file-versions/fileVersions';
import { waitMs } from '../../../shared/utils/waitMs';
import type { PrepareSnapshotParams } from '../turn/inPlaceSnapshot';
import type { GetFn } from './types';

type Params = PrepareSnapshotParams & Readonly<{ get: GetFn }>;

type Settled = Readonly<{ error: unknown }> | 'saved';

const PROGRESS_EVERY_MS = 1000;

export const prepareTurnFolder = async ({ get, folder, onProgress }: Params): Promise<void> => {
  if (get().folderVersionsStatus[folder.id]?.kind === 'ready') {
    return;
  }
  const status = await fileVersionsFolderStatus({ folderPath: folder.rootPath });
  if (status.isReady) {
    return;
  }
  const settled: Promise<Settled> = get()
    .prepareFolderVersions({ folder })
    .then(
      () => 'saved',
      (error: unknown) => ({ error }),
    );
  let firstCopy = status.firstCopy ?? null;
  for (;;) {
    await onProgress({ progress: firstCopy });
    const outcome = await Promise.race([settled, waitMs({ ms: PROGRESS_EVERY_MS })]);
    if (outcome === 'saved') {
      return;
    }
    if (outcome !== undefined) {
      throw outcome.error;
    }
    firstCopy =
      (await fileVersionsFolderStatus({ folderPath: folder.rootPath })).firstCopy ?? firstCopy;
  }
};
