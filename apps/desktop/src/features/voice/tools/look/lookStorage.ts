import { formatBytes } from '../../../../shared/utils/formatBytes';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import type { LookBase } from './lookParams';
import { folderNameOf } from '../../../../shared/utils/nativePath/folderNameOf';
import { computerWord } from '../../../../shared/platform/computerWord';

type Params = Pick<LookBase, 'state'> & {
  readonly now: number;
};

const MAX_FOLDERS = 5;

export const lookStorage = ({ state, now }: Params) => {
  const stats = state.storageStats;
  if (stats === null) {
    return { coverage: 'notLoaded', concluded: 'Storage not measured yet' };
  }
  const sized = state.storageFolders.flatMap((folder) =>
    folder.sizeBytes === null ? [] : [{ folder, bytes: folder.sizeBytes }],
  );
  const total = sized.reduce((sum, { bytes }) => sum + bytes, 0);
  const free = stats.diskFreeBytes === null ? null : formatBytes({ bytes: stats.diskFreeBytes });
  return {
    coverage: 'loaded',
    diskFree: free,
    worktreeFolders: state.storageFolders.length,
    worktreeFoldersMeasured: sized.length,
    worktreesUse: formatBytes({ bytes: total }),
    biggest: [...sized]
      .sort((left, right) => right.bytes - left.bytes)
      .slice(0, MAX_FOLDERS)
      .map(({ folder, bytes }) => ({
        folder: folderNameOf({ path: folder.path }),
        size: formatBytes({ bytes }),
      })),
    database: formatBytes({ bytes: stats.databaseBytes }),
    archivedTranscripts: formatBytes({ bytes: stats.archivedTranscriptBytes }),
    snapshots: formatBytes({ bytes: stats.snapshotBytes }),
    dataAge: formatAge({ from: new Date(stats.checkedAt).toISOString(), now }),
    concluded: free === null ? 'Storage' : `Storage: ${free} free on this ${computerWord()}`,
  };
};
