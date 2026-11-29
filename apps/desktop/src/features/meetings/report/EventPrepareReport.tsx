import { useEffect, useState } from 'react';
import type { MeetingId, MeetingSpeaker, MeetingTranscriptLine } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { PrepareReportBlock } from './PrepareReportBlock';

type Props = {
  readonly meetingId: MeetingId;
};

type Input = {
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly speakers: ReadonlyArray<MeetingSpeaker>;
};

export const EventPrepareReport = ({ meetingId }: Props) => {
  const readMeetingReportInput = useAppStore((state) => state.readMeetingReportInput);
  const [input, setInput] = useState<Input | null>(null);

  useEffect(() => {
    let isCurrent = true;
    void readMeetingReportInput({ meetingId })
      .then((read) => {
        if (isCurrent) {
          setInput(read);
        }
      })
      .catch(() => {
        if (isCurrent) {
          setInput(null);
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [readMeetingReportInput, meetingId]);

  if (input === null || input.lines.length === 0) {
    return null;
  }
  return <PrepareReportBlock meetingId={meetingId} lines={input.lines} speakers={input.speakers} />;
};
