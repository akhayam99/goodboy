import { brandId, type AgentId, type ArtifactId } from '@goodboy/types';
import type { Database, PlainStatement } from '../client';
import { artifactRevisionInsert } from './artifactRevision';
import {
  olderRunMarkdownOf,
  olderRunTitleOf,
  type OlderRunFacts,
  type OlderRunStep,
} from './olderRunMarkdown';

export const OLDER_RUNS_CUTOFF_KEY = 'workflow.older-runs-cutoff';

export const OLDER_RUNS_REPORT_TYPE = 'older-run';

export const SAVED_RUN_STOP_KIND = 'saved';

export const SAVED_RUN_MESSAGE = 'Saved as a note';

const EXPORTED_KEY_PREFIX = 'workflow.older-runs-exported:';

const OPEN_STEP_STATUSES = "('pending', 'running', 'stopped', 'blocked', 'failed')";

type SessionParams = {
  readonly db: Database;
  readonly sessionId: string;
};

type KeyParams = {
  readonly sessionId: string;
};

export const olderRunsExportedKey = ({ sessionId }: KeyParams): string =>
  `${EXPORTED_KEY_PREFIX}${sessionId}`;

type RunIdParams = {
  readonly runId: string;
};

export const olderRunArtifactIdOf = ({ runId }: RunIdParams): ArtifactId =>
  brandId<ArtifactId>({ value: `older-run-${runId}` });

type AliasParams = {
  readonly alias: string;
};

export const isOlderRunSql = ({ alias }: AliasParams): string =>
  `COALESCE(${alias}.created_at, 0) < CAST(
    (SELECT value FROM settings WHERE key = '${OLDER_RUNS_CUTOFF_KEY}') AS INTEGER
  )`;

export const isExportedOlderRunSql = ({ alias }: AliasParams): string =>
  `(${isOlderRunSql({ alias })}
    AND EXISTS (
      SELECT 1 FROM settings exported
      WHERE exported.key = '${EXPORTED_KEY_PREFIX}' || ${alias}.session_id
    ))`;

const RUN_IS_OPEN = `(
  EXISTS (
    SELECT 1 FROM live_agents a
    WHERE a.workflow_run_id = session_workflows.workflow_run_id
      AND a.status IN ${OPEN_STEP_STATUSES}
  )
  OR (execution_mode = 'dynamic' AND COALESCE(orchestration_outcome, '') <> 'done')
)`;

const RUN_NEEDS_CLOSING = `session_id = ?
  AND discarded_at IS NULL
  AND ${isOlderRunSql({ alias: 'session_workflows' })}
  AND (
    orchestration_stop_kind = 'retired'
    OR (orchestration_stop_kind <> 'closed' AND ${RUN_IS_OPEN})
  )`;

type RunRow = {
  readonly workflow_run_id: string;
  readonly workflow_name: string;
  readonly title: string | null;
  readonly goal: string | null;
  readonly created_at: number;
  readonly execution_mode: string;
  readonly orchestration_outcome: string | null;
  readonly orchestrator_summary: string | null;
  readonly orchestration_error: string | null;
  readonly orchestration_reason: string | null;
};

type StepRow = {
  readonly id: string;
  readonly workflow_run_id: string;
  readonly name: string;
  readonly status: string;
  readonly output_summary: string | null;
};

type ListParams = {
  readonly db: Database;
  readonly now: number;
};

