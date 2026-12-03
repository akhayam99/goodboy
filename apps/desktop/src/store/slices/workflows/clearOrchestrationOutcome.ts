import type { SessionId, WorkflowRunId } from '@goodboy/types';
import { clearWorkflowRunStop } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { isRunReadOnly } from '../../../features/workflows/isRunReadOnly';
import { isRunRetired } from '../../../features/workflows/isRunRetired';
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
      const isKept = shouldReopenClosed
        ? isRunRetired({ run: current })
        : isRunReadOnly({ run: current });
      if (isKept) {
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
