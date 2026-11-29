import { brandId, type Meeting, type MeetingId, type MeetingTextFact } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import {
  DAY_MS,
  KEEP_FOREVER_AT,
  expiryOf,
  isKeptForeverOf,
  isKeptOf,
  sweepPlanOf,
  transcriptsLostOf,
} from './retentionOf';

const NOW = 200 * DAY_MS;

const idOf = (value: string): MeetingId => brandId<MeetingId>({ value });

type MeetingParams = {
  readonly id: string;
  readonly keepUntil?: number | null;
};

const meetingOf = ({ id, keepUntil = null }: MeetingParams): Meeting => ({
  id: idOf(id),
  sourceId: null,
  eventUid: `${id}@northwind.example`,
  occurrenceDate: 0,
  titleSnapshot: 'Harborline weekly sync',
  startAt: 0,
  endAt: 1,
  canAskRead: false,
  keepUntil,
  createdAt: 0,
  updatedAt: 0,
});

type FactParams = {
  readonly id: string;
  readonly endedDaysAgo: number;
  readonly isLive?: boolean;
  readonly segmentCount?: number;
};

const factOf = ({
  id,
  endedDaysAgo,
  isLive = false,
  segmentCount = 4,
}: FactParams): MeetingTextFact => ({
  meetingId: idOf(id),
  segmentCount,
  spanMs: 60_000,
  textEndAt: NOW - endedDaysAgo * DAY_MS,
  isLive,
});

describe('retention', () => {
  it('expires a transcript the retention days after its text ended', () => {
    const fact = factOf({ id: 'a', endedDaysAgo: 0 });

    expect(expiryOf({ fact, retentionDays: 90 })).toBe(NOW + 90 * DAY_MS);
  });

  it('never expires a meeting with no text or a capture still running', () => {
    expect(expiryOf({ fact: null, retentionDays: 90 })).toBeNull();
    const empty = factOf({ id: 'a', endedDaysAgo: 400, segmentCount: 0 });
    expect(expiryOf({ fact: empty, retentionDays: 90 })).toBeNull();
    const live = factOf({ id: 'a', endedDaysAgo: 400, isLive: true });
    expect(expiryOf({ fact: live, retentionDays: 90 })).toBeNull();
  });

  it('sweeps what is past its date and warns a week before', () => {
    const meetings = [
      meetingOf({ id: 'old' }),
      meetingOf({ id: 'soon' }),
      meetingOf({ id: 'fresh' }),
    ];
    const facts = [
      factOf({ id: 'old', endedDaysAgo: 91 }),
      factOf({ id: 'soon', endedDaysAgo: 85 }),
      factOf({ id: 'fresh', endedDaysAgo: 10 }),
    ];

    const plan = sweepPlanOf({ meetings, facts, retentionDays: 90, now: NOW });

    expect(plan.expired).toEqual([idOf('old')]);
    expect(plan.warnings).toEqual([{ meetingId: idOf('soon'), expiresAt: NOW + 5 * DAY_MS }]);
  });

  it('spares a transcript the person chose to keep, forever or until a date', () => {
    const forever = meetingOf({ id: 'forever', keepUntil: KEEP_FOREVER_AT });
    const dated = meetingOf({ id: 'dated', keepUntil: NOW + DAY_MS });
    const lapsed = meetingOf({ id: 'lapsed', keepUntil: NOW - DAY_MS });
    const facts = ['forever', 'dated', 'lapsed'].map((id) => factOf({ id, endedDaysAgo: 200 }));

    const plan = sweepPlanOf({
      meetings: [forever, dated, lapsed],
      facts,
      retentionDays: 90,
      now: NOW,
    });

    expect(plan.expired).toEqual([idOf('lapsed')]);
    expect(isKeptOf({ meeting: forever, now: NOW })).toBe(true);
    expect(isKeptForeverOf({ meeting: forever })).toBe(true);
    expect(isKeptForeverOf({ meeting: dated })).toBe(false);
  });

  it('counts what a lower retention would remove before it applies', () => {
    const meetings = [meetingOf({ id: 'a' }), meetingOf({ id: 'b' })];
    const facts = [factOf({ id: 'a', endedDaysAgo: 40 }), factOf({ id: 'b', endedDaysAgo: 5 })];

    expect(transcriptsLostOf({ meetings, facts, retentionDays: 90, now: NOW })).toBe(0);
    expect(transcriptsLostOf({ meetings, facts, retentionDays: 30, now: NOW })).toBe(1);
    expect(transcriptsLostOf({ meetings, facts, retentionDays: 1, now: NOW })).toBe(2);
  });
});
