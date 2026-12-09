import { brandId, type Meeting, type MeetingId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { REJOIN_GAP_MS } from './rejoinLimits';
import { rejoinMeetingOf } from './rejoinMeetingOf';

const NOW = 10_000_000;

type CallParams = {
  readonly id: string;
  readonly family: string;
  readonly endAt: number;
};

const callOf = ({ id, family, endAt }: CallParams): Meeting => ({
  id: brandId<MeetingId>({ value: id }),
  sourceId: null,
  eventUid: `adhoc:${family}:1:${endAt}`,
  occurrenceDate: endAt,
  titleSnapshot: 'Discord call',
  startAt: endAt - 600_000,
  endAt,
  createdAt: 1,
  updatedAt: 1,
});

describe('rejoinMeetingOf', () => {
  it('picks the latest call of the same app that ended a moment ago', () => {
    const older = callOf({ id: 'm-1', family: 'discord', endAt: NOW - 4 * 60_000 });
    const latest = callOf({ id: 'm-2', family: 'discord', endAt: NOW - 60_000 });

    expect(
      rejoinMeetingOf({ family: 'discord', now: NOW, recent: [older, latest], liveIds: [] }),
    ).toBe(latest);
  });

  it('ignores another app, a long gap and a call that has not ended yet', () => {
    const recent = [
      callOf({ id: 'm-slack', family: 'slack', endAt: NOW - 60_000 }),
      callOf({ id: 'm-old', family: 'discord', endAt: NOW - REJOIN_GAP_MS - 1 }),
      callOf({ id: 'm-ahead', family: 'discord', endAt: NOW + 1 }),
    ];

    expect(rejoinMeetingOf({ family: 'discord', now: NOW, recent, liveIds: [] })).toBeNull();
  });

  it('never continues a call that is still recording', () => {
    const live = callOf({ id: 'm-live', family: 'discord', endAt: NOW - 60_000 });

    expect(
      rejoinMeetingOf({ family: 'discord', now: NOW, recent: [live], liveIds: [live.id] }),
    ).toBeNull();
  });
});
