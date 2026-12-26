import type { ToastAction } from '../../../shared/components/Toast/types';
import type { ShowToastParams } from '../../../shared/components/Toast/toastContext';

export type UndoOperation = {
  readonly id: string;
  readonly undo: () => Promise<boolean | number | void>;
  readonly conflictMessage: string;
  readonly conflictAction?: ToastAction;
  readonly doneMessage?: string;
  readonly isCurrent?: () => boolean;
};

type UndoNotice = {
  readonly id: string;
  readonly toast: ShowToastParams;
};

export type UndoState = {
  readonly undoStack: ReadonlyArray<UndoOperation>;
  readonly undoNotices: ReadonlyArray<UndoNotice>;
  readonly pendingUndoId: string | null;
  readonly hiddenUndoIds: ReadonlyArray<string>;
};

export const undoInitialState: UndoState = {
  undoStack: [],
  undoNotices: [],
  pendingUndoId: null,
  hiddenUndoIds: [],
};
