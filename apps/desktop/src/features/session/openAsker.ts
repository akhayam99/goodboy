import type { Agent, OpenQuestionId, SessionId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { agentPlace } from '../../store/slices/navigation/place';
import { openAgentRevealEvent } from '../../shared/utils/openAgentReveal';

type Params = {
  readonly state: Pick<AppStore, 'navigate' | 'requestOpenQuestionScroll'>;
  readonly sessionId: SessionId;
  readonly asker: Agent;
  readonly questionId: OpenQuestionId;
};

export const openAsker = ({ state, sessionId, asker, questionId }: Params): void => {
  state.navigate({ to: agentPlace({ sessionId, agentId: asker.id }) });
  state.requestOpenQuestionScroll({ agentId: asker.id, questionId });
  window.dispatchEvent(openAgentRevealEvent());
};
