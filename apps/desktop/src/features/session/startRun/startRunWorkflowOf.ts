import { brandId, type WorkflowId } from '@goodboy/types';

type Params = {
  readonly event: Event;
};

export const startRunWorkflowOf = ({ event }: Params): WorkflowId | null => {
  if (!(event instanceof CustomEvent)) {
    return null;
  }
  const detail: unknown = event.detail;
  if (typeof detail !== 'object' || detail === null || !('workflowId' in detail)) {
    return null;
  }
  const { workflowId } = detail;
  return typeof workflowId === 'string' && workflowId !== ''
    ? brandId<WorkflowId>({ value: workflowId })
    : null;
};
