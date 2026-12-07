import type { Agent, Session, SessionId } from '@goodboy/types';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import { isOrphanStep } from './isOrphanStep';
import { isRunReadOnly } from './isRunReadOnly';

type Params = {
  readonly sessions: ReadonlyArray<Pick<Session, 'id' | 'workflowRuns'>>;
  readonly sessionId: SessionId;
  readonly agent: Pick<Agent, 'workflowRunId' | 'stepId'> | null | undefined;
};

export const isRunReadOnlyIn = ({ sessions, sessionId, agent }: Params): boolean => {
  if (agent == null) {
    return false;
  }
  if (isOrphanStep({ agent })) {
    return true;
  }
  const { workflowRunId } = agent;
  if (workflowRunId == null) {
    return false;
  }
  return isRunReadOnly({
    run: sessionById(sessions, sessionId)?.workflowRuns.find(
      (candidate) => candidate.id === workflowRunId,
    ),
  });
};
