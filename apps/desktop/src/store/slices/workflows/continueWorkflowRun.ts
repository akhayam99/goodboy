import type { SessionId, WorkflowRunId } from '@goodboy/types';
import { clearOrchestrationOutcome } from './clearOrchestrationOutcome';
import { findWorkflowRun } from './findWorkflowRun';
import { isRunStillOpen } from './runState/isRunStillOpen';
import type { GetFn, SetFn } from './types';

export const continueWorkflowRun = (set: SetFn, get: GetFn) => {
  return async (sessionId: SessionId, workflowRunId: WorkflowRunId) => {
    const run = findWorkflowRun({ get, sessionId, workflowRunId });
    if (run == null || !isRunStillOpen({ get, sessionId, workflowRunId })) {
      return;
    }
    const isCleared = await clearOrchestrationOutcome({ set, sessionId, workflowRunId });
    if (!isCleared || !isRunStillOpen({ get, sessionId, workflowRunId })) {
      return;
    }
    if (run.executionMode !== 'dynamic') {
      await get().maybeAutoAdvanceWorkflow(sessionId);
      return;
    }
    await get().orchestrateNextStep(sessionId, workflowRunId);
  };
};
