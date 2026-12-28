import {
  isSessionExternalTaskProvider,
  type ExternalTaskScope,
  type IsoDateTime,
  type ProjectId,
  type SessionExternalTask,
  type SessionExternalTaskProvider,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import type { Database } from '../client';

type SessionExternalTaskRow = {
  readonly session_id: string;
  readonly project_id: string | null;
  readonly branch: string | null;
  readonly provider: string;
  readonly external_id: string;
  readonly identifier: string;
  readonly url: string;
  readonly title: string;
  readonly created_at: number;
  readonly scope: string;
  readonly relation: string;
};

type ToDomainParams = {
  readonly row: SessionExternalTaskRow;
};

const toSessionExternalTask = ({ row }: ToDomainParams): SessionExternalTask => {
  if (isSessionExternalTaskProvider(row.provider) === false) {
    throw new Error(`invalid external task provider: ${row.provider}`);
  }
  return {
    sessionId: row.session_id as SessionId,
    ...(row.project_id != null ? { projectId: row.project_id as ProjectId } : {}),
    ...(row.branch != null ? { branch: row.branch } : {}),
    ...(row.scope === 'branch' ? { scope: 'branch' as const } : {}),
    ...(row.relation === 'part-of' ? { relation: 'part-of' as const } : {}),
    provider: row.provider,
    externalId: row.external_id,
    identifier: row.identifier,
    url: row.url,
    title: row.title,
    createdAt: new Date(row.created_at).toISOString() as IsoDateTime,
  };
};

type UpsertParams = {
  readonly db: Database;
  readonly task: SessionExternalTask;
};

export const upsertSessionExternalTask = async ({ db, task }: UpsertParams): Promise<void> => {
  if (isSessionExternalTaskProvider(task.provider) === false) {
    throw new Error(`invalid external task provider: ${task.provider}`);
  }
  const scope = task.scope ?? 'session';
  const branch = task.branch ?? null;
  if (scope === 'branch' && (branch === null || branch === '')) {
    throw new Error(`a branch link needs a branch: ${task.identifier}`);
  }
  await db.execute(
    `INSERT INTO session_external_tasks
       (session_id, project_id, branch, scope, relation, provider, external_id, identifier, url, title, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT DO UPDATE SET
       identifier = excluded.identifier,
       url = excluded.url,
       title = excluded.title,
       relation = excluded.relation,
       branch = COALESCE(excluded.branch, session_external_tasks.branch)`,
    [
      task.sessionId,
      task.projectId ?? null,
      branch,
      scope,
      task.relation ?? 'closes',
      task.provider,
      task.externalId,
      task.identifier,
      task.url,
      task.title,
      Date.parse(task.createdAt),
    ],
  );
};

type ListForWorkspaceParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
};

export const listExternalTasksForWorkspace = async ({
  db,
  workspaceId,
}: ListForWorkspaceParams): Promise<ReadonlyArray<SessionExternalTask>> => {
  const rows = await db.select<SessionExternalTaskRow>(
    `SELECT t.session_id, t.project_id, t.branch, t.scope, t.relation, t.provider, t.external_id, t.identifier, t.url, t.title, t.created_at
       FROM session_external_tasks t
       INNER JOIN sessions s ON s.id = t.session_id
      WHERE s.workspace_id = ?
      ORDER BY t.created_at ASC, t.provider ASC, t.external_id ASC, t.project_id ASC,
               CASE t.scope WHEN 'session' THEN 0 ELSE 1 END, t.branch ASC`,
    [workspaceId],
  );
  return rows.map((row) => toSessionExternalTask({ row }));
};

type HasTaskParams = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

export const hasSessionExternalTask = async ({
  db,
  sessionId,
}: HasTaskParams): Promise<boolean> => {
  const rows = await db.select<{ readonly found: number }>(
    'SELECT 1 AS found FROM session_external_tasks WHERE session_id = ? LIMIT 1',
    [sessionId],
  );
  return rows.length > 0;
};

type DeleteParams = {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly provider: SessionExternalTaskProvider;
  readonly externalId: string;
  readonly projectId?: ProjectId;
  readonly scope?: ExternalTaskScope;
  readonly branch?: string;
};

export const deleteSessionExternalTask = async ({
  db,
  sessionId,
  provider,
  externalId,
  projectId,
  scope = 'session',
  branch,
}: DeleteParams): Promise<void> => {
  await db.execute(
    `DELETE FROM session_external_tasks
      WHERE session_id = ?
        AND provider = ?
        AND external_id = ?
        AND COALESCE(project_id, '') = ?
        AND COALESCE(CASE scope WHEN 'branch' THEN branch END, '') = ?`,
    [sessionId, provider, externalId, projectId ?? '', scope === 'branch' ? (branch ?? '') : ''],
  );
};
