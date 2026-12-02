import {
  brandId,
  type CalendarEvent,
  type CalendarSourceId,
  type Meeting,
  type MeetingId,
  type MeetingSpeakerId,
  type MeetingTranscriptLine,
  type ReminderEntry,
  type ReminderId,
  type WorkspaceId,
} from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { meetingChipsOf } from './meetingChipsOf';
import { meetingKeyOf } from './meetingKeyOf';
import { meetingMarkdownOf } from './meetingMarkdownOf';
import { meetingStateForEventOf } from './meetingStateForEventOf';
import { meetingStateOf } from './meetingStateOf';
import { offsetLabelOf, speakerLabelOf, speakerNamesOf, wordCountOf } from './transcriptOf';

const SOURCE = brandId<CalendarSourceId>({ value: 'src-northwind' });

const MEETING: Meeting = {
  id: brandId<MeetingId>({ value: 'mtg-sync' }),
  sourceId: SOURCE,
  eventUid: 'sync@northwind',
  occurrenceDate: 5000,
  titleSnapshot: 'Harborline weekly sync',
  startAt: 5000,
  endAt: 9000,
  createdAt: 1,
  updatedAt: 1,
};

const EVENT: CalendarEvent = {
  id: 'src-northwind:sync@northwind:5000',
  sourceId: SOURCE,
  calendarId: 'team',
  uid: 'sync@northwind',
  title: 'Harborline weekly sync',
  start: 5000,
  end: 9000,
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
};

const MIC_LINE: MeetingTranscriptLine = {
  id: 'a',
  channel: 'mic',
  startMs: 0,
  endMs: 2000,
  text: 'Is ledger-core ready',
  speakerKey: null,
};

const NAMED_LINE: MeetingTranscriptLine = {
  id: 'b',
  channel: 'call',
  startMs: 65_000,
  endMs: 70_000,
  text: '  Ship on Friday ',
  speakerKey: 's1',
};

const BLANK_LINE: MeetingTranscriptLine = {
  id: 'c',
  channel: 'call',
  startMs: 80_000,
  endMs: 81_000,
  text: '',
  speakerKey: null,
};

const LINES: ReadonlyArray<MeetingTranscriptLine> = [MIC_LINE, NAMED_LINE, BLANK_LINE];

const NOTE: ReminderEntry = {
  id: brandId<ReminderId>({ value: 'note-1' }),
  workspaceId: brandId<WorkspaceId>({ value: 'w1' }),
  kind: 'note',
  text: 'Ask Teo',
  body: '',
  trigger: 'none',
  dueAt: null,
  offsetMs: null,
  target: null,
  meetingId: MEETING.id,
  repoPath: null,
  snoozedUntil: null,
  doneAt: null,
  createdAt: 1,
};

describe('the meeting key', () => {
  it('is the source, the iCalUID and the occurrence start', () => {
    expect(meetingKeyOf({ event: EVENT })).toEqual({
      sourceId: SOURCE,
      eventUid: 'sync@northwind',
      occurrenceDate: 5000,
    });
  });

  it('finds the state of an event by its key and not by its title', () => {
    const state = meetingStateOf({ meeting: MEETING, noteCount: 1, fact: null, hasReport: false });

    expect(meetingStateForEventOf({ list: [state], event: EVENT })).toBe(state);
    expect(meetingStateForEventOf({ list: [state], event: { ...EVENT, start: 6000 } })).toBeNull();
    expect(meetingStateForEventOf({ list: null, event: EVENT })).toBeNull();
  });
});

describe('the meeting state and its chips', () => {
  it('counts notes and rounds the transcript up to a minute', () => {
    const state = meetingStateOf({
      meeting: MEETING,
      noteCount: 2,
      fact: {
        meetingId: MEETING.id,
        segmentCount: 3,
        spanMs: 61_000,
        isLive: false,
      },
      hasReport: true,
    });

    expect(state.transcriptMinutes).toBe(2);
    expect(meetingChipsOf({ state }).map((chip) => chip.key)).toEqual([
      'notes',
      'transcript',
      'report',
    ]);
    expect(meetingChipsOf({ state })[0]?.text).toBe('2 notes');
    expect(meetingChipsOf({ state })[1]?.text).toBe('Transcript 2 min');
  });

  it('shows the live chip in red while a capture runs', () => {
    const state = meetingStateOf({
      meeting: MEETING,
      noteCount: 0,
      fact: {
        meetingId: MEETING.id,
        segmentCount: 2,
        spanMs: 10_000,
        isLive: true,
      },
      hasReport: false,
    });

    expect(meetingChipsOf({ state })[0]).toMatchObject({ key: 'live', isLive: true });
  });
});

