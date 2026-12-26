import { restoreReminderSnoozes, snoozeReminders, type EarlierSnooze } from '@goodboy/db';
import { captureDoneSinceOf } from '../../../features/capture/captureDoneSinceOf';
import { captureWhenOf } from '../../../features/capture/captureWhenOf';
import { tauriDatabase } from '../../../shared/lib/db';
import { countNoun } from '../../../shared/utils/countNoun';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { CAPTURE_CHANGED } from './CAPTURE_CHANGED';
import { captureWrites } from './captureWrites';
import { replaceCaptureEntries } from './replaceCaptureEntry';
import type { SnoozeCapturesParams } from './types';

type MovedNotes = {
  readonly moved: number;
};

const NONE_OPEN = 'These notes are done or gone.';

export const snoozeCaptures = ({ set, get }: SliceDeps) => {
  return ({
    workspaceId,
    entryIds,
    snoozedUntil,
  }: SnoozeCapturesParams): Promise<CommitResult<MovedNotes>> => {
    const earlier: ReadonlyArray<EarlierSnooze> = get()
      .captureEntries.filter(
        (entry) =>
          entry.workspaceId === workspaceId && entry.doneAt === null && entryIds.includes(entry.id),
      )
      .map((entry) => ({ reminderId: entry.id, snoozedUntil: entry.snoozedUntil }));
    captureWrites.loads.cancel({ key: captureWrites.entriesKey({ workspaceId }) });
    return commitAfterConfirm({
      get,
      failureTitle: "Couldn't move the reminders",
      target: { workspaceId },
      step: async () => {
        const moved = await snoozeReminders({
          db: tauriDatabase,
          workspaceId,
          updatedAt: Date.now(),
          reminderIds: earlier.map((line) => line.reminderId),
          snoozedUntil,
        });
        if (moved === 0) {
          throw new Error(NONE_OPEN);
        }
        return { moved };
      },
      commit: ({ moved }) => {
        replaceCaptureEntries({
          set,
          workspaceId,
          patches: new Map(earlier.map((line) => [line.reminderId, { snoozedUntil }])),
        });
        if (moved < earlier.length) {
          void get().loadCaptureEntries({
            workspaceId,
            doneSince: captureDoneSinceOf({ now: Date.now() }),
          });
        }
        const when = captureWhenOf({ at: snoozedUntil, now: Date.now(), isInSentence: true });
        get().undoable({
          title: moved === 1 ? `It reminds you ${when}` : `They remind you ${when}`,
          message: countNoun({ count: moved, one: 'reminder' }),
          conflictMessage: CAPTURE_CHANGED,
          undo: async () => {
            const restored = await restoreReminderSnoozes({
              db: tauriDatabase,
              workspaceId,
              updatedAt: Date.now(),
              snoozedUntil,
              earlier,
            });
            replaceCaptureEntries({
              set,
              workspaceId,
              patches: new Map(
                earlier.map((line) => [line.reminderId, { snoozedUntil: line.snoozedUntil }]),
              ),
            });
            await get().loadCaptureEntries({
              workspaceId,
              doneSince: captureDoneSinceOf({ now: Date.now() }),
            });
            return restored;
          },
        });
      },
    });
  };
};
