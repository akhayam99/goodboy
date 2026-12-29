import { terminalsInFolder } from '../../../features/terminal/terminalsInFolder';
import { MOUNT_CLEANUP_BLOCKER_REASON, processesInWorktree } from '../mount-cleanup/cleanupPolicy';
import type { MountId } from '@goodboy/types';
import type { GetFn } from './types';

const MONITOR_UNREADABLE_REASON = 'Could not check for running processes, so this folder was kept';

type Params = {
  readonly get: GetFn;
  readonly path: string;
  readonly mountId: MountId | null;
  readonly isMovedWhole?: boolean;
};

export const storageFolderBlockOf = async ({
  get,
  path,
  mountId,
  isMovedWhole = false,
}: Params): Promise<string | null> => {
  let isRefreshed = true;
  try {
    await get().refreshMonitorSnapshot();
  } catch {
    isRefreshed = false;
  }
  const { monitorSnapshot, monitorError } = get();
  if (!isRefreshed || monitorError !== null || monitorSnapshot === null) {
    return MONITOR_UNREADABLE_REASON;
  }
  if (!monitorSnapshot.isPlatformSupported && !isMovedWhole) {
    return MONITOR_UNREADABLE_REASON;
  }
  if (processesInWorktree({ snapshot: monitorSnapshot, worktreePath: path }).length > 0) {
    return MOUNT_CLEANUP_BLOCKER_REASON['process-running'];
  }
  const terminals = terminalsInFolder({ tabs: get().terminalTabs, path, mountId });
  if (terminals.length > 0) {
    return MOUNT_CLEANUP_BLOCKER_REASON['terminal-open'];
  }
  return null;
};