export const listSessionsWithOlderRuns = async ({
  db,
  now,
}: ListParams): Promise<ReadonlyArray<string>> => {
  await db.execute(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(key) DO NOTHING`,
    [OLDER_RUNS_CUTOFF_KEY, String(now), now],
  );
  const rows = await db.select<{ session_id: string }>(
    `SELECT DISTINCT sw.session_id FROM session_workflows sw
      WHERE ${isOlderRunSql({ alias: 'sw' })}
        AND NOT EXISTS (
          SELECT 1 FROM settings exported
          WHERE exported.key = '${EXPORTED_KEY_PREFIX}' || sw.session_id
        )
      ORDER BY sw.session_id`,
  );
  return rows.map((row) => row.session_id);
};

const olderRunRows = ({ db, sessionId }: SessionParams): Promise<ReadonlyArray<RunRow>> =>
  db.select<RunRow>(
    `SELECT sw.workflow_run_id, w.name AS workflow_name, sw.title, sw.goal, sw.created_at,
        sw.execution_mode, sw.orchestration_outcome, sw.orchestrator_summary,
        sw.orchestration_error, sw.orchestration_reason
      FROM session_workflows sw
      JOIN workflows w ON w.id = sw.workflow_id
      WHERE sw.session_id = ? AND ${isOlderRunSql({ alias: 'sw' })}
      ORDER BY sw.ordinal ASC`,
    [sessionId],
  );

const olderRunSteps = ({ db, sessionId }: SessionParams): Promise<ReadonlyArray<StepRow>> =>
  db.select<StepRow>(
    `SELECT a.id, a.workflow_run_id, a.name, a.status, a.output_summary
      FROM live_agents a
      JOIN session_workflows sw ON sw.workflow_run_id = a.workflow_run_id
      WHERE sw.session_id = ? AND ${isOlderRunSql({ alias: 'sw' })}
      ORDER BY a.ordinal ASC`,
    [sessionId],
  );

const hasLiveTurn = async ({ db, sessionId }: SessionParams): Promise<boolean> => {
  const rows = await db.select<{ present: number }>(
    `SELECT 1 AS present FROM live_agents live
      JOIN session_workflows sw ON sw.workflow_run_id = live.workflow_run_id
      WHERE sw.session_id = ?
        AND ${isOlderRunSql({ alias: 'sw' })}
        AND live.status = 'running'
        AND (live.provider_run_id IS NULL OR turn_is_live(live.provider_run_id))
      LIMIT 1`,
    [sessionId],
  );
  return rows.length > 0;
};

type AgentParams = SessionParams & {
  readonly steps: ReadonlyArray<StepRow>;
};

const artifactAgentOf = async ({ db, sessionId, steps }: AgentParams): Promise<AgentId | null> => {
  const stepAgent = steps[0]?.id;
  if (stepAgent !== undefined) {
    return brandId<AgentId>({ value: stepAgent });
  }
  const rows = await db.select<{ id: string }>(
    'SELECT id FROM live_agents WHERE session_id = ? ORDER BY ordinal ASC LIMIT 1',
    [sessionId],
  );
  const first = rows[0]?.id;
  return first === undefined ? null : brandId<AgentId>({ value: first });
};

type FactsParams = {
  readonly row: RunRow;
  readonly steps: ReadonlyArray<StepRow>;
};

const olderRunFactsOf = ({ row, steps }: FactsParams): OlderRunFacts => ({
  id: row.workflow_run_id,
  workflowName: row.workflow_name,
  title: row.title,
  goal: row.goal,
  createdAt: row.created_at,
  mode: row.execution_mode,
  outcome: row.orchestration_outcome,
  summary: row.orchestrator_summary,
  error: row.orchestration_error,
  reason: row.orchestration_reason,
  steps: steps
    .filter((step) => step.workflow_run_id === row.workflow_run_id)
    .map((step): OlderRunStep => ({
      name: step.name,
      status: step.status,
      outputSummary: step.output_summary,
    })),
});

type ArtifactStatementsParams = {
  readonly sessionId: string;
  readonly agentId: AgentId;
  readonly facts: OlderRunFacts;
  readonly now: number;
};

const artifactStatementsOf = ({
  sessionId,
  agentId,
  facts,
  now,
}: ArtifactStatementsParams): ReadonlyArray<PlainStatement> => {
  const artifactId = olderRunArtifactIdOf({ runId: facts.id });
  const title = olderRunTitleOf({ run: facts });
  const sourceText = olderRunMarkdownOf({ run: facts });
  const metadataJson = JSON.stringify({ reportType: OLDER_RUNS_REPORT_TYPE });
  return [
    {
      sql: `INSERT OR IGNORE INTO session_artifacts (
          id, session_id, agent_id, workflow_run_id, kind, schema_version, title,
          source_format, source_text, metadata_json, status, revision, source_turn_id,
          created_at, updated_at
        ) VALUES (?, ?, ?, NULL, 'report', 1, ?, 'markdown', ?, ?, 'active', 1, NULL, ?, ?)`,
      params: [artifactId, sessionId, agentId, title, sourceText, metadataJson, now, now],
    },
    artifactRevisionInsert({
      artifactId,
      title,
      sourceText,
      metadataJson,
      note: { author: 'import' },
      createdAt: now,
    }),
  ];
};

export type OlderRunsExportResult =
  | { readonly status: 'exported'; readonly runs: number }
  | { readonly status: 'deferred' }
  | { readonly status: 'skipped' };

type ExportParams = SessionParams & {
  readonly now: number;
};

export const exportOlderRunsOfSession = async ({
  db,
  sessionId,
  now,
}: ExportParams): Promise<OlderRunsExportResult> => {
  if (await hasLiveTurn({ db, sessionId })) {
    return { status: 'deferred' };
  }
  const runs = await olderRunRows({ db, sessionId });
  const steps = await olderRunSteps({ db, sessionId });
  const agentId = await artifactAgentOf({ db, sessionId, steps });
  if (agentId === null) {
    return { status: 'skipped' };
  }
  const outcome = await db.transaction({
    statements: [
      ...runs.flatMap((row) =>
        artifactStatementsOf({ sessionId, agentId, facts: olderRunFactsOf({ row, steps }), now }),
      ),
      {
        sql: `UPDATE agents
          SET status = 'skipped', last_finished_at = COALESCE(last_finished_at, ?)
          WHERE status = 'pending'
            AND deleted_at IS NULL
            AND workflow_run_id IN (
              SELECT workflow_run_id FROM session_workflows WHERE ${RUN_NEEDS_CLOSING}
            )`,
        params: [now, sessionId],
      },
      {
        sql: `UPDATE session_workflows
          SET orchestration_stop_kind = '${SAVED_RUN_STOP_KIND}', orchestration_outcome = 'done'
          WHERE ${RUN_NEEDS_CLOSING}`,
        params: [sessionId],
      },
      {
        sql: `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
          ON CONFLICT(key) DO NOTHING`,
        params: [olderRunsExportedKey({ sessionId }), String(now), now],
      },
    ],
  });
  return outcome.status === 'aborted'
    ? { status: 'skipped' }
    : { status: 'exported', runs: runs.length };
};

const EXPORTED_OLDER_RUN_IDS = `(
  SELECT sw.workflow_run_id FROM session_workflows sw
  WHERE ${isExportedOlderRunSql({ alias: 'sw' })}
)`;

type UnlinkParams = {
  readonly table: string;
  readonly column: string;
};

const unlinkExportedRuns = ({ table, column }: UnlinkParams): PlainStatement => ({
  sql: `UPDATE ${table} SET ${column} = NULL WHERE ${column} IN ${EXPORTED_OLDER_RUN_IDS}`,
});

type DropParams = {
  readonly db: Database;
};

export const dropExportedOlderRuns = async ({ db }: DropParams): Promise<void> => {
  await db.transaction({
    statements: [
      {
        sql: `UPDATE goal_attachments
          SET session_id = (
                SELECT sw.session_id FROM session_workflows sw
                WHERE sw.workflow_run_id = goal_attachments.workflow_run_id
              ),
              workflow_run_id = NULL
          WHERE workflow_run_id IN ${EXPORTED_OLDER_RUN_IDS}`,
      },
      unlinkExportedRuns({ table: 'agents', column: 'workflow_run_id' }),
      unlinkExportedRuns({ table: 'open_questions', column: 'workflow_run_id' }),
      unlinkExportedRuns({ table: 'session_artifacts', column: 'workflow_run_id' }),
      unlinkExportedRuns({ table: 'agent_turn_spans', column: 'workflow_run_id' }),
      unlinkExportedRuns({ table: 'artifact_provenance', column: 'source_workflow_run_id' }),
      unlinkExportedRuns({ table: 'artifact_provenance', column: 'executing_workflow_run_id' }),
      unlinkExportedRuns({ table: 'session_workflows', column: 'chain_after_run_id' }),
      { sql: `DELETE FROM session_workflows WHERE workflow_run_id IN ${EXPORTED_OLDER_RUN_IDS}` },
    ],
  });
};
