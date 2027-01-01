import {
  brandId,
  type IsoDateTime,
  type PermissionRule,
  type PermissionRuleId,
  type PermissionRuleScope,
  type ProjectId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import type { Database } from '../client';

type Params = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId;
  readonly projectId: ProjectId | null;
};

type HoldingRuleRow = {
  readonly id: string;
  readonly scope: PermissionRuleScope;
  readonly workspace_id: string | null;
  readonly session_id: string | null;
  readonly project_id: string | null;
  readonly pattern_tool: string;
  readonly pattern_args_matcher: string | null;
  readonly decision: 'deny' | 'ask';
  readonly priority: number;
  readonly created_at: string;
  readonly updated_at: string;
};

type RowParams = {
  readonly row: HoldingRuleRow;
};

const toRule = ({ row }: RowParams): PermissionRule => ({
  id: brandId<PermissionRuleId>({ value: row.id }),
  scope: row.scope,
  ...(row.workspace_id !== null && {
    workspaceId: brandId<WorkspaceId>({ value: row.workspace_id }),
  }),
  ...(row.session_id !== null && { sessionId: brandId<SessionId>({ value: row.session_id }) }),
  ...(row.project_id !== null && { projectId: brandId<ProjectId>({ value: row.project_id }) }),
  pattern: {
    tool: row.pattern_tool,
    ...(row.pattern_args_matcher !== null && { argsMatcher: row.pattern_args_matcher }),
  },
  decision: row.decision,
  priority: row.priority,
  createdAt: brandId<IsoDateTime>({ value: row.created_at }),
  updatedAt: brandId<IsoDateTime>({ value: row.updated_at }),
});

export const listHoldingRules = async ({
  db,
  workspaceId,
  sessionId,
  projectId,
}: Params): Promise<ReadonlyArray<PermissionRule>> => {
  const rows = await db.select<HoldingRuleRow>(
    `SELECT id, scope, workspace_id, session_id, project_id, pattern_tool, pattern_args_matcher,
            decision, priority, created_at, updated_at
     FROM permission_rules
     WHERE decision IN ('deny', 'ask')
       AND (scope = 'global'
            OR (scope = 'workspace' AND workspace_id = ?)
            OR (scope = 'project' AND project_id = ?)
            OR (scope = 'session' AND session_id = ?))
     ORDER BY CASE decision WHEN 'deny' THEN 0 ELSE 1 END, priority DESC, updated_at DESC, id`,
    [workspaceId, projectId, sessionId],
  );
  return rows.map((row) => toRule({ row }));
};
