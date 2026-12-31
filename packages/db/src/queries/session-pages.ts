import type { SessionId } from '@goodboy/types';
import type { Database } from '../client';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

type PageRow = {
  readonly address: string;
};

export const listSessionPages = async ({
  db,
  sessionId,
}: Params): Promise<ReadonlyArray<string>> => {
  const rows = await db.select<PageRow>(
    `SELECT link.url AS address
     FROM mount_pr_links link
     JOIN session_worktrees mount ON mount.id = link.mount_id
     WHERE mount.session_id = ?
     UNION
     SELECT url FROM session_external_tasks WHERE session_id = ?`,
    [sessionId, sessionId],
  );
  return rows.map(({ address }) => address);
};
