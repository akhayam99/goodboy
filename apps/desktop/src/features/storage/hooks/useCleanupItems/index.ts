import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { cleanupItemsOf, cleanupWorktreeId } from '../../../../store/slices/cleanup/cleanupItemsOf';
import type { CleanupItem } from '../../../../store/slices/cleanup/types';
import type { StorageScope } from '../../../../store/slices/storage/types';
import { filterFoldersByScope } from '../../filterFoldersByScope';
import { liveTerminalsByFolder } from '../../liveTerminalsByFolder';

type Params = {
  readonly scope: StorageScope;
};

export type ScopedCleanup = {
  readonly items: ReadonlyArray<CleanupItem>;
  readonly elsewhere: ReadonlyArray<CleanupItem>;
};

export const useCleanupItems = ({ scope }: Params): ScopedCleanup => {
  const folders = useAppStore((state) => state.storageFolders);
  const roots = useAppStore((state) => state.storageRoots);
  const files = useAppStore((state) => state.cleanupFiles);
  const mergedMountIds = useAppStore((state) => state.cleanupMergedMountIds);
  const openTabs = useAppStore(useShallow((state) => Object.values(state.terminalTabs).flat()));
  const snapshot = useAppStore((state) => state.monitorSnapshot);
  return useMemo(() => {
    const listedInWorktrees = new Set(
      folders
        .filter((folder) => folder.origin !== 'in-use')
        .map((folder) => cleanupWorktreeId({ path: folder.path })),
    );
    const inScope = new Set(
      filterFoldersByScope({ folders, roots, scope }).map((folder) =>
        cleanupWorktreeId({ path: folder.path }),
      ),
    );
    const all = cleanupItemsOf({
      folders,
      roots,
      files,
      mergedMountIds,
      terminals: liveTerminalsByFolder({ folders, tabs: { all: openTabs } }),
      snapshot,
      now: Date.now(),
    }).filter((item) => !listedInWorktrees.has(item.id));
    const items = all.filter((item) => scope.kind === 'all' || inScope.has(item.id));
    return { items, elsewhere: all.filter((item) => !items.includes(item)) };
  }, [folders, roots, scope, files, mergedMountIds, openTabs, snapshot]);
};
