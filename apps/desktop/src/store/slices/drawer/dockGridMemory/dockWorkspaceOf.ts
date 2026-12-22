import type { WorkspaceId } from '@goodboy/types';
import type { AppState } from '../../../types';

type Params = {
  readonly state: Pick<AppState, 'currentWorkspaceId' | 'boardReady'>;
};

export const dockWorkspaceOf = ({ state }: Params): WorkspaceId | null =>
  state.boardReady ? state.currentWorkspaceId : null;
