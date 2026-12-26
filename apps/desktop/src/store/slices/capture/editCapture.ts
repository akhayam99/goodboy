import { editReminderText } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { captureWrites } from './captureWrites';
import { replaceCaptureEntry } from './replaceCaptureEntry';
import type { EditCaptureParams } from './types';

const EMPTY_TEXT = 'Write something to save.';
const GONE = 'This line is gone.';

export const editCapture = ({ set, get }: SliceDeps) => {
  return ({
    workspaceId,
    entryId,
    text,
    dueAt,
  }: EditCaptureParams): Promise<CommitResult<string>> => {
    const trimmed = text.trim();
    if (trimmed === '') {
      return Promise.resolve({ isOk: false, error: new Error(EMPTY_TEXT) });
    }
    const before = get().captureEntries.find(
      (entry) => entry.id === entryId && entry.workspaceId === workspaceId,
    );
    const isMoved = dueAt !== undefined;
    const moved = isMoved
      ? ({ kind: 'reminder', trigger: 'time', dueAt, snoozedUntil: null } as const)
      : null;
    captureWrites.loads.cancel({ key: captureWrites.entriesKey({ workspaceId }) });
    return commitAfterConfirm({
      get,
      failureTitle: "Couldn't edit the line",
      target: { workspaceId },
      step: async () => {
        const isEdited = await editReminderText({
          db: tauriDatabase,
          workspaceId,
          reminderId: entryId,
          text: trimmed,
          body: before?.body ?? '',
          ...(moved !== null && { schedule: moved }),
          updatedAt: Date.now(),
        });
        if (!isEdited) {
          throw new Error(GONE);
        }
        return trimmed;
      },
      commit: () => {
        replaceCaptureEntry({ set, workspaceId, entryId, patch: { text: trimmed, ...moved } });
        if (before === undefined) {
          return;
        }
        const earlier = {
          kind: before.kind,
          trigger: before.trigger,
          dueAt: before.dueAt,
          snoozedUntil: before.snoozedUntil,
        };
        get().undoable({
          isSilent: true,
          message: 'Line edited',
          conflictMessage: 'This line changed. Nothing changed.',
          undo: async () => {
            const isRestored = await editReminderText({
              db: tauriDatabase,
              workspaceId,
              reminderId: entryId,
              text: before.text,
              body: before.body,
              ...(isMoved && { schedule: earlier }),
              updatedAt: Date.now(),
            });
            if (isRestored) {
              replaceCaptureEntry({
                set,
                workspaceId,
                entryId,
                patch: {
                  text: before.text,
                  body: before.body,
                  ...(isMoved && earlier),
                },
              });
            }
            return isRestored;
          },
        });
      },
    });
  };
};
