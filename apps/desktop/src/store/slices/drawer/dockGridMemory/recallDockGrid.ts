import type { WorkspaceId } from '@goodboy/types';
import { commitAfterConfirm } from '../../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../../slice-types';
import { DOCK_GRID_RECALL_KEY, dockGridRecalls, dockGridWrites } from '../dockGridWrites';
import { appliedDockGrid } from './appliedDockGrid';
import { readWindowDock } from './readWindowDock';
import type { RecalledDockGrid } from './recalledDockGrid';
import { EMPTY_DRAWER_GRID } from '../state';

type RecallParams = {
  readonly workspaceId: WorkspaceId;
};

export const recallDockGrid = ({ set, get }: SliceDeps) => {
  return async ({ workspaceId }: RecallParams): Promise<RecalledDockGrid> => {
    const claim = dockGridRecalls.claim({ key: DOCK_GRID_RECALL_KEY });
    const before = get().drawerGrid ?? EMPTY_DRAWER_GRID;
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't load the panels of this window",
      target: { workspaceId },
      step: () =>
        dockGridWrites
          .run({ key: workspaceId, task: () => readWindowDock({ workspaceId }) })
          .catch((error: unknown) => {
            if (claim.isCurrent()) {
              throw error;
            }
            return null;
          }),
      commit: () => undefined,
    });
    if (!result.isOk) {
      return { kind: 'none' };
    }
    return appliedDockGrid({ set, get, workspaceId, stored: result.value, claim, before });
  };
};
