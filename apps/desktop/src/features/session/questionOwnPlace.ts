import type { OpenQuestion, SessionId } from '@goodboy/types';
import { agentPlace, sessionPlace } from '../../store/slices/navigation/place';
import type { PlaceRequest } from '../../store/slices/navigation/types';

type Params = {
  readonly sessionId: SessionId;
  readonly question: OpenQuestion | undefined;
};

export const questionOwnPlace = ({ sessionId, question }: Params): PlaceRequest => {
  if (question?.createdByAgentId != null) {
    return agentPlace({ sessionId, agentId: question.createdByAgentId });
  }
  return sessionPlace({ sessionId });
};
