import { useEffect, useState } from 'react';
import type {
  MeetingId,
  MeetingReport,
  MeetingSpeaker,
  MeetingTranscriptLine,
} from '@goodboy/types';
import { useAppStore } from '../../../store';
import { PrepareReportActions } from './PrepareReportActions';
import { PrepareReportNote } from './PrepareReportNote';
import { usePrepareReport } from '../hooks/usePrepareReport';

type Props = {
  readonly meetingId: MeetingId;
  readonly isFilled: boolean;
};

type Input = {
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly speakers: ReadonlyArray<MeetingSpeaker>;
  readonly report: MeetingReport | null;
};

const NO_LINES: ReadonlyArray<MeetingTranscriptLine> = [];

export const EventPrepareReport = ({ meetingId, isFilled }: Props) => {
  const readMeetingReportInput = useAppStore((state) => state.readMeetingReportInput);
  const [input, setInput] = useState<Input | null>(null);
  const [version, setVersion] = useState(0);
  const report = usePrepareReport({
    meetingId,
    lines: input?.lines ?? NO_LINES,
    report: input?.report ?? null,
    onChange: () => setVersion((was) => was + 1),
  });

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
  }, [readMeetingReportInput, meetingId, version]);

  if (input === null || input.lines.length === 0) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        <PrepareReportActions report={report} isFilled={isFilled} />
      </div>
      <PrepareReportNote report={report} lines={input.lines} speakers={input.speakers} />
    </div>
  );
};
