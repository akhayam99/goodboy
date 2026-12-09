import { brandId, type Meeting, type MeetingId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { MeetingState } from '../meetingStateOf';
import { mergeSuggestionOf } from './mergeSuggestionOf';
import { mergeTargetsOf } from './mergeTargetsOf';
import { SUGGEST_GAP_MS } from './rejoinLimits';

const MINUTE_MS = 60_000;

type StateParams = {
  readonly id: string;
  readonly family: string;
  readonly start: number;
  readonly end: number;
  readonly isLive?: boolean;
  readonly isHeard?: boolean;
};

const stateOf = ({ id, family, start, end, isLive, isHeard }: StateParams): MeetingState => {
  const meeting: Meeting = {
    id: brandId<MeetingId>({ value: id }),
    sourceId: null,
    eventUid: `adhoc:${family}:1:${start}`,
    occurrenceDate: start,
    titleSnapshot: `Call ${id}`,
    startAt: start,
    endAt: end,
    createdAt: 1,
    updatedAt: 1,
  };
  return {
    meeting,
    noteCount: 0,
    transcriptMinutes: isHeard === false ? null : 10,
    hasReport: false,
    isTranscribing: isLive === true,
    marks: [],
  };
};

const FIRST = stateOf({ id: 'first', family: 'discord', start: 0, end: 20 * MINUTE_MS });
const SECOND = stateOf({
  id: 'second',
  family: 'discord',
  start: 30 * MINUTE_MS,
  end: 50 * MINUTE_MS,
});

describe('mergeSuggestionOf', () => {
  it('points the newer call at the earlier one of the same app', () => {
    expect(mergeSuggestionOf({ meeting: SECOND.meeting, states: [FIRST, SECOND] })).toBe(
      FIRST.meeting,
    );
  });

  it('never points the earlier call at the newer one', () => {
    expect(mergeSuggestionOf({ meeting: FIRST.meeting, states: [FIRST, SECOND] })).toBeNull();
  });

  it('is quiet for another app, a long gap, a live call or a call with no words', () => {
    const slack = stateOf({ id: 'slack', family: 'slack', start: 0, end: 20 * MINUTE_MS });
    const far = stateOf({
      id: 'far',
      family: 'discord',
      start: 20 * MINUTE_MS + SUGGEST_GAP_MS + MINUTE_MS,
      end: 200 * MINUTE_MS,
    });
    const live = stateOf({
      id: 'live',
      family: 'discord',
      start: 30 * MINUTE_MS,
      end: 50 * MINUTE_MS,
      isLive: true,
    });
    const silent = stateOf({
      id: 'silent',
      family: 'discord',
      start: 30 * MINUTE_MS,
      end: 50 * MINUTE_MS,
      isHeard: false,
    });

    expect(mergeSuggestionOf({ meeting: SECOND.meeting, states: [slack, SECOND] })).toBeNull();
    expect(mergeSuggestionOf({ meeting: far.meeting, states: [FIRST, far] })).toBeNull();
    expect(mergeSuggestionOf({ meeting: live.meeting, states: [FIRST, live] })).toBeNull();
    expect(mergeSuggestionOf({ meeting: SECOND.meeting, states: [silent, SECOND] })).toBeNull();
  });
});

describe('mergeTargetsOf', () => {
  it('lists the other heard meetings, newest first, never itself or a live one', () => {
    const live = stateOf({
      id: 'live',
      family: 'slack',
      start: 60 * MINUTE_MS,
      end: 70 * MINUTE_MS,
      isLive: true,
    });
    const silent = stateOf({ id: 'silent', family: 'slack', start: 5, end: 6, isHeard: false });

    expect(
      mergeTargetsOf({ meeting: SECOND.meeting, states: [FIRST, SECOND, live, silent] }).map(
        (meeting) => meeting.id,
      ),
    ).toEqual([FIRST.meeting.id]);
  });
});
