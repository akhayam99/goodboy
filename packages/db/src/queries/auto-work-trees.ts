import { brandId, type AutoTreeId, type SessionId, type WorkspaceId } from '@goodboy/types';
import type { Database } from '../client';

export type AutoWorkTree = Readonly<{
  treeId: AutoTreeId;
  sessionId: SessionId;
  sessionGoal: string;
  projectId: string | null;
  branches: ReadonlyArray<string>;
  projectIds: ReadonlyArray<string>;
  places: ReadonlyArray<AutoWorkPlace>;
}>;

type AutoWorkPlace = Readonly<{
  projectId: string | null;
  branch: string;
}>;

type TreeRow = {
  readonly tree_id: string;
  readonly session_id: string;
  readonly goal: string;
};

type BranchRow = {
  readonly tree_id: string;
  readonly branch: string;
  readonly project_id: string | null;
};

type Params = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
};

const OPEN_SESSION_SQL = 's.workspace_id = ? AND s.deleted_at IS NULL AND s.archived_at IS NULL';

export const listAutoWorkTreesOfWorkspace = async ({
  db,
  workspaceId,
}: Params): Promise<ReadonlyArray<AutoWorkTree>> => {
  const [trees, branchRows] = await Promise.all([
    db.select<TreeRow>(
      `SELECT t.id AS tree_id, t.session_id AS session_id, s.goal AS goal
       FROM auto_trees t JOIN sessions s ON s.id = t.session_id
       WHERE ${OPEN_SESSION_SQL}
       ORDER BY t.created_at, t.id`,
      [workspaceId],
    ),
    db.select<BranchRow>(
      `SELECT tree_id, branch, project_id
         FROM (
           SELECT tree_id, branch, project_id, used_at, used_slot,
                  ROW_NUMBER() OVER (
                    PARTITION BY tree_id, branch, project_id ORDER BY used_at, used_slot
                  ) AS first_use
             FROM (
               SELECT t.id AS tree_id,
                      COALESCE(a.branch, w.branch) AS branch,
                      CASE WHEN a.branch IS NOT NULL THEN a.project_id ELSE w.project_id END AS project_id,
                      -1 AS used_at, 0 AS used_slot
                 FROM auto_trees t
                 JOIN sessions s ON s.id = t.session_id
                 JOIN live_agents a ON a.id = t.root_agent_id
                 LEFT JOIN session_worktrees w ON w.id = a.mount_id
                WHERE ${OPEN_SESSION_SQL} AND COALESCE(a.branch, w.branch) IS NOT NULL
               UNION ALL
               SELECT t.id AS tree_id,
                      COALESCE(json_extract(d.target_json, '$.branch'), c.branch, w.branch) AS branch,
                      CASE WHEN json_extract(d.target_json, '$.branch') IS NOT NULL
                             THEN json_extract(d.target_json, '$.projectId')
                           WHEN c.branch IS NOT NULL THEN c.project_id
                           ELSE w.project_id END AS project_id,
                      d.created_at AS used_at, d.slot AS used_slot
                 FROM auto_trees t
                 JOIN sessions s ON s.id = t.session_id
                 JOIN auto_delegations d ON d.tree_id = t.id
                 LEFT JOIN live_agents c ON c.id = d.child_agent_id
                 LEFT JOIN session_worktrees w ON w.id = json_extract(d.target_json, '$.mountId')
                WHERE ${OPEN_SESSION_SQL}
                  AND COALESCE(json_extract(d.target_json, '$.branch'), c.branch, w.branch) IS NOT NULL
             )
         )
         WHERE first_use = 1
         ORDER BY tree_id, used_at, used_slot, branch`,
      [workspaceId, workspaceId],
    ),
  ]);
  return trees.map((row) => {
    const own = branchRows.filter((branch) => branch.tree_id === row.tree_id);
    const projectIds = [
      ...new Set(own.flatMap((branch) => (branch.project_id === null ? [] : [branch.project_id]))),
    ];
    return {
      treeId: brandId<AutoTreeId>({ value: row.tree_id }),
      sessionId: brandId<SessionId>({ value: row.session_id }),
      sessionGoal: row.goal,
      projectId: projectIds[0] ?? null,
      branches: [...new Set(own.map((branch) => branch.branch))],
      projectIds,
      places: own.map((branch) => ({ projectId: branch.project_id, branch: branch.branch })),
    };
  });
};
