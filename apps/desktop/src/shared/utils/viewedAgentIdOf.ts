import type { AgentId, SessionId, WorkspaceId } from '@goodboy/types';
import type { PaneNode } from '@goodboy/ui';
import { selectIsSessionShown } from '../../store/slices/shellStage/selectIsSessionShown';

export type ViewedState = {
  readonly currentSessionId: SessionId | null;
  readonly selectedAgentId: Readonly<Record<SessionId, AgentId | null>>;
  readonly shellStage?: Readonly<Record<WorkspaceId, PaneNode>>;
  readonly currentWorkspaceId?: WorkspaceId | null;
};

type Params = {
  readonly state: ViewedState;
  readonly sessionId: SessionId;
};

export const viewedAgentIdOf = ({ state, sessionId }: Params): AgentId | null => {
  const isShown = selectIsSessionShown({
    state: {
      currentSessionId: state.currentSessionId,
      currentWorkspaceId: state.currentWorkspaceId ?? null,
      shellStage: state.shellStage ?? {},
    },
    sessionId,
  });
  if (!isShown) {
    return null;
  }
  return state.selectedAgentId[sessionId] ?? null;
};
