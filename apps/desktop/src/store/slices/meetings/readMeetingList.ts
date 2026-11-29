import {
  listMeetingIdsWithReport,
  listMeetingNoteCounts,
  listMeetingTextFacts,
  listMeetingsInRange,
} from '@goodboy/db/meetings';
import type { MeetingTextFact } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  holdsAnythingOf,
  meetingStateOf,
  type MeetingState,
} from '../../../features/meetings/meetingStateOf';

export type MeetingListRead = Readonly<{
  states: ReadonlyArray<MeetingState>;
  facts: ReadonlyArray<MeetingTextFact>;
}>;

type Params = {
  readonly retentionDays: number;
  readonly now: number;
};

export const readMeetingList = async ({ retentionDays, now }: Params): Promise<MeetingListRead> => {
  const db = tauriDatabase;
  const [stored, facts, counts, reportIds] = await Promise.all([
    listMeetingsInRange({ db, from: 0, to: Number.MAX_SAFE_INTEGER }),
    listMeetingTextFacts({ db }),
    listMeetingNoteCounts({ db }),
    listMeetingIdsWithReport({ db }),
  ]);
  const factOf = new Map(facts.map((fact) => [fact.meetingId, fact]));
  const countOf = new Map(counts.map((count) => [count.meetingId, count.noteCount]));
  const reported = new Set(reportIds);
  const states = stored
    .map((meeting) =>
      meetingStateOf({
        meeting,
        noteCount: countOf.get(meeting.id) ?? 0,
        fact: factOf.get(meeting.id) ?? null,
        hasReport: reported.has(meeting.id),
        retentionDays,
        now,
      }),
    )
    .filter((state) => holdsAnythingOf({ state }))
    .sort((left, right) => right.meeting.startAt - left.meeting.startAt);
  return { states, facts };
};
