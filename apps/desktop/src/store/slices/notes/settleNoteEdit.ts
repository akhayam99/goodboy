import type { ReminderId } from '@goodboy/types';
import { noteWordsOf } from '../../../features/capture/noteWordsOf';
import type { SliceDeps } from '../../slice-types';
import { putNoteEdit } from './putNoteEdit';
import type { SettleNoteEditParams } from './types';

export const settleNoteEdit = ({ set, get }: SliceDeps) => {
  return async ({ entryId, choice }: SettleNoteEditParams): Promise<ReminderId | null> => {
    const edit = get().noteEdits[entryId];
    if (edit === undefined) {
      return null;
    }
    const other = get().captureEntries.find((entry) => entry.id === entryId);
    if (choice === 'keepOther') {
      putNoteEdit({ set, entryId, edit: null });
      return null;
    }
    if (choice === 'keepMine' && other !== undefined) {
      const base = { text: other.text, body: other.body };
      putNoteEdit({ set, entryId, edit: { ...edit, base, status: 'typing' } });
      await get().saveNoteEdit({ entryId });
      return null;
    }
    const added = await get().addCaptureEntry({
      workspaceId: edit.workspaceId,
      kind: 'todo',
      ...noteWordsOf({ full: edit.full }),
      trigger: 'none',
      dueAt: null,
      target: null,
      meeting: null,
      repoPath: null,
      isUndoable: false,
    });
    if (!added.isOk) {
      return null;
    }
    putNoteEdit({ set, entryId, edit: null });
    return added.value.id;
  };
};
