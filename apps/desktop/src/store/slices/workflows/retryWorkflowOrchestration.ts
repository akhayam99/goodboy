import type { IsoDateTime, SessionId, WorkflowRunId } from '@goodboy/types';
import { updateSessionWorkflowAutoRun } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { isRunReadOnly } from '../../../features/workflows/isRunReadOnly';
import { clearOrchestrationOutcome } from './clearOrchestrationOutcome';
import { patchWorkflowRun } from './patchWorkflowRun';
import type { GetFn, SetFn } from './types';
import { sessionById } from '../sessions/sessionIndex';

export const retryWorkflowOrchestration = (set: SetFn, get: GetFn) => {
  return async (sessionId: SessionId, workflowRunId: WorkflowRunId): Promise<void> => {
    const session = sessionById(get().sessions, sessionId);
    const run = session?.workflowRuns.find((candidate) => candidate.id === workflowRunId);
    if (
      session == null ||
      run == null ||
      run.executionMode !== 'dynamic' ||
      isRunReadOnly({ run })
    ) {
      return;
    }
    const restoresAutoRun = run.orchestrationStop?.kind === 'operator' && !run.autoRun;
    await clearOrchestrationOutcome({ set, sessionId, workflowRunId });
    if (restoresAutoRun) {
      const now = new Date().toISOString() as IsoDateTime;
      await updateSessionWorkflowAutoRun(tauriDatabase, sessionId, workflowRunId, true, now);
      patchWorkflowRun({
        set,
        sessionId,
        workflowRunId,
        patch: (current) => ({ ...current, autoRun: true }),
      });
    }
    await get().orchestrateNextStep(sessionId, workflowRunId);
  };
};
