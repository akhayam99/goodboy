import { replaceReminderSchedule, type ReminderSchedule } from '@goodboy/db';
import type { ReminderEntry } from '@goodboy/types';
import { captureWhenOf } from '../../../features/capture/captureWhenOf';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { CAPTURE_CHANGED } from './CAPTURE_CHANGED';
import { captureNoticeOf } from './captureNoticeOf';
import { captureWrites } from './captureWrites';
import { replaceCaptureEntry } from './replaceCaptureEntry';
import type { ScheduleCaptureParams } from './types';

const GONE = 'This note is done or gone.';

type EntryParams = {
  readonly entry: ReminderEntry;
};

const scheduleOf = ({ entry }: EntryParams): ReminderSchedule => ({
  kind: entry.kind,
  trigger: entry.trigger,
  dueAt: entry.dueAt,
  snoozedUntil: entry.snoozedUntil,
});

export const scheduleCapture = ({ set, get }: SliceDeps) => {
  return ({
    workspaceId,
    entryId,
    dueAt,
  }: ScheduleCaptureParams): Promise<CommitResult<number | null>> => {
    const entry = get().captureEntries.find(
      (candidate) => candidate.id === entryId && candidate.workspaceId === workspaceId,
    );
    const next: ReminderSchedule =
      dueAt === null
        ? { kind: 'todo', trigger: 'none', dueAt: null, snoozedUntil: null }
        : { kind: 'reminder', trigger: 'time', dueAt, snoozedUntil: null };
    captureWrites.loads.cancel({ key: captureWrites.entriesKey({ workspaceId }) });
    return commitAfterConfirm({
      get,
      failureTitle: "Couldn't change the reminder",
      target: { workspaceId },
      step: async () => {
        const isChanged =
          entry !== undefined &&
          (await replaceReminderSchedule({
            db: tauriDatabase,
            workspaceId,
            reminderId: entryId,
            updatedAt: Date.now(),
            expected: scheduleOf({ entry }),
            next,
          }));
        if (!isChanged) {
          throw new Error(GONE);
        }
        return dueAt;
      },
      commit: () => {
        if (entry === undefined) {
          return;
        }
        const before = scheduleOf({ entry });
        replaceCaptureEntry({ set, workspaceId, entryId, patch: next });
        get().undoable({
          ...captureNoticeOf({
            title:
              dueAt === null
                ? 'No reminder. The note stays'
                : `Reminds you ${captureWhenOf({ at: dueAt, now: Date.now(), isInSentence: true })}`,
            text: entry.text,
          }),
          conflictMessage: CAPTURE_CHANGED,
          undo: async () => {
            const isRestored = await replaceReminderSchedule({
              db: tauriDatabase,
              workspaceId,
              reminderId: entryId,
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
      },
    });
  };
};
