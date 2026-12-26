import type { WorkspaceId } from '@goodboy/types';
import type { Database } from '../client';

type FirstSpendRow = {
  readonly first_spend_at: number | null;
};

type Params = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly startMs: number | null;
};

export const readFirstSpendAt = async ({
  db,
  workspaceId,
  startMs,
}: Params): Promise<number | null> => {
  const rows = await db.select<FirstSpendRow>(
    `SELECT MIN(tr.recorded_at) AS first_spend_at
       FROM sessions s
       JOIN telemetry_records tr ON tr.session_id = s.id
      WHERE s.workspace_id = ?
        AND (? IS NULL OR tr.recorded_at >= ?)`,
    [workspaceId, startMs, startMs],
  );
  return rows[0]?.first_spend_at ?? null;
};
