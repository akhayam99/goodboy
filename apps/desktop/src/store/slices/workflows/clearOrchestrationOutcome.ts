import type { SessionId, WorkflowRunId } from '@goodboy/types';
import { clearWorkflowRunStop } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { isRunReadOnly } from '../../../features/workflows/isRunReadOnly';
import { patchWorkflowRun, withoutKeys } from './patchWorkflowRun';
import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly sessionId: SessionId;
  readonly workflowRunId: WorkflowRunId;
  readonly shouldReopenClosed?: boolean;
};

export const clearOrchestrationOutcome = async ({
  set,
  sessionId,
  workflowRunId,
  shouldReopenClosed = false,
}: Params): Promise<boolean> => {
  const isCleared = await clearWorkflowRunStop({
    db: tauriDatabase,
    workflowRunId,
    shouldClearOutcome: true,
    shouldReopenClosed,
  });
  if (!isCleared) {
    return false;
  }
  patchWorkflowRun({
    set,
    sessionId,
    workflowRunId,
    patch: (current) => {
      if (!shouldReopenClosed && isRunReadOnly({ run: current })) {
        return current;
      }
      return withoutKeys(current, [
        'orchestrationOutcome',
        'orchestrationReason',
        'orchestrationStop',
      ]);
    },
  });
  return true;
};
