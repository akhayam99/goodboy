import { describe, expect, it } from 'vitest';
import {
  brandId,
  type CalendarEvent,
  type CalendarSourceId,
  type Meeting,
  type MeetingId,
} from '@goodboy/types';
import { eventMarksOf } from './eventMarksOf';
import { meetingStateOf, type MeetingState } from './meetingStateOf';

const SOURCE = brandId<CalendarSourceId>({ value: 'src-northwind' });
const START = 1_700_000_000_000;

const eventOf = ({ uid, start }: { uid: string; start: number }): CalendarEvent => ({
  id: `${SOURCE}:${uid}:${start}`,
  sourceId: SOURCE,
  calendarId: 'team',
  uid,
  title: 'Harborline weekly sync',
  start,
  end: start + 3_600_000,
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
});

const stateOf = ({
  event,
  noteCount,
}: {
  event: CalendarEvent;
  noteCount: number;
}): MeetingState => {
  const meeting: Meeting = {
    id: brandId<MeetingId>({ value: `meeting-${event.uid}` }),
    sourceId: event.sourceId,
    eventUid: event.uid,
    occurrenceDate: event.start,
    titleSnapshot: event.title,
    startAt: event.start,
    endAt: event.end,
    canAskRead: false,
    keepUntil: null,
    createdAt: 1,
    updatedAt: 1,
  };
  return meetingStateOf({
    meeting,
    noteCount,
    fact: null,
    hasReport: false,
    retentionDays: 90,
    now: START,
  });
};

describe('eventMarksOf', () => {
  it('gives an event the marks of the meeting keyed by its source, uid and occurrence', () => {
    const synced = eventOf({ uid: 'sync@northwind', start: START });
    const moved = eventOf({ uid: 'sync@northwind', start: START + 86_400_000 });
    const list = [stateOf({ event: synced, noteCount: 2 })];

    const marked = eventMarksOf({ events: [synced, moved], list });

    expect(marked.get(synced.id)?.map((mark) => mark.kind)).toEqual(['notes']);
    expect(marked.has(moved.id)).toBe(false);
  });

  it('marks nothing before the meetings are loaded or when none holds anything', () => {
    const event = eventOf({ uid: 'sync@northwind', start: START });

    expect(eventMarksOf({ events: [event], list: null }).size).toBe(0);
    expect(eventMarksOf({ events: [event], list: [] }).size).toBe(0);
    expect(eventMarksOf({ events: [event], list: [stateOf({ event, noteCount: 0 })] }).size).toBe(
      0,
    );
  });
});
