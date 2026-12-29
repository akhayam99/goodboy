import { cutText, type HandleTable } from '@goodboy/core/voice';
import { formatAge } from '../../../../../shared/utils/time/formatAge';
import type { ResolvedValue } from '../../../../commands/resolvedArgs';
import { INBOX_SOURCE_NAME } from '../../../../inbox/inboxSourceName';
import { recordSessionId } from '../../../../inbox/recordSessionId';
import type { InboxRecord } from '../../../../inbox/types';
import { taskTextOf } from '../../../tasks/taskTextOf';

type Params = {
  readonly record: InboxRecord;
  readonly handles: HandleTable<ResolvedValue>;
  readonly now: number;
};

export type TaskLine = {
  readonly task: string;
  readonly id: string;
  readonly title: string;
  readonly tracker: string;
  readonly state: string;
  readonly age: string;
  readonly place?: string;
  readonly times?: string;
  readonly hasSession?: boolean;
};

const MAX_ID = 40;
const MAX_TITLE = 80;
const MAX_PLACE = 60;
const MAX_STATE = 24;

export const taskLineOf = ({ record, handles, now }: Params): TaskLine => {
  const error = record.payload.provider === 'sentry' ? record.payload.issue : null;
  return {
    task: handles.handleOf({ kind: 'record', value: record.key }),
    id: cutText({ text: record.identifier, max: MAX_ID }),
    title: taskTextOf({ text: record.title, max: MAX_TITLE }),
    tracker: INBOX_SOURCE_NAME[record.provider],
    state: taskTextOf({ text: record.stateLabel, max: MAX_STATE }),
    age: formatAge({ from: record.updatedAt === '' ? null : record.updatedAt, now }),
    ...(error?.culprit != null &&
      error.culprit !== '' && { place: taskTextOf({ text: error.culprit, max: MAX_PLACE }) }),
    ...(error?.count != null && error.count !== '' && { times: error.count }),
    ...(recordSessionId({ record }) !== null && { hasSession: true }),
  };
};
