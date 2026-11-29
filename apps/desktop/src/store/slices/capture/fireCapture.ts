import { fireReminder, readReminderEntry } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { captureWrites } from './captureWrites';
import { replaceCaptureEntry } from './replaceCaptureEntry';
import type { FireCaptureParams } from './types';

const NOT_WAITING = 'This line is done or gone.';

export const fireCapture = ({ set, get }: SliceDeps) => {
  return async ({
    workspaceId,
    entryId,
    firedAt,
  }: FireCaptureParams): Promise<CommitResult<number>> => {
    captureWrites.loads.cancel({ key: captureWrites.entriesKey({ workspaceId }) });
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't bring the reminder to Needs you",
      target: { workspaceId },
      step: async () => {
        const isFired = await fireReminder({
          db: tauriDatabase,
          workspaceId,
          reminderId: entryId,
          firedAt,
        });
        if (isFired) {
          return firedAt;
        }
        const stored = await readReminderEntry({
          db: tauriDatabase,
          workspaceId,
          reminderId: entryId,
        });
        if (stored === null || stored.doneAt !== null || stored.dueAt === null) {
          throw new Error(NOT_WAITING);
        }
        return stored.dueAt;
      },
      commit: () => undefined,
    });
    if (result.isOk) {
      replaceCaptureEntry({ set, workspaceId, entryId, patch: { dueAt: result.value } });
    }
    return result;
  };
};
