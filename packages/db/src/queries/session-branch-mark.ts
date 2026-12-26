import type { SessionId } from '@goodboy/types';
import type { Database } from '../client';

type Params = {
  readonly db: Database;
  readonly sessionIds: ReadonlyArray<SessionId>;
};

type MarkRow = {
  readonly session_id: SessionId;
  readonly requests: number;
  readonly open_requests: number;
  readonly folders: number;
};

export type SessionBranchMark = {
  readonly sessionId: SessionId;
  readonly requestCount: number;
  readonly openRequestCount: number;
  readonly hasFolder: boolean;
};

export const listSessionBranchMarks = async ({
  db,
  sessionIds,
}: Params): Promise<ReadonlyArray<SessionBranchMark>> => {
  if (sessionIds.length === 0) {
    return [];
  }
  const rows = await db.select<MarkRow>(
    `SELECT mount.session_id, COUNT(link.id) AS requests,
            SUM(CASE WHEN link.id IS NOT NULL AND link.state NOT IN ('merged', 'closed')
                THEN 1 ELSE 0 END) AS open_requests,
            MAX(TRIM(mount.branch) = '') AS folders
       FROM session_worktrees mount
       LEFT JOIN mount_pr_links link ON link.mount_id = mount.id
      WHERE mount.session_id IN (${sessionIds.map(() => '?').join(', ')})
      GROUP BY mount.session_id`,
    sessionIds,
  );
  return rows.map((row) => ({
    sessionId: row.session_id,
    requestCount: row.requests,
    openRequestCount: row.open_requests,
    hasFolder: row.folders > 0,
  }));
};
