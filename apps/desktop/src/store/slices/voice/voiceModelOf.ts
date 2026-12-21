import type { SessionId, TaskModelPreference, WorkspaceId } from '@goodboy/types';
import type { ModelState } from '../../runtime/models/selectModelContext';
import { selectTaskModel } from '../../runtime/models/selectTaskModel';
import { sessionById } from '../sessions/sessionIndex';

type VoiceModelState = ModelState & { readonly currentWorkspaceId: WorkspaceId | null };

type Params = {
  readonly state: VoiceModelState;
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId | null;
};

export const voiceWorkspaceIdOf = ({
  state,
  sessionId,
  workspaceId,
}: Params): WorkspaceId | null => {
  const session = sessionId === null ? undefined : sessionById(state.sessions, sessionId);
  return session?.workspaceId ?? workspaceId ?? state.currentWorkspaceId;
};

export const voiceModelOf = ({ state, sessionId, workspaceId }: Params): TaskModelPreference =>
  selectTaskModel({
    state,
    sessionId,
    workspaceId: voiceWorkspaceIdOf({ state, sessionId, workspaceId }),
    task: 'voice_coordinator',
  });
