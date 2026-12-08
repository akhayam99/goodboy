import { EmptyLine } from '@goodboy/ui';
import type { Meeting, MeetingSpeaker, MeetingTranscriptLine } from '@goodboy/types';
import { offsetLabelOf, speakerLabelOf, speakerNamesOf } from '../transcriptOf';
import { SpeakerName } from './transcript/SpeakerName';
import { SPEAKER_COPY } from './transcript/speakerCopy';

type Props = {
  readonly meeting: Meeting;
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly speakers: ReadonlyArray<MeetingSpeaker>;
  readonly invitees: ReadonlyArray<string>;
};

export const MeetingTranscript = ({ meeting, lines, speakers, invitees }: Props) => {
  if (lines.length === 0) {
    return <EmptyLine>No transcript yet.</EmptyLine>;
  }
  const names = speakerNamesOf({ speakers });
  const isMatched = lines.some((line) => line.channel === 'call' && line.speakerKey !== null);
  return (
    <div className="flex min-w-0 flex-col gap-default">
      {isMatched ? (
        <p data-speakers-automatic="" className="text-meta text-muted-foreground">
          {SPEAKER_COPY.autoNote}
        </p>
      ) : null}
      <ul data-meeting-transcript="" className="flex min-w-0 flex-col gap-tight">
        {lines.map((line) => (
          <li key={line.id} className="flex min-w-0 gap-default text-body">
            <span className="w-12 shrink-0 text-meta tabular-nums text-faint-foreground">
              {offsetLabelOf({ ms: line.startMs })}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              {line.channel === 'call' && line.speakerKey !== null ? (
                <SpeakerName
                  meetingId={meeting.id}
                  speakerKey={line.speakerKey}
                  label={speakerLabelOf({ line, names })}
                  previousName={names.get(line.speakerKey) ?? null}
                  invitees={invitees}
                />
              ) : (
                <span className="px-2 text-meta text-muted-foreground">
                  {speakerLabelOf({ line, names })}
                </span>
              )}
              <span className="px-2 text-foreground">{line.text}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
