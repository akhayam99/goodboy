import { readReminderEntry, replaceReminderSchedule, type ReminderSchedule } from '@goodboy/db';
import type { ReminderEntry } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { CAPTURE_CHANGED } from './CAPTURE_CHANGED';
import { captureNoticeOf } from './captureNoticeOf';
import { captureWrites } from './captureWrites';
import { reminderScheduleOf } from './reminderScheduleOf';
import { putCaptureEntry, replaceCaptureEntry } from './replaceCaptureEntry';

type Params = SliceDeps & {
  readonly entry: ReminderEntry;
  readonly next: ReminderSchedule;
  readonly title: string;
};

const GONE = 'This note is done or gone.';

export const moveRepeat = async ({
  set,
  get,
  entry,
  next,
  title,
}: Params): Promise<CommitResult<ReminderEntry | null>> => {
  const { workspaceId, id: entryId } = entry;
  const target = { db: tauriDatabase, workspaceId, reminderId: entryId };
  const before = reminderScheduleOf({ entry });
  captureWrites.loads.cancel({ key: captureWrites.entriesKey({ workspaceId }) });
  const result = await commitAfterConfirm<ReminderEntry | null>({
    get,
    failureTitle: "Couldn't change the reminder",
    target: { workspaceId },
    step: async () => {
      const updatedAt = Date.now();
      if (await replaceReminderSchedule({ ...target, updatedAt, expected: before, next })) {
        return null;
      }
      const stored = await readReminderEntry(target);
      if (stored === null || stored.doneAt !== null) {
        throw new Error(GONE);
      }
      return stored;
    },
    commit: () => undefined,
  });
  if (!result.isOk) {
    return result;
  }
  if (result.value !== null) {
    putCaptureEntry({ set, entry: result.value });
    return result;
  }
  replaceCaptureEntry({ set, workspaceId, entryId, patch: next });
  get().undoable({
    ...captureNoticeOf({ title, text: entry.text }),
    conflictMessage: CAPTURE_CHANGED,
    undo: async () => {
      const isRestored = await replaceReminderSchedule({
        ...target,
        updatedAt: Date.now(),
        expected: next,
        next: before,
      });
      if (isRestored) {
        replaceCaptureEntry({ set, workspaceId, entryId, patch: before });
      }
      return isRestored;
    },
  });
  return result;
};
