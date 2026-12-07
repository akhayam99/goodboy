import type { WorkflowRunHistoryRow } from '@goodboy/db';
import { agentPlace, sessionPlace } from '../../store/slices/navigation/place';
import type { PlaceRequest } from '../../store/slices/navigation/types';

type RunParams = {
  readonly run: Pick<WorkflowRunHistoryRow, 'sessionId' | 'leadAgentId'>;
};

type LabelParams = RunParams & {
  readonly title: string;
};

export const historyRunPlaceOf = ({ run }: RunParams): PlaceRequest => {
  if (run.leadAgentId === null) {
    return sessionPlace({ sessionId: run.sessionId });
  }
  return agentPlace({ sessionId: run.sessionId, agentId: run.leadAgentId });
};

export const historyRunLabelOf = ({ run, title }: LabelParams): string => {
  if (run.leadAgentId === null) {
    return `Open the session ${title}`;
  }
  return `Open the run in ${title}`;
};
