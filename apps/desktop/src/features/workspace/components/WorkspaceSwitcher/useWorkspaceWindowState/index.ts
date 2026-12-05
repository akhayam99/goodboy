import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';

export type WorkspaceWindowState = 'current' | 'other-window' | 'closed';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const useWorkspaceWindowState = ({ workspaceId }: Params): WorkspaceWindowState => {
  return useAppStore((state): WorkspaceWindowState => {
    if (state.currentWorkspaceId === workspaceId) {
      return 'current';
    }
    const shownElsewhere = Object.values(state.windowPresence).some((id) => id === workspaceId);
    return shownElsewhere ? 'other-window' : 'closed';
  });
};
