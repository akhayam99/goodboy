import { EmptyLine } from '@goodboy/ui';
import type {
  Meeting,
  MeetingCaptureSpan,
  MeetingSpeaker,
  MeetingTranscriptLine,
} from '@goodboy/types';
import { speakerNamesOf } from '../../transcriptOf';
import { transcriptRunsOf } from '../../transcriptRunsOf';
import { SPEAKER_COPY } from '../transcript/speakerCopy';
import { TranscriptLine } from '../transcript/TranscriptLine';
import { TranscriptRunHead } from '../transcript/TranscriptRunHead';

type Props = {
  readonly meeting: Meeting;
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly speakers: ReadonlyArray<MeetingSpeaker>;
  readonly captures: ReadonlyArray<MeetingCaptureSpan>;
  readonly invitees: ReadonlyArray<string>;
};

export const MeetingTranscript = ({ meeting, lines, speakers, captures, invitees }: Props) => {
  if (lines.length === 0) {
    return <EmptyLine>No transcript yet.</EmptyLine>;
  }
  const names = speakerNamesOf({ speakers });
  const isMatched = lines.some((line) => line.channel === 'call' && line.speakerKey !== null);
  const runs = transcriptRunsOf({ captures, lines });
  const isJoined = runs.length > 1;
  return (
    <div className="flex min-w-0 flex-col gap-default">
      {isMatched ? (
        <p data-speakers-automatic="" className="text-meta text-muted-foreground">
          {SPEAKER_COPY.autoNote}
        </p>
      ) : null}
      {isJoined ? (
        runs.map((run) => (
          <section key={run.startedAt} className="flex min-w-0 flex-col gap-default">
            <TranscriptRunHead run={run} />
            <ul data-meeting-transcript="" className="flex min-w-0 flex-col gap-tight">
              {run.lines.map((line) => (
                <TranscriptLine
                  key={line.id}
                  meetingId={meeting.id}
                  line={line}
                  names={names}
                  invitees={invitees}
                />
              ))}
            </ul>
          </section>
        ))
      ) : (
        <ul data-meeting-transcript="" className="flex min-w-0 flex-col gap-tight">
          {lines.map((line) => (
            <TranscriptLine
              key={line.id}
              meetingId={meeting.id}
              line={line}
              names={names}
              invitees={invitees}
            />
          ))}
        </ul>
      )}
    </div>
  );
};
