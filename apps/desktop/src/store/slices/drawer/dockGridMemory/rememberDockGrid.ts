import { setWorkspaceValue } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../../shared/lib/db';
import { commitAfterConfirm } from '../../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../../slice-types';
import { dockGridWrites } from '../dockGridWrites';
import { WINDOW_DOCK_KEY } from './WINDOW_DOCK_KEY';

type RememberParams = {
  readonly workspaceId: WorkspaceId;
  readonly stored: string;
};

export const rememberDockGrid = ({ get }: Pick<SliceDeps, 'get'>) => {
  return async ({ workspaceId, stored }: RememberParams): Promise<boolean> => {
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't save the panels of this window",
      target: { workspaceId },
      step: () =>
        dockGridWrites.run({
          key: workspaceId,
          task: () =>
            setWorkspaceValue({
              db: tauriDatabase,
              workspaceId,
              key: WINDOW_DOCK_KEY,
              value: stored,
            }),
        }),
      commit: () => undefined,
    });
    return result.isOk;
  };
};
