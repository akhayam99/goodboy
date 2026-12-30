import type { SliceDeps } from '../../slice-types';
import type { TeamWorkspaceParams } from './types';

export const lookAtTeamAgain =
  ({ set }: Pick<SliceDeps, 'set'>) =>
  ({ workspaceId }: TeamWorkspaceParams): void =>
    set((state) => ({
      teamLooks: { ...state.teamLooks, [workspaceId]: (state.teamLooks[workspaceId] ?? 0) + 1 },
    }));
