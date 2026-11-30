import { listMeetingSpeakers, readMeetingTranscript } from '@goodboy/db/meetings';
import type { MeetingId, MeetingSpeaker, MeetingTranscriptLine } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';

type Params = {
  readonly meetingId: MeetingId;
};

type Input = Readonly<{
  lines: ReadonlyArray<MeetingTranscriptLine>;
  speakers: ReadonlyArray<MeetingSpeaker>;
}>;

export const readMeetingReportInput = () => {
  return async ({ meetingId }: Params): Promise<Input> => {
    const [lines, speakers] = await Promise.all([
      readMeetingTranscript({ db: tauriDatabase, meetingId }),
      listMeetingSpeakers({ db: tauriDatabase, meetingId }),
    ]);
    return { lines, speakers };
  };
};
