import type { SliceDeps } from '../../slice-types';
import type { NoteTeamFailureParams } from './types';

export const noteTeamFailure = ({ set, get }: SliceDeps) => {
  return async ({ workspaceId, failure }: NoteTeamFailureParams): Promise<void> => {
    if ((get().teamFailures[workspaceId] ?? null) === failure) {
      return;
    }
    set((state) => {
      const { [workspaceId]: _, ...others } = state.teamFailures;
      return { teamFailures: failure === null ? others : { ...others, [workspaceId]: failure } };
    });
  };
};
