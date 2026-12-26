import { captureWhenOf } from '../../../features/capture/captureWhenOf';
import { repeatStateOf } from '../../../features/capture/repeat/repeatStateOf';
import type { CommitResult } from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { moveRepeat } from './moveRepeat';
import { reminderScheduleOf } from './reminderScheduleOf';
import type { CaptureEntryParams } from './types';

const NOT_REPEATED = 'This note does not repeat.';

export const stopCaptureRepeat = ({ set, get }: SliceDeps) => {
  return async ({ workspaceId, entryId }: CaptureEntryParams): Promise<CommitResult<true>> => {
    const now = Date.now();
    const entry = get().captureEntries.find(
      (candidate) => candidate.id === entryId && candidate.workspaceId === workspaceId,
    );
    if (entry === undefined || entry.repeatRule === null) {
      return { isOk: false, error: new Error(NOT_REPEATED) };
    }
    const dueAt = repeatStateOf({ entry, now })?.at ?? entry.dueAt;
    const last =
      dueAt === null || dueAt <= now
        ? ''
        : `. One last time ${captureWhenOf({ at: dueAt, now, isInSentence: true })}`;
    const result = await moveRepeat({
      set,
      get,
      entry,
      next: { ...reminderScheduleOf({ entry }), dueAt, repeatRule: null },
      title: `Stopped repeating${last}`,
    });
    return result.isOk ? { isOk: true, value: true } : result;
  };
};
