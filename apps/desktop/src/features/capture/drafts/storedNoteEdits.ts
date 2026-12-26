import { brandId, type ReminderId, type WorkspaceId } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { STORAGE_PREFIXES } from '../../../shared/lib/storage-keys';
import { storageKeyOf } from '../../../shared/lib/storageKeyOf';
import { storedText } from '../../../shared/lib/storedText';
import type { NoteEdit } from '../../../store/slices/notes/state';

type EntryParams = {
  readonly entryId: ReminderId;
};

type WriteParams = EntryParams & {
  readonly edit: NoteEdit | null;
};

const noteEditKeyOf = ({ entryId }: EntryParams): string =>
  storageKeyOf({ prefix: STORAGE_PREFIXES.noteEdit, id: entryId });

export const storedNoteEdits = {
  read: ({ entryId }: EntryParams): NoteEdit | null => {
    try {
      const value: unknown = JSON.parse(storedText.read({ key: noteEditKeyOf({ entryId }) }));
      if (!isRecord(value) || !isRecord(value['base'])) {
        return null;
      }
      const { full, workspaceId } = value;
      const { text, body } = value['base'];
      if (
        typeof full !== 'string' ||
        typeof workspaceId !== 'string' ||
        typeof text !== 'string' ||
        typeof body !== 'string'
      ) {
        return null;
      }
      return {
        full,
        workspaceId: brandId<WorkspaceId>({ value: workspaceId }),
        base: { text, body },
        status: 'typing',
      };
    } catch {
      return null;
    }
  },
  write: ({ entryId, edit }: WriteParams): void =>
    storedText.write({
      key: noteEditKeyOf({ entryId }),
      text: edit === null ? '' : JSON.stringify(edit),
    }),
};
