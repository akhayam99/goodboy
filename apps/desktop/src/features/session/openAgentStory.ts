import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { agentPlace } from '../../store/slices/navigation/place';

type Params = {
  readonly sessionId: SessionId;
  readonly leadAgentId: AgentId;
  readonly storyAgentId: AgentId | null;
  readonly requestIndex?: number;
};

export const openAgentStory = ({
  sessionId,
  leadAgentId,
  storyAgentId,
  requestIndex,
}: Params): void => {
  const state = useAppStore.getState();
  state.navigate({ to: agentPlace({ sessionId, agentId: leadAgentId }) });
  state.amendFocus({
    patch: {
      runView: {
        agentId: leadAgentId,
        openKey: null,
        ...(storyAgentId === null ? {} : { storyAgentId }),
        ...(requestIndex === undefined ? {} : { requestIndex }),
      },
    },
  });
};
