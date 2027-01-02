import { formatBytes } from '../../../../shared/utils/formatBytes';
import { countNoun } from '../../../../shared/utils/countNoun';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import type { LookBase } from './lookParams';
import { folderNameOf } from '../../../../shared/utils/nativePath/folderNameOf';
import { computerWord } from '../../../../shared/platform/computerWord';

type Params = Pick<LookBase, 'state'> & {
  readonly now: number;
};

const MAX_FOLDERS = 5;

type MissingParams = {
  readonly count: number;
};

const notMeasuredLine = ({ count }: MissingParams): string =>
  count === 0
    ? ''
    : `. ${countNoun({ count, one: 'worktree folder' })} not measured yet. Open Storage to measure`;

export const lookStorage = ({ state, now }: Params) => {
  const stats = state.storageStats;
  if (stats === null) {
    return { coverage: 'notLoaded', concluded: 'Storage not measured yet' };
  }
  const sized = state.storageFolders.flatMap((folder) =>
    folder.sizeBytes === null ? [] : [{ folder, bytes: folder.sizeBytes }],
  );
  const missing = state.storageFolders.filter((folder) => folder.sizeBytes === null);
  const total = formatBytes({ bytes: sized.reduce((sum, { bytes }) => sum + bytes, 0) });
  const biggest = [...sized]
    .sort((left, right) => right.bytes - left.bytes)
    .slice(0, MAX_FOLDERS)
    .map(({ folder, bytes }) => ({
      folder: folderNameOf({ path: folder.path }),
      size: formatBytes({ bytes }),
    }));
  const worktrees =
    missing.length === 0
      ? { worktreesUse: total, biggest }
      : {
          worktreeFoldersNotMeasured: missing
            .slice(0, MAX_FOLDERS)
            .map((folder) => folderNameOf({ path: folder.path })),
          measuredWorktreesUse: total,
          biggestMeasured: biggest,
        };
  const free = stats.diskFreeBytes === null ? null : formatBytes({ bytes: stats.diskFreeBytes });
  const head = free === null ? 'Storage' : `Storage: ${free} free on this ${computerWord()}`;
  return {
    coverage: 'loaded',
    diskFree: free,
    worktreeFolders: state.storageFolders.length,
    worktreeFoldersMeasured: sized.length,
    ...worktrees,
    database: formatBytes({ bytes: stats.databaseBytes }),
    archivedTranscripts: formatBytes({ bytes: stats.archivedTranscriptBytes }),
    snapshots: formatBytes({ bytes: stats.snapshotBytes }),
    dataAge: formatAge({ from: new Date(stats.checkedAt).toISOString(), now }),
    concluded: `${head}${notMeasuredLine({ count: missing.length })}`,
  };
};
