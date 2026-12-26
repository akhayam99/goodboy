import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { cleanupItemsOf, cleanupWorktreeId } from '../../../../store/slices/cleanup/cleanupItemsOf';
import type { CleanupItem } from '../../../../store/slices/cleanup/types';
import { liveTerminalsByFolder } from '../../liveTerminalsByFolder';

export const useCleanupItems = (): ReadonlyArray<CleanupItem> => {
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
    return cleanupItemsOf({
      folders,
      roots,
      files,
      mergedMountIds,
      terminals: liveTerminalsByFolder({ folders, tabs: { all: openTabs } }),
      snapshot,
      now: Date.now(),
    }).filter((item) => !listedInWorktrees.has(item.id));
  }, [folders, roots, files, mergedMountIds, openTabs, snapshot]);
};