describe('the transcript helpers', () => {
  it('labels the microphone You and a named voice by its name', () => {
    const names = speakerNamesOf({
      speakers: [
        {
          id: brandId<MeetingSpeakerId>({ value: 'sp-1' }),
          meetingId: MEETING.id,
          speakerKey: 's1',
          name: 'Ada',
          createdAt: 1,
          updatedAt: 1,
        },
      ],
    });

    expect(speakerLabelOf({ line: MIC_LINE, names })).toBe('You');
    expect(speakerLabelOf({ line: NAMED_LINE, names })).toBe('Ada');
    expect(speakerLabelOf({ line: BLANK_LINE, names })).toBe('Call');
    expect(speakerLabelOf({ line: { ...NAMED_LINE, speakerKey: 'B' }, names: new Map() })).toBe(
      'Speaker B',
    );
  });

  it('calls a mic line You unless the voice was matched as the room', () => {
    const names = new Map<string, string>();

    expect(speakerLabelOf({ line: MIC_LINE, names })).toBe('You');
    expect(speakerLabelOf({ line: { ...MIC_LINE, speakerKey: 'room' }, names })).toBe('Room');
    expect(speakerLabelOf({ line: { ...MIC_LINE, speakerKey: 'A' }, names })).toBe('You');
  });

  it('never lets a name stand in for Room on the mic', () => {
    const names = new Map<string, string>([['room', 'Ada']]);

    expect(speakerLabelOf({ line: { ...MIC_LINE, speakerKey: 'room' }, names })).toBe('Room');
  });

  it('counts words once, ignoring blanks and padding', () => {
    expect(wordCountOf({ lines: LINES })).toBe(6);
  });

  it('writes an offset as minutes and seconds', () => {
    expect(offsetLabelOf({ ms: 65_000 })).toBe('01:05');
    expect(offsetLabelOf({ ms: -5 })).toBe('00:00');
  });

  it('copies a meeting as Markdown with its notes and its transcript', () => {
    const markdown = meetingMarkdownOf({
      meeting: MEETING,
      notes: [NOTE],
      lines: LINES.slice(0, 2),
      names: new Map(),
      report: null,
    });

    expect(markdown).toContain('# Harborline weekly sync');
    expect(markdown).toContain('## Notes\n\n- Ask Teo');
    expect(markdown).toContain('[00:00] You: Is ledger-core ready');
    expect(markdown).toContain('[01:05] Speaker s1:   Ship on Friday ');
    expect(markdown.endsWith('\n')).toBe(true);
  });

  it('copies Room as Room and adds the automatic note only for a labelled call line', () => {
    const markdown = meetingMarkdownOf({
      meeting: MEETING,
      notes: [],
      lines: [MIC_LINE, { ...MIC_LINE, id: 'room-line', speakerKey: 'room' }],
      names: new Map(),
      report: null,
    });

    expect(markdown).not.toContain('matched automatically');
    expect(markdown).toContain('] You: Is ledger-core ready');
    expect(markdown).toContain('] Room: Is ledger-core ready');
  });

  it('keeps the exact automatic note string of the call audio when a call line is labelled', () => {
    const markdown = meetingMarkdownOf({
      meeting: MEETING,
      notes: [],
      lines: [{ ...MIC_LINE, id: 'call-line', channel: 'call', speakerKey: 'A' }],
      names: new Map(),
      report: null,
    });

    expect(markdown).toContain(
      "_Speakers are matched automatically from the call audio and can be wrong. Voices aren't stored._",
    );
  });

  it('adds no automatic note when nothing was matched', () => {
    const markdown = meetingMarkdownOf({
      meeting: MEETING,
      notes: [],
      lines: [MIC_LINE],
      names: new Map(),
      report: null,
    });

    expect(markdown).not.toContain('matched automatically');
  });
});
