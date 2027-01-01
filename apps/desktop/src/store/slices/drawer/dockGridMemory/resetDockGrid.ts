import type { WorkspaceId } from '@goodboy/types';
import type { SliceDeps } from '../../../slice-types';
import { committedDockGrid } from './committedDockGrid';
import { gridAtRest } from '../gridAtRest';
import { EMPTY_DRAWER_GRID, type DrawerGrid } from '../state';
import { storedDockGridOf } from './storedDockGrid';
import { isSameDockLayout } from '../isSameDockLayout';

type ResetParams = {
  readonly workspaceId: WorkspaceId | null;
};

type CommitParams = ResetParams & {
  readonly before: DrawerGrid;
  readonly next: DrawerGrid;
  readonly failureTitle: string;
};

export const resetDockGrid = ({ set, get }: SliceDeps) => {
  const commit = ({ ...move }: CommitParams): Promise<boolean> =>
    committedDockGrid({ set, get, ...move });

  return async ({ workspaceId }: ResetParams): Promise<boolean> => {
    const original = get().drawerGrid ?? EMPTY_DRAWER_GRID;
    const panes = workspaceId === null ? null : await get().clearShellStage({ workspaceId });
    const before = get().drawerGrid ?? EMPTY_DRAWER_GRID;
    const next = gridAtRest({ grid: before });
    const isAtRest = storedDockGridOf({ grid: next }) === storedDockGridOf({ grid: before });
    if (isAtRest && panes === null) {
      return false;
    }
    const isReset =
      isAtRest ||
      (await commit({
        workspaceId,
        before,
        next,
        failureTitle: "Couldn't reset the panel layout",
      }));
    const failureTitle = "Couldn't bring the panel layout back";
    if (!isReset) {
      await panes?.restore();
      if (original !== before) {
        await commit({ workspaceId, before, next: original, failureTitle });
      }
      return false;
    }
    const shown = isAtRest ? before : next;
    get().undoable({
      message: 'Panel layout reset',
      isCurrent: () =>
        isSameDockLayout({ first: get().drawerGrid ?? EMPTY_DRAWER_GRID, second: shown }),
      undo: async () => {
        if (panes !== null && !(await panes.restore())) {
          return false;
        }
        return original === shown
          ? true
          : commit({ workspaceId, before: shown, next: original, failureTitle });
      },
    });
    return true;
  };
};
