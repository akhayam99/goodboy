import type { WorkflowRunId } from '@goodboy/types';
import type { Database } from '../client';
import { RETIRED_RUN_STOP_KIND } from './retire-open-workflow-runs';
import { READ_ONLY_STOP_KINDS_SQL } from './workflowStopCodec';

type Params = {
  readonly db: Database;
  readonly workflowRunId: WorkflowRunId;
  readonly shouldClearOutcome: boolean;
  readonly shouldReopenClosed: boolean;
};

export const clearWorkflowRunStop = async ({
  db,
  workflowRunId,
  shouldClearOutcome,
  shouldReopenClosed,
}: Params): Promise<boolean> => {
  const outcomeColumns = shouldClearOutcome
    ? ', orchestration_outcome = NULL, orchestration_reason = NULL'
    : '';
  const keptKinds = shouldReopenClosed ? `('${RETIRED_RUN_STOP_KIND}')` : READ_ONLY_STOP_KINDS_SQL;
  const { rowsAffected } = await db.execute(
    `UPDATE session_workflows SET orchestration_error = NULL, orchestration_stop_kind = 'failure'${outcomeColumns} WHERE workflow_run_id = ? AND orchestration_stop_kind NOT IN ${keptKinds}`,
    [workflowRunId],
  );
  return rowsAffected > 0;
};
