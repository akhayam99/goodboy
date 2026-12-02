import type { Database } from '../client';

export const RETIRED_RUN_MESSAGE = 'Older runs are read only now. Start a new run with the Lead.';

const OPEN_STEP_STATUSES = "('pending', 'running', 'stopped', 'blocked', 'failed')";

const OPEN_RUN_FILTER = `discarded_at IS NULL
  AND orchestration_stop_kind <> 'closed'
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
        sql: `UPDATE session_workflows
          SET orchestration_stop_kind = 'closed',
              orchestration_error = ?,
              orchestration_outcome = 'done',
              orchestration_reason = ''
          WHERE ${OPEN_RUN_FILTER}`,
        params: [RETIRED_RUN_MESSAGE],
      },
      {
        sql: `UPDATE agents
          SET status = 'skipped',
              last_finished_at = COALESCE(last_finished_at, ?)
          WHERE status = 'pending'
            AND deleted_at IS NULL
            AND workflow_run_id IN (
              SELECT workflow_run_id FROM session_workflows
              WHERE orchestration_stop_kind = 'closed' AND orchestration_error = ?
            )`,
        params: [now, RETIRED_RUN_MESSAGE],
      },
    ],
  });
  if (outcome.status === 'aborted') {
    return { runsRetired: 0, stepsSkipped: 0 };
  }
  return {
    runsRetired: outcome.results[0]?.rowsAffected ?? 0,
    stepsSkipped: outcome.results[1]?.rowsAffected ?? 0,
  };
};
