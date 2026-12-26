import type { ReminderId, WorkspaceId } from '@goodboy/types';
import type { NoteDraft } from './state';

export type { SetFn } from '../../slice-types';

export type OpenNotesParams = {
  readonly entryId?: ReminderId | null;
};

export type NoteDraftParams = {
  readonly workspaceId: WorkspaceId;
};

export type SetNoteDraftParams = NoteDraftParams & {
  readonly draft: NoteDraft | null;
};

export type NoteEditParams = {
  readonly entryId: ReminderId;
};

export type EditNoteParams = NoteEditParams & {
  readonly full: string;
};

export type SettleNoteEditParams = NoteEditParams & {
  readonly choice: 'keepMine' | 'keepBoth' | 'keepOther';
};
