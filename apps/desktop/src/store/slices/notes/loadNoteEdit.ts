import { storedNoteEdits } from '../../../features/capture/drafts/storedNoteEdits';
import { noteWordsOf } from '../../../features/capture/noteWordsOf';
import type { SliceDeps } from '../../slice-types';
import { putNoteEdit } from './putNoteEdit';
import type { NoteEditParams } from './types';

export const loadNoteEdit = ({ set, get }: SliceDeps) => {
  return ({ entryId }: NoteEditParams): void => {
    if (get().noteEdits[entryId] !== undefined) {
      return;
    }
    const edit = storedNoteEdits.read({ entryId });
    if (edit === null) {
      return;
    }
    if (noteWordsOf({ full: edit.full }).text === '') {
      storedNoteEdits.write({ entryId, edit: null });
      return;
    }
    putNoteEdit({ set, entryId, edit });
    void get().saveNoteEdit({ entryId });
  };
};
