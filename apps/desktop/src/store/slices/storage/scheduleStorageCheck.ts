import { STORAGE_DAY_MS } from './classifyStorageFolder';
import type { GetFn, StorageFolder } from './types';

const STORAGE_CHECK_DELAY_MS = 90_000;

type Params = {
  readonly get: GetFn;
  readonly delayMs?: number;
};

type DueParams = {
  readonly folder: StorageFolder;
  readonly now: number;
};

const isSizeDue = ({ folder, now }: DueParams): boolean =>
  folder.origin !== 'in-use' && (folder.sizedAt === null || now - folder.sizedAt > STORAGE_DAY_MS);

const checkStorage = async ({ get }: Pick<Params, 'get'>): Promise<void> => {
  await get().loadStorage({ shouldMeasureAll: false });
  const now = Date.now();
  await get().measureStorageSizes({
    paths: get()
      .storageFolders.filter((folder) => isSizeDue({ folder, now }))
      .map((folder) => folder.path),
  });
};

export const scheduleStorageCheck = ({ get, delayMs = STORAGE_CHECK_DELAY_MS }: Params): void => {
  setTimeout(() => {
    if (!get().hydrated) {
      return;
    }
    void checkStorage({ get }).catch(() => undefined);
  }, delayMs);
};
