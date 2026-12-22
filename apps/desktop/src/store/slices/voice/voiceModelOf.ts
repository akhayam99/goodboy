import type { SessionId, TaskModelPreference, WorkspaceId } from '@goodboy/types';
import type { ModelState } from '../../runtime/models/selectModelContext';
import { selectTaskModel } from '../../runtime/models/selectTaskModel';
import { voiceWorkspaceIdOf } from './voiceWorkspaceIdOf';

type Params = {
  readonly state: ModelState;
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId | null;
};

export const voiceModelOf = ({ state, sessionId, workspaceId }: Params): TaskModelPreference =>
  selectTaskModel({
    state,
    sessionId,
    workspaceId: voiceWorkspaceIdOf({ state, sessionId, workspaceId }),
    task: 'voice_coordinator',
  });
