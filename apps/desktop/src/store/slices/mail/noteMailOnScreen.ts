import type { SliceDeps } from '../../slice-types';
import type { NoteMailOnScreenParams } from './types';

export const noteMailOnScreen = ({ set }: Pick<SliceDeps, 'set'>) => {
  return ({ workspaceId, rowHash }: NoteMailOnScreenParams): void =>
    set((state) => ({ mailOnScreen: { ...state.mailOnScreen, [workspaceId]: rowHash } }));
};
