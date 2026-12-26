import {
  brandId,
  type AgentId,
  type ArtifactId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import type { Database } from '../client';

export const WORKSPACE_TRACE_LIMIT = 200;

type TraceBase = Readonly<{
  id: string;
  sessionId: SessionId;
  goal: string;
  atMs: number;
  title: string;
}>;

export type TraceRequestStep = 'opened' | 'approved' | 'merged' | 'closed';

export type WorkspaceTraceEntry =
  | (TraceBase &
      Readonly<{
        kind: 'request';
        step: TraceRequestStep;
        number: number;
        repository: string | null;
        isGitlab: boolean;
      }>)
  | (TraceBase & Readonly<{ kind: 'stopped'; agentId: AgentId }>)
  | (TraceBase & Readonly<{ kind: 'report'; artifactId: ArtifactId }>);

type Params = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly sinceMs: number;
  readonly limit?: number;
};

type TraceRow = {
  readonly kind: string;
  readonly ref_id: string;
  readonly session_id: string;
  readonly goal: string;
  readonly at_ms: number;
  readonly title: string | null;
  readonly number: number | null;
  readonly repository: string | null;
  readonly is_gitlab: number;
};

type RowParams = {
  readonly row: TraceRow;
};

const STEPS = ['opened', 'approved', 'merged', 'closed'] as const;

const traceEntryOf = ({ row }: RowParams): ReadonlyArray<WorkspaceTraceEntry> => {
  const base: TraceBase = {
    id: `${row.kind}:${row.ref_id}`,
    sessionId: brandId<SessionId>({ value: row.session_id }),
    goal: row.goal,
    atMs: row.at_ms,
    title: row.title ?? '',
  };
  if (row.kind === 'stopped') {
    return [{ ...base, kind: 'stopped', agentId: brandId<AgentId>({ value: row.ref_id }) }];
  }
  if (row.kind === 'report') {
    return [{ ...base, kind: 'report', artifactId: brandId<ArtifactId>({ value: row.ref_id }) }];
  }
  const step = STEPS.find((candidate) => candidate === row.kind);
  if (step === undefined || row.number === null) {
    return [];
  }
  return [
    {
      ...base,
      kind: 'request',
      step,
      number: row.number,
      repository: row.repository,
      isGitlab: row.is_gitlab === 1,
    },
  ];
};

export const listWorkspaceTrace = async ({
  db,
  workspaceId,
  sinceMs,
  limit = WORKSPACE_TRACE_LIMIT,
}: Params): Promise<ReadonlyArray<WorkspaceTraceEntry>> => {
  const rows = await db.select<TraceRow>(
    `WITH own AS MATERIALIZED (
       SELECT id, goal FROM sessions WHERE workspace_id = ? AND deleted_at IS NULL
     )
     SELECT 'merged' AS kind,
            link.id AS ref_id, own.id AS session_id, own.goal AS goal,
            link.merged_at AS at_ms,
            CASE WHEN json_valid(link.snapshot_json)
              THEN json_extract(link.snapshot_json, '$.title') END AS title,
            link.pr_number AS number, link.repo_slug AS repository,
            CASE WHEN link.provider = 'gitlab' THEN 1 ELSE 0 END AS is_gitlab
       FROM own
       CROSS JOIN session_worktrees mount ON mount.session_id = own.id
       CROSS JOIN mount_pr_links link ON link.mount_id = mount.id
      WHERE link.merged_at >= ?
     UNION ALL
     SELECT CASE event.kind
              WHEN 'pr_created' THEN 'opened'
              WHEN 'pr_approved' THEN 'approved'
              WHEN 'pr_merged' THEN 'merged'
              ELSE 'closed' END,
            event.id, own.id, own.goal, event.created_at,
            json_extract(event.payload_json, '$.title'),
            CAST(COALESCE(json_extract(event.payload_json, '$.number'),
                          json_extract(event.payload_json, '$.prNumber')) AS INTEGER),
            json_extract(event.payload_json, '$.repository'),
            CASE WHEN json_extract(event.payload_json, '$.provider') = 'gitlab' THEN 1 ELSE 0 END
       FROM own
       CROSS JOIN session_events event ON event.session_id = own.id AND event.created_at >= ?
      WHERE event.kind IN ('pr_created', 'pr_approved', 'pr_merged', 'pr_closed')
        AND json_valid(event.payload_json)
     UNION ALL
     SELECT 'stopped', agent.id, own.id, own.goal, agent.last_finished_at, agent.name,
            NULL, NULL, 0
       FROM own
       CROSS JOIN agents agent ON agent.session_id = own.id AND agent.last_finished_at >= ?
      WHERE agent.status = 'failed' AND agent.deleted_at IS NULL
        AND agent.parent_agent_id IS NULL
     UNION ALL
     SELECT 'report', artifact.id, own.id, own.goal, artifact.created_at, artifact.title,
            NULL, NULL, 0
       FROM own
       CROSS JOIN session_artifacts artifact
         ON artifact.session_id = own.id AND artifact.created_at >= ?
      WHERE artifact.kind = 'report'
      ORDER BY at_ms DESC, ref_id ASC
      LIMIT ?`,
    [workspaceId, sinceMs, sinceMs, sinceMs, sinceMs, limit],
  );
  return rows.flatMap((row) => traceEntryOf({ row }));
};
