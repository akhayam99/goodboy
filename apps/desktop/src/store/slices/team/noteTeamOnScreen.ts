import type { SliceDeps } from '../../slice-types';
import type { NoteTeamOnScreenParams } from './types';

export const noteTeamOnScreen = ({ set }: Pick<SliceDeps, 'set'>) => {
  return ({ workspaceId, thread }: NoteTeamOnScreenParams): void =>
    set((state) => ({ teamOnScreen: { ...state.teamOnScreen, [workspaceId]: thread } }));
};
