import type { Session, SessionId, WorkflowRunId } from '@goodboy/types';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import { isRunReadOnly } from './isRunReadOnly';

type Params = {
  readonly sessions: ReadonlyArray<Pick<Session, 'id' | 'workflowRuns'>>;
  readonly sessionId: SessionId;
  readonly workflowRunId: WorkflowRunId | null | undefined;
};

export const isRunReadOnlyIn = ({ sessions, sessionId, workflowRunId }: Params): boolean => {
  if (workflowRunId == null) {
    return false;
  }
  return isRunReadOnly({
    run: sessionById(sessions, sessionId)?.workflowRuns.find(
      (candidate) => candidate.id === workflowRunId,
    ),
  });
};
