import { deleteReminder, insertReminderEntry } from '@goodboy/db';
import { ensureMeeting } from '@goodboy/db/meetings';
import { brandId, type MeetingId, type ReminderEntry, type ReminderId } from '@goodboy/types';
import { captureSavedMessageOf } from '../../../features/capture/captureSavedMessageOf';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { captureWrites } from './captureWrites';
import { putCaptureEntry, removeCaptureEntry } from './replaceCaptureEntry';
import type { AddCaptureEntryParams } from './types';

const EMPTY_TEXT = 'Write something to save.';

export const addCaptureEntry = ({ set, get }: SliceDeps) => {
  return async ({
    workspaceId,
    kind,
    text,
    trigger,
    dueAt,
    target,
    meeting,
    repoPath,
    isUndoable,
  }: AddCaptureEntryParams): Promise<CommitResult<ReminderEntry>> => {
    const trimmed = text.trim();
    if (trimmed === '') {
      return { isOk: false, error: new Error(EMPTY_TEXT) };
    }
    const createdAt = Date.now();
    const draft: ReminderEntry = {
      id: brandId<ReminderId>({ value: crypto.randomUUID() }),
      workspaceId,
      kind,
      text: trimmed,
      body: '',
      trigger,
      dueAt,
      offsetMs: meeting === null ? null : Math.max(0, createdAt - meeting.startAt),
      target,
      meetingId: null,
      repoPath,
      snoozedUntil: null,
      doneAt: null,
      createdAt,
    };
    captureWrites.loads.cancel({ key: captureWrites.entriesKey({ workspaceId }) });
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't save the line",
      target: { workspaceId },
      step: async () => {
        if (meeting === null) {
          await insertReminderEntry({ db: tauriDatabase, entry: draft });
          return draft;
        }
        const stored = await ensureMeeting({
          db: tauriDatabase,
          meeting: {
            id: brandId<MeetingId>({ value: crypto.randomUUID() }),
            sourceId: meeting.sourceId,
            eventUid: meeting.eventUid,
            occurrenceDate: meeting.occurrenceDate,
            titleSnapshot: meeting.title,
            startAt: meeting.startAt,
            endAt: meeting.endAt,
            createdAt,
            updatedAt: createdAt,
          },
        });
        const entry: ReminderEntry = { ...draft, meetingId: stored.id };
        await insertReminderEntry({ db: tauriDatabase, entry });
        return entry;
      },
      commit: () => undefined,
    });
    if (!result.isOk) {
      return result;
    }
    const entry = result.value;
    putCaptureEntry({ set, entry });
    if (isUndoable) {
      const saved = captureSavedMessageOf({ entry, now: createdAt });
      get().undoable({
        title: saved.title,
        message: saved.message,
        conflictMessage: 'This line changed. Nothing changed.',
        undo: async () => {
          const isRemoved = await deleteReminder({
            db: tauriDatabase,
            workspaceId,
            reminderId: entry.id,
          });
          if (isRemoved) {
            captureWrites.loads.cancel({ key: captureWrites.entriesKey({ workspaceId }) });
            removeCaptureEntry({ set, workspaceId, entryId: entry.id });
          }
          return isRemoved;
        },
      });
    }
    return result;
  };
};
