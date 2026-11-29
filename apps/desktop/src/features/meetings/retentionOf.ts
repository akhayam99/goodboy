import type { Meeting, MeetingId, MeetingTextFact } from '@goodboy/types';

export const DAY_MS = 86_400_000;
export const RETENTION_WARNING_DAYS = 7;
export const KEEP_FOREVER_AT = Number.MAX_SAFE_INTEGER;

type KeptParams = {
  readonly meeting: Meeting;
  readonly now: number;
};

export const isKeptOf = ({ meeting, now }: KeptParams): boolean =>
  meeting.keepUntil !== null && meeting.keepUntil > now;

type MeetingParams = {
  readonly meeting: Meeting;
};

export const isKeptForeverOf = ({ meeting }: MeetingParams): boolean =>
  meeting.keepUntil !== null && meeting.keepUntil >= KEEP_FOREVER_AT;

type ExpiryParams = {
  readonly fact: MeetingTextFact | null;
  readonly retentionDays: number;
};

export const expiryOf = ({ fact, retentionDays }: ExpiryParams): number | null => {
  if (fact === null || fact.segmentCount === 0 || fact.isLive) {
    return null;
  }
  return fact.textEndAt + retentionDays * DAY_MS;
};

export type MeetingWarning = Readonly<{
  meetingId: MeetingId;
  expiresAt: number;
}>;

export type SweepPlan = Readonly<{
  expired: ReadonlyArray<MeetingId>;
  warnings: ReadonlyArray<MeetingWarning>;
}>;

type PlanParams = {
  readonly meetings: ReadonlyArray<Meeting>;
  readonly facts: ReadonlyArray<MeetingTextFact>;
  readonly retentionDays: number;
  readonly now: number;
};

export const sweepPlanOf = ({ meetings, facts, retentionDays, now }: PlanParams): SweepPlan => {
  const factOf = new Map(facts.map((fact) => [fact.meetingId, fact]));
  const expired: Array<MeetingId> = [];
  const warnings: Array<MeetingWarning> = [];
  for (const meeting of meetings) {
    const expiresAt = expiryOf({ fact: factOf.get(meeting.id) ?? null, retentionDays });
    if (expiresAt === null || isKeptOf({ meeting, now })) {
      continue;
    }
    if (expiresAt <= now) {
      expired.push(meeting.id);
      continue;
    }
    if (expiresAt - now <= RETENTION_WARNING_DAYS * DAY_MS) {
      warnings.push({ meetingId: meeting.id, expiresAt });
    }
  }
  return { expired, warnings };
};

export const transcriptsLostOf = ({ meetings, facts, retentionDays, now }: PlanParams): number =>
  sweepPlanOf({ meetings, facts, retentionDays, now }).expired.length;
