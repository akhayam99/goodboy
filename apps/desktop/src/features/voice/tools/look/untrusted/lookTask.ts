import { cutText } from '@goodboy/core/voice';
import type { WorkspaceId } from '@goodboy/types';
import { countNoun } from '../../../../../shared/utils/countNoun';
import { maskKnownSecrets } from '../../../../../shared/utils/maskKnownSecrets';
import { formatAge } from '../../../../../shared/utils/time/formatAge';
import type { AppStore } from '../../../../../store/store';
import { INBOX_SOURCE_NAME } from '../../../../inbox/inboxSourceName';
import { knownRecordOf } from '../../../../inbox/knownRecordOf';
import { recordBodyOf } from '../../../tasks/recordBodyOf';
import { recordPersonOf } from '../../../tasks/recordPersonOf';
import { taskTextOf } from '../../../tasks/taskTextOf';
import { TRACKER_FAILURE_TEXT } from '../../../tasks/TRACKER_FAILURE_TEXT';
import { headReadOf } from './headReadOf';
import { notAvailableOf } from './notAvailableOf';
import type { UntrustedRead } from './untrustedRead';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId | null;
  readonly recordKey: string;
  readonly now: number;
};

export type TaskOpened = UntrustedRead & {
  readonly id?: string;
  readonly title?: string;
  readonly tracker?: string;
  readonly state?: string;
  readonly age?: string;
  readonly person?: string;
  readonly often?: string;
  readonly place?: string;
  readonly stack?: ReadonlyArray<string>;
  readonly comments?: ReadonlyArray<string>;
  readonly olderLeftOut?: number;
  readonly notRead?: string;
};

const SOURCE = 'a task';
const MAX_MASKED = 20_000;
const MAX_TEXT = 900;
const MAX_LINE = 120;
const MAX_FRAME = 100;
const MAX_COMMENT = 200;
const MAX_WHO = 30;
const COMMENTS = 3;
const GONE = "That task isn't available anymore. Search it again.";

export const lookTask = ({ state, workspaceId, recordKey, now }: Params): TaskOpened => {
  const record = workspaceId === null ? null : knownRecordOf({ state, workspaceId, recordKey });
  if (record === null || workspaceId === null) {
    return notAvailableOf({ source: SOURCE, reason: GONE });
  }
  const read = state.taskFinds[workspaceId]?.reads[recordKey];
  const body = headReadOf({
    text: maskKnownSecrets({ text: recordBodyOf({ record }).slice(0, MAX_MASKED) }),
    maxChars: MAX_TEXT,
  });
  const error = record.payload.provider === 'sentry' ? record.payload.issue : null;
  const person = recordPersonOf({ record });
  const newest = [...(read?.comments ?? [])].sort((a, b) => a.at.localeCompare(b.at));
  const comments = newest.slice(-COMMENTS).map(({ who, text, at }) => {
    const name = taskTextOf({ text: who === '' ? 'Someone' : who, max: MAX_WHO });
    return `${name}, ${formatAge({ from: at, now })}: ${taskTextOf({ text, max: MAX_COMMENT })}`;
  });
  const often = [
    ...(error?.count == null || error.count === '' ? [] : [`${error.count} times`]),
    ...(error?.userCount == null
      ? []
      : [countNoun({ count: error.userCount, one: 'person', many: 'people' })]),
    ...(error?.firstSeen == null ? [] : [`first ${formatAge({ from: error.firstSeen, now })}`]),
  ];
  const notRead =
    read === undefined
      ? "it didn't answer in time"
      : read.failure === null
        ? null
        : TRACKER_FAILURE_TEXT[read.failure];
  return {
    text: body.text,
    source: SOURCE,
    isTruncated: body.isTruncated,
    concluded: `${INBOX_SOURCE_NAME[record.provider]} ${record.identifier}`,
    id: cutText({ text: record.identifier, max: MAX_LINE }),
    title: taskTextOf({ text: record.title, max: MAX_LINE }),
    tracker: INBOX_SOURCE_NAME[record.provider],
    state: taskTextOf({ text: record.stateLabel, max: MAX_LINE }),
    age: formatAge({ from: record.updatedAt === '' ? null : record.updatedAt, now }),
    ...(person !== null && { person: taskTextOf({ text: person, max: MAX_LINE }) }),
    ...(often.length > 0 && { often: often.join(', ') }),
    ...(error?.culprit != null &&
      error.culprit !== '' && { place: taskTextOf({ text: error.culprit, max: MAX_LINE }) }),
    ...(read !== undefined &&
      read.stack.length > 0 && {
        stack: read.stack.map((frame) => taskTextOf({ text: frame, max: MAX_FRAME })),
      }),
    ...(comments.length > 0 && { comments }),
    ...(newest.length > comments.length && { olderLeftOut: newest.length - comments.length }),
    ...(notRead !== null && {
      notRead: `${error === null ? 'The comments' : 'The stack'}: ${notRead}`,
    }),
  };
};
