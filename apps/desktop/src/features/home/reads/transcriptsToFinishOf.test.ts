// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type Meeting, type MeetingId } from '@goodboy/types';
import type { MeetingState } from '../../meetings/meetingStateOf';
import { transcriptsToFinishOf } from './transcriptsToFinishOf';

const meetingOf = (id: string, startAt: number): Meeting => ({
  id: brandId<MeetingId>({ value: id }),
  sourceId: null,
  eventUid: `${id}@harborline.test`,
  occurrenceDate: startAt,
  titleSnapshot: `Meeting ${id}`,
  startAt,
  endAt: startAt + 1000,
  createdAt: startAt,
  updatedAt: startAt,
});

type StateParams = {
  readonly id: string;
  readonly startAt: number;
  readonly minutes: number | null;
  readonly hasReport?: boolean;
  readonly isTranscribing?: boolean;
};

const stateOf = ({
  id,
  startAt,
  minutes,
  hasReport = false,
  isTranscribing = false,
}: StateParams): MeetingState => ({
  meeting: meetingOf(id, startAt),
  noteCount: 0,
  transcriptMinutes: minutes,
  hasReport,
  isTranscribing,
  marks: [],
});

describe('transcriptsToFinishOf', () => {
  it('lists a transcript with no report and a failed capture, newest first', () => {
    const result = transcriptsToFinishOf({
      states: [
        stateOf({ id: 'standup', startAt: 100, minutes: 12 }),
        stateOf({ id: 'review', startAt: 300, minutes: null }),
        stateOf({ id: 'retro', startAt: 200, minutes: 30, hasReport: true }),
      ],
      failedIds: new Set([brandId<MeetingId>({ value: 'review' })]),
      limit: 3,
    });

    expect(result.total).toBe(2);
    expect(result.failedCount).toBe(1);
    expect(result.rows.map((row) => [row.meetingId, row.reason])).toEqual([
      ['review', 'failed'],
      ['standup', 'no-report'],
    ]);
  });

  it('leaves out a meeting still being transcribed and one that only holds notes', () => {
    const result = transcriptsToFinishOf({
      states: [
        stateOf({ id: 'live', startAt: 100, minutes: 5, isTranscribing: true }),
        stateOf({ id: 'notes', startAt: 200, minutes: null }),
      ],
      failedIds: new Set(),
      limit: 3,
    });

    expect(result).toEqual({ total: 0, failedCount: 0, rows: [] });
  });

  it('keeps a failed capture that still produced a transcript as a transcript to finish', () => {
    const result = transcriptsToFinishOf({
      states: [stateOf({ id: 'partial', startAt: 100, minutes: 8 })],
      failedIds: new Set([brandId<MeetingId>({ value: 'partial' })]),
      limit: 3,
    });

    expect(result.rows.map((row) => row.reason)).toEqual(['no-report']);
  });
});
