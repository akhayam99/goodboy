import { getWorkspaceValue } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../../shared/lib/db';
import { commitAfterConfirm } from '../../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../../slice-types';
import { DOCK_GRID_RECALL_KEY, dockGridRecalls, dockGridWrites } from '../dockGridWrites';
import { appliedDockGrid } from './appliedDockGrid';
import { WINDOW_DOCK_KEY } from './WINDOW_DOCK_KEY';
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
          .run({
            key: workspaceId,
            task: () => getWorkspaceValue({ db: tauriDatabase, workspaceId, key: WINDOW_DOCK_KEY }),
          })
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
    return appliedDockGrid({ set, get, workspaceId, raw: result.value, claim, before });
  };
};
