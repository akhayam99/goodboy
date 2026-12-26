import type { SliceDeps } from '../../slice-types';

export const closeNotes = ({ set }: Pick<SliceDeps, 'set'>) => {
  return (): void => {
    set({ notesPanel: { isOpen: false, entryId: null } });
  };
};
