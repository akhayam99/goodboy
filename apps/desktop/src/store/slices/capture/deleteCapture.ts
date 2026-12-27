import { deleteReminder, insertReminderEntry } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { captureWrites } from './captureWrites';
import { CAPTURE_CHANGED } from './CAPTURE_CHANGED';
import { captureNoticeOf } from './captureNoticeOf';
import { putCaptureEntry, removeCaptureEntry } from './replaceCaptureEntry';
import type { CaptureEntryParams } from './types';

const GONE = 'This line is gone.';

export const deleteCapture = ({ set, get }: SliceDeps) => {
  return ({ workspaceId, entryId }: CaptureEntryParams): Promise<CommitResult<boolean>> => {
    const before = get().captureEntries.find(
      (entry) => entry.id === entryId && entry.workspaceId === workspaceId,
    );
    captureWrites.loads.cancel({ key: captureWrites.entriesKey({ workspaceId }) });
    return commitAfterConfirm({
      get,
      failureTitle: "Couldn't delete the line",
      target: { workspaceId },
      step: async () => {
        const isDeleted = await deleteReminder({
          db: tauriDatabase,
          workspaceId,
          reminderId: entryId,
        });
        if (!isDeleted) {
          throw new Error(GONE);
        }
        return true;
      },
      commit: () => {
        removeCaptureEntry({ set, workspaceId, entryId });
        if (before === undefined) {
          return;
        }
        get().undoable({
          ...captureNoticeOf({ title: 'Deleted', text: before.text }),
          conflictMessage: CAPTURE_CHANGED,
          undo: async () => {
            await insertReminderEntry({ db: tauriDatabase, entry: before });
            putCaptureEntry({ set, entry: before });
            return true;
          },
        });
      },
    });
  };
};
