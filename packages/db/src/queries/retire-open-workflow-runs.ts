import type { Database } from '../client';

export const RETIRED_RUN_MESSAGE = 'Older runs are read only now. Start a new run with the Lead.';

export const RETIRED_RUN_STOP_KIND = 'retired';

export const RETIRED_RUNS_CUTOFF_KEY = 'workflow.older-runs-cutoff';

const OPEN_STEP_STATUSES = "('pending', 'running', 'stopped', 'blocked', 'failed')";

const RUN_IS_OLDER = `COALESCE(created_at, 0) < CAST(
    (SELECT value FROM settings WHERE key = ?) AS INTEGER
  )`;

const OPEN_RUN_FILTER = `discarded_at IS NULL
  AND orchestration_stop_kind NOT IN ('closed', '${RETIRED_RUN_STOP_KIND}')
  AND ${RUN_IS_OLDER}
  AND NOT EXISTS (
    SELECT 1 FROM agents live
    WHERE live.workflow_run_id = session_workflows.workflow_run_id
      AND live.deleted_at IS NULL
      AND live.status = 'running'
      AND turn_is_live(live.provider_run_id)
  )
  AND NOT EXISTS (
    SELECT 1 FROM agents starting
    WHERE starting.workflow_run_id = session_workflows.workflow_run_id
      AND starting.deleted_at IS NULL
      AND starting.status = 'running'
      AND starting.provider_run_id IS NULL
  )
  AND (
    EXISTS (
      SELECT 1 FROM agents a
      WHERE a.workflow_run_id = session_workflows.workflow_run_id
        AND a.deleted_at IS NULL
        AND a.status IN ${OPEN_STEP_STATUSES}
    )
    OR (execution_mode = 'dynamic' AND COALESCE(orchestration_outcome, '') <> 'done')
  )`;

type Params = {
  readonly db: Database;
  readonly now: number;
};

export type RetiredRunsResult = {
  readonly runsRetired: number;
  readonly stepsSkipped: number;
};

export const retireOpenWorkflowRuns = async ({ db, now }: Params): Promise<RetiredRunsResult> => {
  const outcome = await db.transaction({
    statements: [
      {
        sql: `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
          ON CONFLICT(key) DO NOTHING`,
        params: [RETIRED_RUNS_CUTOFF_KEY, String(now), now],
      },
      {
        sql: `UPDATE session_workflows
          SET orchestration_stop_kind = '${RETIRED_RUN_STOP_KIND}',
              orchestration_outcome = 'done'
          WHERE ${OPEN_RUN_FILTER}`,
        params: [RETIRED_RUNS_CUTOFF_KEY],
      },
      {
        sql: `UPDATE agents
          SET status = 'skipped',
              last_finished_at = COALESCE(last_finished_at, ?)
          WHERE status = 'pending'
            AND deleted_at IS NULL
            AND workflow_run_id IN (
              SELECT workflow_run_id FROM session_workflows
              WHERE orchestration_stop_kind = '${RETIRED_RUN_STOP_KIND}'
            )`,
        params: [now],
      },
    ],
  });
  if (outcome.status === 'aborted') {
    return { runsRetired: 0, stepsSkipped: 0 };
  }
  return {
    runsRetired: outcome.results[1]?.rowsAffected ?? 0,
    stepsSkipped: outcome.results[2]?.rowsAffected ?? 0,
  };
};
