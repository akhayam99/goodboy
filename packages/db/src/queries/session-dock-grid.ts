import type { WorkspaceId } from '@goodboy/types';
import type { Database } from '../client';

type ReadParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
};

type SessionDockGridRow = {
  readonly grid: string;
  readonly savedAt: number;
};

type Row = {
  readonly grid: string;
  readonly updated_at: number;
};

export const getNewestWorkspaceDockGrid = async ({
  db,
  workspaceId,
}: ReadParams): Promise<SessionDockGridRow | null> => {
  const rows = await db.select<Row>(
    `SELECT g.grid AS grid, g.updated_at AS updated_at
     FROM session_dock_grids g
     JOIN sessions s ON s.id = g.session_id
     WHERE s.workspace_id = ?
     ORDER BY g.updated_at DESC
     LIMIT 1`,
    [workspaceId],
  );
  const row = rows[0];
  return row === undefined ? null : { grid: row.grid, savedAt: row.updated_at };
};
