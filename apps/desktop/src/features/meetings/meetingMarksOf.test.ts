import { describe, expect, it } from 'vitest';
import { MEETING_MARKS_MAX, meetingMarksOf } from './meetingMarksOf';

const NONE = { hasNotes: false, hasTranscript: false, hasReport: false, isTranscribing: false };

describe('meetingMarksOf', () => {
  it('draws nothing for a meeting with nothing on it', () => {
    expect(meetingMarksOf(NONE)).toEqual([]);
  });

  it('keeps one fixed order whatever the facts say', () => {
    const marks = meetingMarksOf({ ...NONE, hasReport: true, hasNotes: true, hasTranscript: true });

    expect(marks.map((mark) => mark.kind)).toEqual(['notes', 'transcript', 'report']);
  });

  it('shows the live mark first and never more than three marks', () => {
    const marks = meetingMarksOf({
      hasNotes: true,
      hasTranscript: true,
      hasReport: true,
      isTranscribing: true,
    });

    expect(marks).toHaveLength(MEETING_MARKS_MAX);
    expect(marks.map((mark) => mark.kind)).toEqual(['live', 'notes', 'transcript']);
  });

  it('colours only the live mark and names every mark for a tooltip', () => {
    const marks = meetingMarksOf({ ...NONE, isTranscribing: true, hasNotes: true });

    expect(marks.map((mark) => mark.isLive)).toEqual([true, false]);
    expect(marks.map((mark) => mark.label)).toEqual(['Transcribing now', 'Notes']);
  });
});
