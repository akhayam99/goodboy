import type { ReminderEntry } from '@goodboy/types';
import { captureWhenOf } from '../../../features/capture/captureWhenOf';
import { nextRepeatAt } from '../../../features/capture/repeat/nextRepeatAt';
import type { RepeatState } from '../../../features/capture/repeat/repeatStateOf';
import type { CommitResult } from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { moveRepeat } from './moveRepeat';
import { reminderScheduleOf } from './reminderScheduleOf';

type Params = SliceDeps & {
  readonly entry: ReminderEntry;
  readonly state: RepeatState;
};

const NO_NEXT = 'No next date was found.';

export const finishRepeat = async ({
  set,
  get,
  entry,
  state,
}: Params): Promise<CommitResult<number>> => {
  const now = Date.now();
  const { rule, at } = state;
  const dueAt = nextRepeatAt({ rule, dueAt: entry.dueAt ?? at, after: Math.max(now, at) });
  if (dueAt === null) {
    return { isOk: false, error: new Error(NO_NEXT) };
  }
  const when = captureWhenOf({ at: dueAt, now, isInSentence: true });
  const result = await moveRepeat({
    set,
    get,
    entry,
    next: { ...reminderScheduleOf({ entry }), dueAt, snoozedUntil: null },
    title: at > now ? `Skipped. It comes back ${when}` : `Done. It comes back ${when}`,
  });
  return result.isOk ? { isOk: true, value: now } : result;
};
