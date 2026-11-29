import { DEFAULT_MEETING_RETENTION_DAYS } from '@goodboy/types';

export const SETTING_MEETINGS_RETENTION_DAYS = 'meetings.retentionDays';

export const RETENTION_DAY_CHOICES = [30, 90, 180, 365] as const;

type Params = {
  readonly value: string | undefined | null;
};

export const retentionDaysOf = ({ value }: Params): number => {
  if (value === undefined || value === null) {
    return DEFAULT_MEETING_RETENTION_DAYS;
  }
  const days = Number.parseInt(value, 10);
  return Number.isInteger(days) && days > 0 ? days : DEFAULT_MEETING_RETENTION_DAYS;
};
