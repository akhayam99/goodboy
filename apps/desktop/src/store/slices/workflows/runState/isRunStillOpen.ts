import type { SessionId, WorkflowRunId } from '@goodboy/types';
import { isRunReadOnly } from '../../../../features/workflows/isRunReadOnly';
import { findWorkflowRun } from '../findWorkflowRun';
import type { GetFn } from '../types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly workflowRunId: WorkflowRunId;
};

export const isRunStillOpen = ({ get, sessionId, workflowRunId }: Params): boolean => {
  const run = findWorkflowRun({ get, sessionId, workflowRunId });
  return run != null && run.discardedAt == null && !isRunReadOnly({ run });
};
