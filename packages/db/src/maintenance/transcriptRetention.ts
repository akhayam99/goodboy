import { DATABASE_RETENTION } from './retention';

export const TRANSCRIPT_RETENTION_KEY = 'storage.deleteTranscriptsAfterDays';

export const TRANSCRIPT_RETENTION_NEVER = 'never';

export const TRANSCRIPT_RETENTION_DAYS = [
  DATABASE_RETENTION.turnEvents.maxAgeDays,
  180,
  365,
] as const satisfies ReadonlyArray<number>;

export const TRANSCRIPT_RETENTION_MAX_ROWS = DATABASE_RETENTION.turnEvents.maxRows;

export const TRANSCRIPT_RETENTION_KEEP_CLOSED_DAYS = DATABASE_RETENTION.turnEvents.keepClosedDays;

type Params = {
  readonly value: string | null;
};

export const transcriptRetentionDaysOf = ({ value }: Params): number | null => {
  if (value === null) {
    return DATABASE_RETENTION.turnEvents.maxAgeDays;
  }
  return TRANSCRIPT_RETENTION_DAYS.find((days) => String(days) === value) ?? null;
};
