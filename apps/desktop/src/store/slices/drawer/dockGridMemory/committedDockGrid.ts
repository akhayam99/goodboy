import { setWorkspaceValue } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../../shared/lib/db';
import { commitAfterConfirm } from '../../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../../slice-types';
import {
  DOCK_GRID_MOVE_KEY,
  dockGridMoves,
  dockGridOwner,
  dockGridWrites,
} from '../dockGridWrites';
import { EMPTY_DRAWER_GRID, type DrawerGrid, type DrawerSliceState } from '../state';
import { storedDockGridOf } from './storedDockGrid';
import { WINDOW_DOCK_KEY } from './WINDOW_DOCK_KEY';
import { isSameDockLayout } from '../isSameDockLayout';

type Params = SliceDeps & {
  readonly workspaceId: WorkspaceId | null;
  readonly before: DrawerGrid;
  readonly next: DrawerGrid;
  readonly slot?: Pick<DrawerSliceState, 'drawer' | 'drawerBack'>;
  readonly failureTitle: string;
};

export const committedDockGrid = async ({
  set,
  get,
  workspaceId,
  before,
  next,
  slot,
  failureTitle,
}: Params): Promise<boolean> => {
  if (workspaceId !== dockGridOwner.read()) {
    return false;
  }
  const claim = dockGridMoves.claim({ key: DOCK_GRID_MOVE_KEY });
  const isSourceCurrent = (): boolean =>
    claim.isCurrent() &&
    isSameDockLayout({ first: get().drawerGrid ?? EMPTY_DRAWER_GRID, second: before });
  let isApplied = false;
  await commitAfterConfirm({
    get,
    failureTitle,
    target: workspaceId === null ? {} : { workspaceId },
    step: async () => {
      if (workspaceId === null) {
        return { isWritten: true };
      }
      return dockGridWrites.run({
        key: workspaceId,
        task: async () => {
          if (!isSourceCurrent()) {
            return { isWritten: false };
          }
          await setWorkspaceValue({
            db: tauriDatabase,
            workspaceId,
            key: WINDOW_DOCK_KEY,
            value: storedDockGridOf({ grid: next }),
          });
          return { isWritten: true };
        },
      });
    },
    commit: ({ isWritten }) => {
      if (!isWritten || !isSourceCurrent()) {
        return;
      }
      set({ drawerGrid: next, ...slot });
      isApplied = true;
    },
  });
  return isApplied;
};
