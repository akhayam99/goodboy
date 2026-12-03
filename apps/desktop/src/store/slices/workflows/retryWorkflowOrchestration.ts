import type { IsoDateTime, SessionId, WorkflowRunId } from '@goodboy/types';
import { updateSessionWorkflowAutoRun } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { clearOrchestrationOutcome } from './clearOrchestrationOutcome';
import { findWorkflowRun } from './findWorkflowRun';
import { isRunStillOpen } from './runState/isRunStillOpen';
import { patchWorkflowRun } from './patchWorkflowRun';
import type { GetFn, SetFn } from './types';

export const retryWorkflowOrchestration = (set: SetFn, get: GetFn) => {
  return async (sessionId: SessionId, workflowRunId: WorkflowRunId): Promise<void> => {
    const run = findWorkflowRun({ get, sessionId, workflowRunId });
    if (
      run == null ||
      run.executionMode !== 'dynamic' ||
      !isRunStillOpen({ get, sessionId, workflowRunId })
    ) {
      return;
    }
    const restoresAutoRun = run.orchestrationStop?.kind === 'operator' && !run.autoRun;
    const isCleared = await clearOrchestrationOutcome({ set, sessionId, workflowRunId });
    if (!isCleared || !isRunStillOpen({ get, sessionId, workflowRunId })) {
      return;
    }
    if (restoresAutoRun) {
      const now = new Date().toISOString() as IsoDateTime;
      await updateSessionWorkflowAutoRun(tauriDatabase, sessionId, workflowRunId, true, now);
      patchWorkflowRun({
        set,
        sessionId,
        workflowRunId,
        patch: (current) => ({ ...current, autoRun: true }),
      });
      if (!isRunStillOpen({ get, sessionId, workflowRunId })) {
        return;
      }
    }
    await get().orchestrateNextStep(sessionId, workflowRunId);
  };
};
