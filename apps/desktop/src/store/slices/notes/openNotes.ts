import type { SliceDeps } from '../../slice-types';
import type { OpenNotesParams } from './types';

export const openNotes = ({ set }: Pick<SliceDeps, 'set'>) => {
  return ({ entryId = null }: OpenNotesParams): void => {
    set({ notesPanel: { isOpen: true, entryId } });
  };
};
