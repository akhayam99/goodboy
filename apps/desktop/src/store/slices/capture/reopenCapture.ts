import { markReminderDone, reopenReminder } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { captureWrites } from './captureWrites';
import { CAPTURE_CHANGED } from './CAPTURE_CHANGED';
import { captureNoticeOf } from './captureNoticeOf';
import { replaceCaptureEntry } from './replaceCaptureEntry';
import type { CaptureEntryParams } from './types';

const NOT_DONE = 'This note is open already, or gone.';

export const reopenCapture = ({ set, get }: SliceDeps) => {
  return ({ workspaceId, entryId }: CaptureEntryParams): Promise<CommitResult<boolean>> => {
    const before = get().captureEntries.find(
      (entry) => entry.id === entryId && entry.workspaceId === workspaceId,
    );
    const doneAt = before?.doneAt ?? null;
    captureWrites.loads.cancel({ key: captureWrites.entriesKey({ workspaceId }) });
    return commitAfterConfirm({
      get,
      failureTitle: "Couldn't open the note again",
      target: { workspaceId },
      step: async () => {
        const target = { db: tauriDatabase, workspaceId, reminderId: entryId };
        if (doneAt === null || !(await reopenReminder({ ...target, doneAt }))) {
          throw new Error(NOT_DONE);
        }
        return true;
      },
      commit: () => {
        replaceCaptureEntry({ set, workspaceId, entryId, patch: { doneAt: null } });
        get().undoable({
          ...captureNoticeOf({ title: 'Open again', text: before?.text ?? '' }),
          conflictMessage: CAPTURE_CHANGED,
          undo: async () => {
            const at = doneAt ?? Date.now();
            const isMarked = await markReminderDone({
              db: tauriDatabase,
              workspaceId,
              reminderId: entryId,
              doneAt: at,
            });
            if (isMarked) {
              replaceCaptureEntry({ set, workspaceId, entryId, patch: { doneAt: at } });
            }
            return isMarked;
          },
        });
      },
    });
  };
};
