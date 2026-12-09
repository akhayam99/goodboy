import { brandId, type Meeting, type MeetingId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { MeetingState } from '../meetings/meetingStateOf';
import { adhocEventOf, adhocMeetingIdOf } from './adhocEventOf';
import { calendarWeekOf } from './calendarWeekOf';

const DAY = new Date(2026, 11, 10).getTime();
const AT = (hour: number, minute: number): number => DAY + (hour * 60 + minute) * 60_000;
const DAY_END = DAY + 24 * 60 * 60_000;

const stateOf = (overrides: Partial<MeetingState>, meeting?: Partial<Meeting>): MeetingState => ({
  meeting: {
    id: brandId<MeetingId>({ value: 'm-1' }),
    sourceId: null,
    eventUid: 'adhoc:discord:1:1',
    occurrenceDate: AT(9, 5),
    titleSnapshot: 'Discord call, 09:05',
    startAt: AT(9, 5),
    endAt: AT(9, 41),
    createdAt: 1,
    updatedAt: 1,
    ...meeting,
  },
  noteCount: 0,
  transcriptMinutes: 36,
  hasReport: false,
  isTranscribing: false,
  marks: [],
  ...overrides,
});

describe('adhocEventOf', () => {
  it('draws a heard call at its real time with the app name and no clock in the title', () => {
    const block = adhocEventOf({
      state: stateOf({}),
      dayStart: DAY,
      dayEnd: DAY_END,
      now: AT(12, 0),
    });

    expect(block?.title).toBe('Discord call');
    expect(block?.startMinute).toBe(9 * 60 + 5);
    expect(block?.endMinute).toBe(9 * 60 + 41);
    expect(block?.isListened).toBe(true);
    expect(block?.key).toBe('meeting:m-1');
  });

  it('grows a live call up to now and says Live instead of a time', () => {
    const block = adhocEventOf({
      state: stateOf({ isTranscribing: true }),
      dayStart: DAY,
      dayEnd: DAY_END,
      now: AT(9, 50),
    });

    expect(block?.endMinute).toBe(9 * 60 + 50);
    expect(block?.timeLabel).toBe('Live');
    expect(block?.phase).toBe('live');
  });

  it('draws nothing for a call with no transcript, a calendar event row or another day', () => {
    const params = { dayStart: DAY, dayEnd: DAY_END, now: AT(12, 0) };

    expect(adhocEventOf({ ...params, state: stateOf({ transcriptMinutes: null }) })).toBeNull();
    expect(
      adhocEventOf({ ...params, state: stateOf({}, { eventUid: 'standup', sourceId: null }) }),
    ).toBeNull();
    expect(
      adhocEventOf({
        ...params,
        state: stateOf(
          {},
          { startAt: AT(9, 5) - 3 * 86_400_000, endAt: AT(9, 41) - 3 * 86_400_000 },
        ),
      }),
    ).toBeNull();
  });

  it('puts the call on the week next to the synced events and names its id back', () => {
    const week = calendarWeekOf({
      events: [],
      roles: [],
      adhoc: [stateOf({})],
      now: AT(12, 0),
      shown: DAY,
      days: 1,
    });

    expect(week.days[0]?.blocks.map((block) => block.key)).toEqual(['meeting:m-1']);
    expect(week.isEmpty).toBe(false);
    expect(adhocMeetingIdOf({ key: 'meeting:m-1' })).toBe('m-1');
    expect(adhocMeetingIdOf({ key: 'evt-1' })).toBeNull();
  });
});
