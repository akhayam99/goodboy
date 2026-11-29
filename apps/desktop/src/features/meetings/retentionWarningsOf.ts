import { retentionLineOf } from './copy/retentionLineOf';
import type { MeetingWarning } from './retentionOf';

export const SETTING_MEETINGS_RETENTION_WARNED = 'meetings.retentionWarned';

type WarningParams = {
  readonly warning: MeetingWarning;
};

export const warningKeyOf = ({ warning }: WarningParams): string =>
  `meeting-transcript-expiring:${warning.meetingId}:${warning.expiresAt}`;

type StoredParams = {
  readonly value: string | undefined;
};

export const warnedKeysOf = ({ value }: StoredParams): ReadonlyArray<string> =>
  value === undefined || value === '' ? [] : value.split('\n');

type KeysParams = {
  readonly keys: ReadonlyArray<string>;
};

export const warnedValueOf = ({ keys }: KeysParams): string => keys.join('\n');

type DiffParams = {
  readonly warnings: ReadonlyArray<MeetingWarning>;
  readonly warned: ReadonlyArray<string>;
};

export const freshWarningsOf = ({ warnings, warned }: DiffParams): ReadonlyArray<MeetingWarning> =>
  warnings.filter((warning) => !warned.includes(warningKeyOf({ warning })));

export const settledKeysOf = ({ warnings, warned }: DiffParams): ReadonlyArray<string> => {
  const current = new Set(warnings.map((warning) => warningKeyOf({ warning })));
  return warned.filter((key) => !current.has(key));
};

type NoticeParams = {
  readonly meetingTitle: string;
  readonly deletedOn: string;
};

export type RetentionNotice = Readonly<{
  title: string;
  body: string;
}>;

export const retentionNoticeOf = ({ meetingTitle, deletedOn }: NoticeParams): RetentionNotice => ({
  title: `${meetingTitle}: transcript goes within a week`,
  body: `${retentionLineOf({ deletedOn })}. Turn on Keep this transcript on the meeting to save it.`,
});
