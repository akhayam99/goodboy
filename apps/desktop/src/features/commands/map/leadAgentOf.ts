import type { AgentId, SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const leadAgentOf = ({ state, sessionId }: Params): AgentId | null =>
  state.autoTreeViews?.[sessionId]?.[0]?.tree.rootAgentId ?? null;
