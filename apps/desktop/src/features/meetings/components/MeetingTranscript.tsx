import { EmptyLine } from '@goodboy/ui';
import type { MeetingSpeaker, MeetingTranscriptLine } from '@goodboy/types';
import { offsetLabelOf, speakerLabelOf, speakerNamesOf } from '../transcriptOf';

type Props = {
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly speakers: ReadonlyArray<MeetingSpeaker>;
};

export const MeetingTranscript = ({ lines, speakers }: Props) => {
  if (lines.length === 0) {
    return <EmptyLine>No transcript for this meeting.</EmptyLine>;
  }
  const names = speakerNamesOf({ speakers });
  return (
    <ul data-meeting-transcript="" className="flex min-w-0 flex-col gap-2">
      {lines.map((line) => (
        <li key={line.id} className="flex min-w-0 gap-3 text-body">
          <span className="w-12 shrink-0 text-meta tabular-nums text-faint-foreground">
            {offsetLabelOf({ ms: line.startMs })}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-meta text-muted-foreground">
              {speakerLabelOf({ line, names })}
            </span>
            <span className="text-foreground">{line.text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
};
