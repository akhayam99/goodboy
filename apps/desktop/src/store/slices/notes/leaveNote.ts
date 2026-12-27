import { noteWordsOf } from '../../../features/capture/noteWordsOf';
import type { SliceDeps } from '../../slice-types';
import { putNoteEdit } from './putNoteEdit';
import type { NoteEditParams } from './types';

export const leaveNote = ({ set, get }: SliceDeps) => {
  return async ({ entryId }: NoteEditParams): Promise<void> => {
    const edit = get().noteEdits[entryId];
    if (edit === undefined) {
      return;
    }
    if (noteWordsOf({ full: edit.full }).text !== '') {
      await get().saveNoteEdit({ entryId });
      return;
    }
    if (edit.status === 'gone') {
      putNoteEdit({ set, entryId, edit: null });
      return;
    }
    const result = await get().deleteCapture({ workspaceId: edit.workspaceId, entryId });
    if (result.isOk) {
      putNoteEdit({ set, entryId, edit: null });
    }
  };
};
