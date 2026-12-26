import type { WorkspaceId } from '@goodboy/types';
import type { Database } from '../client';

type SessionSpendRow = {
  readonly session_id: string;
  readonly goal: string;
  readonly is_deleted: number;
  readonly spend_usd: number;
  readonly first_recorded_at: number;
};

type SessionSpend = {
  readonly rows: ReadonlyArray<SessionSpendRow>;
  readonly totalUsd: number | null;
  readonly firstAtMs: number | null;
};

type Params = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly startMs: number | null;
};

export const readSessionSpend = async ({
  db,
  workspaceId,
  startMs,
}: Params): Promise<SessionSpend> => {
  const rows = await db.select<SessionSpendRow>(
    `SELECT
       s.id AS session_id,
       s.goal AS goal,
       CASE WHEN s.deleted_at IS NOT NULL THEN 1 ELSE 0 END AS is_deleted,
       SUM(tr.estimated_cost_usd) AS spend_usd,
       MIN(tr.recorded_at) AS first_recorded_at
     FROM sessions s
     JOIN telemetry_records tr ON tr.session_id = s.id
    WHERE s.workspace_id = ?
      AND (? IS NULL OR tr.recorded_at >= ?)
    GROUP BY s.id
    ORDER BY spend_usd DESC`,
    [workspaceId, startMs, startMs],
  );
  const totalUsd = rows.reduce((total, row) => total + row.spend_usd, 0);
  return {
    rows,
    totalUsd: totalUsd > 0 ? totalUsd : null,
    firstAtMs: rows.length === 0 ? null : Math.min(...rows.map((row) => row.first_recorded_at)),
  };
};
