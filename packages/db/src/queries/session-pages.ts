import type { SessionId } from '@goodboy/types';
import type { Database } from '../client';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

type PageRow = {
  readonly address: string;
  readonly isRemote: number;
};

export type SessionPages = Readonly<{
  pages: ReadonlyArray<string>;
  remotes: ReadonlyArray<string>;
}>;

export const listSessionPages = async ({ db, sessionId }: Params): Promise<SessionPages> => {
  const rows = await db.select<PageRow>(
    `SELECT link.url AS address, 0 AS isRemote
     FROM mount_pr_links link
     JOIN session_worktrees mount ON mount.id = link.mount_id
     WHERE mount.session_id = ?
     UNION
     SELECT url, 0 FROM session_external_tasks WHERE session_id = ?
     UNION
     SELECT project.remote_url, 1
     FROM session_worktrees mount
     JOIN projects project ON project.id = mount.project_id
     WHERE mount.session_id = ? AND project.remote_url IS NOT NULL`,
    [sessionId, sessionId, sessionId],
  );
  return {
    pages: rows.filter((row) => row.isRemote === 0).map((row) => row.address),
    remotes: rows.filter((row) => row.isRemote === 1).map((row) => row.address),
  };
};
