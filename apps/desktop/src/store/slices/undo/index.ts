import { CHECK_STATE } from '../notifications/errorRecovery';
import type { ShowToast, ShowToastParams } from '../../../shared/components/Toast/toastContext';
import type { ToastAction } from '../../../shared/components/Toast/types';
import type { SliceDeps } from '../../slice-types';
import type { UndoOperation } from './state';

type UndoableParams = {
  readonly id?: string;
  readonly message: string;
  readonly title?: string;
  readonly undo: UndoOperation['undo'];
  readonly conflictMessage?: string;
  readonly conflictAction?: ToastAction;
  readonly actionHint?: string;
  readonly actionLabel?: string;
  readonly doneMessage?: string;
  readonly isCurrent?: () => boolean;
  readonly showToast?: ShowToast;
  readonly isSilent?: boolean;
  readonly durationMs?: number;
};

type UndoParams = {
  readonly id?: string;
  readonly shouldAnnounce?: boolean;
};

type HideParams = {
  readonly id: string;
};

type ClearParams = {
  readonly ids: ReadonlyArray<string>;
};

type AnnounceParams = {
  readonly toast: ShowToastParams;
};

export const createUndoSlice = ({ set, get }: SliceDeps) => {
  const announce = ({ toast }: AnnounceParams): void => {
    set((state) => ({
      undoNotices: [...state.undoNotices, { id: crypto.randomUUID(), toast }],
    }));
  };
  return {
    undoable: ({
      id = crypto.randomUUID(),
      message,
      title,
      undo,
      conflictMessage,
      conflictAction,
      actionHint,
      actionLabel = 'Undo',
      doneMessage,
      isCurrent,
      showToast,
      isSilent = false,
      durationMs,
    }: UndoableParams): string => {
      set((state) => ({
        undoStack: [
          ...state.undoStack,
          {
            id,
            undo,
            conflictMessage:
              conflictMessage ?? 'Nothing changed. This operation can no longer be undone.',
            ...(conflictAction === undefined ? {} : { conflictAction }),
            ...(doneMessage === undefined ? {} : { doneMessage }),
            ...(isCurrent === undefined ? {} : { isCurrent }),
          },
        ].slice(-50),
      }));
      if (isSilent) {
        return id;
      }
      const runUndo = (): Promise<boolean> => get().undoLastOperation({ id });
      const toast: ShowToastParams = {
        dedupeKey: id,
        kind: 'info',
        message,
        ...(title === undefined ? {} : { title }),
        ...(durationMs === undefined ? {} : { durationMs }),
        action: {
          label: actionLabel,
          ...(actionHint === undefined ? {} : { hint: actionHint }),
          onClick: () => void runUndo(),
          undo: runUndo,
        },
      };
      if (showToast !== undefined) {
        showToast(toast);
        return id;
      }
      announce({ toast });
      return id;
    },
    undoLastOperation: async ({ id, shouldAnnounce = true }: UndoParams = {}): Promise<boolean> => {
      if (get().pendingUndoId !== null) {
        return false;
      }
      const stale = get().undoStack.filter(
        (candidate) => candidate.isCurrent !== undefined && !candidate.isCurrent(),
      );
      if (stale.length > 0) {
        set((current) => ({
          undoStack: current.undoStack.filter((candidate) => !stale.includes(candidate)),
        }));
      }
      const state = get();
      const operation =
        id === undefined
          ? state.undoStack.at(-1)
          : state.undoStack.find((candidate) => candidate.id === id);
      if (operation === undefined) {
        const passed = stale.find((candidate) => candidate.id === id);
        announce({
          toast: { kind: 'info', message: passed?.conflictMessage ?? 'Nothing to undo.' },
        });
        return false;
      }
      set({ pendingUndoId: operation.id });
      try {
        const result = await operation.undo();
        set((current) => ({
          undoStack: current.undoStack.filter((candidate) => candidate.id !== operation.id),
        }));
        if (result === false || result === 0) {
          if (shouldAnnounce) {
            announce({
              toast: {
                kind: 'info',
                message: operation.conflictMessage,
                ...(operation.conflictAction !== undefined && {
                  action: operation.conflictAction,
                }),
              },
            });
          }
          return false;
        }
        if (shouldAnnounce && operation.doneMessage !== undefined) {
          announce({ toast: { kind: 'success', message: operation.doneMessage } });
        }
        return true;
      } catch (error) {
        await get().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't undo the operation",
          error,
        });
        return false;
      } finally {
        set({ pendingUndoId: null });
      }
    },
    hideUndoToast: ({ id }: HideParams): void => {
      set((state) => ({
        undoNotices: state.undoNotices.filter((notice) => notice.toast.dedupeKey !== id),
        hiddenUndoIds: [...state.hiddenUndoIds, id],
      }));
    },
    clearHiddenUndos: (): void => set({ hiddenUndoIds: [] }),
    clearUndoNotices: ({ ids }: ClearParams): void => {
      set((state) => ({
        undoNotices: state.undoNotices.filter((notice) => !ids.includes(notice.id)),
      }));
    },
  };
};
export { undoInitialState } from './state';
