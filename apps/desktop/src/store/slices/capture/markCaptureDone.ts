import { markReminderDone, readReminderEntry, reopenReminder } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { captureWrites } from './captureWrites';
import { replaceCaptureEntry } from './replaceCaptureEntry';
import type { CaptureEntryParams } from './types';

const GONE = 'This line is gone.';

export const markCaptureDone = ({ set, get }: SliceDeps) => {
  return async ({ workspaceId, entryId }: CaptureEntryParams): Promise<CommitResult<number>> => {
    captureWrites.loads.cancel({ key: captureWrites.entriesKey({ workspaceId }) });
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't mark the line done",
      target: { workspaceId },
      step: async () => {
        const doneAt = Date.now();
        const isMarked = await markReminderDone({
          db: tauriDatabase,
          workspaceId,
          reminderId: entryId,
          doneAt,
        });
        if (isMarked) {
          return doneAt;
        }
        const stored = await readReminderEntry({
          db: tauriDatabase,
          workspaceId,
          reminderId: entryId,
        });
        if (stored?.doneAt == null) {
          throw new Error(GONE);
        }
        return stored.doneAt;
      },
      commit: () => undefined,
    });
    if (!result.isOk) {
      return result;
    }
    const doneAt = result.value;
    replaceCaptureEntry({ set, workspaceId, entryId, patch: { doneAt } });
    get().undoable({
      isSilent: true,
      message: 'Marked done',
      conflictMessage: 'This line changed. Nothing changed.',
      undo: async () => {
        const isReopened = await reopenReminder({
          db: tauriDatabase,
          workspaceId,
          reminderId: entryId,
          doneAt,
        });
        if (isReopened) {
          captureWrites.loads.cancel({ key: captureWrites.entriesKey({ workspaceId }) });
          replaceCaptureEntry({ set, workspaceId, entryId, patch: { doneAt: null } });
        }
        return isReopened;
      },
    });
    return result;
  };
};
