import { snoozeReminder } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { captureWrites } from './captureWrites';
import { replaceCaptureEntry } from './replaceCaptureEntry';
import type { SnoozeCaptureParams } from './types';

const NOT_OPEN = 'This line is done or gone.';
const NOT_SNOOZED = 0;

export const snoozeCapture = ({ set, get }: SliceDeps) => {
  return ({
    workspaceId,
    entryId,
    snoozedUntil,
  }: SnoozeCaptureParams): Promise<CommitResult<number>> => {
    const previous =
      get().captureEntries.find(
        (entry) => entry.id === entryId && entry.workspaceId === workspaceId,
      )?.snoozedUntil ?? null;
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
          isSilent: true,
          message: 'Snoozed',
          conflictMessage: 'This line changed. Nothing changed.',
          undo: async () => {
            const restored = previous ?? NOT_SNOOZED;
            const isRestored = await snoozeReminder({
              db: tauriDatabase,
              workspaceId,
              reminderId: entryId,
              snoozedUntil: restored,
            });
            if (isRestored) {
              captureWrites.loads.cancel({ key: captureWrites.entriesKey({ workspaceId }) });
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
