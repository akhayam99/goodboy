import { storageFolderBucket } from '../../store/slices/storage/classifyStorageFolder';
import type {
  StorageFilter,
  StorageFolder,
  StorageRoot,
  StorageScope,
} from '../../store/slices/storage/types';
import { filterFoldersByScope } from './filterFoldersByScope';
import { folderNameOf } from '../../shared/utils/nativePath/folderNameOf';

export type StorageFolderGroup = {
  readonly root: StorageRoot;
  readonly folders: ReadonlyArray<StorageFolder>;
  readonly bytes: number;
};

type Params = {
  readonly folders: ReadonlyArray<StorageFolder>;
  readonly roots: ReadonlyArray<StorageRoot>;
  readonly filter: StorageFilter;
  readonly scope: StorageScope;
  readonly now: number;
};

const fallbackRoot = (repoRoot: string): StorageRoot => ({
  repoRoot,
  projectName: folderNameOf({ path: repoRoot }),
  workspaceId: null,
  workspaceName: null,
  isDisconnected: false,
});

const sizeOf = (folder: StorageFolder): number => folder.sizeBytes ?? 0;

export const groupStorageFolders = ({
  folders,
  roots,
  filter,
  scope,
  now,
}: Params): ReadonlyArray<StorageFolderGroup> => {
  const rootByPath = new Map(roots.map((root) => [root.repoRoot, root]));
  const grouped = new Map<string, Array<StorageFolder>>();
  for (const folder of filterFoldersByScope({ folders, roots, scope })) {
    if (storageFolderBucket({ folder, now }) !== filter) {
      continue;
    }
    grouped.set(folder.repoRoot, [...(grouped.get(folder.repoRoot) ?? []), folder]);
  }
  return [...grouped.entries()]
    .map(([repoRoot, members]) => ({
      root: rootByPath.get(repoRoot) ?? fallbackRoot(repoRoot),
      folders: [...members].sort((a, b) => sizeOf(b) - sizeOf(a)),
      bytes: members.reduce((sum, folder) => sum + sizeOf(folder), 0),
    }))
    .sort((a, b) => b.bytes - a.bytes || a.root.projectName.localeCompare(b.root.projectName));
};
