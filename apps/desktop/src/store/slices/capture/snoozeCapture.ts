import { snoozeReminder } from '@goodboy/db';
import { captureWhenOf } from '../../../features/capture/captureWhenOf';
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
import type { SnoozeCaptureParams } from './types';

const NOT_OPEN = 'This line is done or gone.';

export const snoozeCapture = ({ set, get }: SliceDeps) => {
  return ({
    workspaceId,
    entryId,
    snoozedUntil,
  }: SnoozeCaptureParams): Promise<CommitResult<number>> => {
    const before = get().captureEntries.find(
      (entry) => entry.id === entryId && entry.workspaceId === workspaceId,
    );
    const previous = before?.snoozedUntil ?? null;
    captureWrites.loads.cancel({ key: captureWrites.entriesKey({ workspaceId }) });
    return commitAfterConfirm({
      get,
      failureTitle: "Couldn't snooze the line",
      target: { workspaceId },
      step: async () => {
        const isSnoozed = await snoozeReminder({
          db: tauriDatabase,
          workspaceId,
          reminderId: entryId,
          snoozedUntil,
        });
        if (!isSnoozed) {
          throw new Error(NOT_OPEN);
        }
        return snoozedUntil;
      },
      commit: () => {
        replaceCaptureEntry({ set, workspaceId, entryId, patch: { snoozedUntil } });
        get().undoable({
          ...captureNoticeOf({
            title: `Reminds you ${captureWhenOf({ at: snoozedUntil, now: Date.now(), isInSentence: true })}`,
            text: before?.text ?? '',
          }),
          conflictMessage: CAPTURE_CHANGED,
          undo: async () => {
            const isRestored = await snoozeReminder({
              db: tauriDatabase,
              workspaceId,
              reminderId: entryId,
              snoozedUntil: previous,
            });
            if (isRestored) {
              replaceCaptureEntry({
                set,
                workspaceId,
                entryId,
                patch: { snoozedUntil: previous },
              });
            }
            return isRestored;
          },
        });
      },
    });
  };
};
