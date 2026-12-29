import { instantOf } from '../../shared/utils/compareIsoDesc';
import { isForMeRecord } from './isForMeRecord';
import { recordSessionId } from './recordSessionId';
import { taskStepOf } from './taskStepOf';
import type { InboxRecord } from './types';

export const OLD_TASK_DAYS = 60;

const DAY_MS = 86_400_000;

type RecordParams = {
  readonly record: InboxRecord;
};

type Params = RecordParams & {
  readonly now: number;
};

const isMyWork = ({ record }: RecordParams): boolean => {
  if (!isForMeRecord({ record, isStarred: false })) {
    return false;
  }
  const step = taskStepOf({ record });
  if (step === 'done') {
    return false;
  }
  return step !== 'to-do' || recordSessionId({ record }) !== null;
};

export const isOldTask = ({ record, now }: Params): boolean => {
  const changedAt = instantOf({ iso: record.updatedAt });
  if (changedAt === 0 || now - changedAt <= OLD_TASK_DAYS * DAY_MS) {
    return false;
  }
  return !isMyWork({ record });
};
