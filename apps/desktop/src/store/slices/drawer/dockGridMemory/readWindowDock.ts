import { getNewestWorkspaceDockGrid, getWorkspaceValue } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../../shared/lib/db';
import { WINDOW_DOCK_KEY } from './WINDOW_DOCK_KEY';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export type StoredWindowDock = {
  readonly raw: string;
  readonly isImported: boolean;
};

export const readWindowDock = async ({ workspaceId }: Params): Promise<StoredWindowDock | null> => {
  const raw = await getWorkspaceValue({
    db: tauriDatabase,
    workspaceId,
    key: WINDOW_DOCK_KEY,
  });
  if (raw !== null) {
    return { raw, isImported: false };
  }
  const row = await getNewestWorkspaceDockGrid({ db: tauriDatabase, workspaceId });
  return row === null ? null : { raw: row.grid, isImported: true };
};
