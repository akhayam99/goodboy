import type { MeetingId, MeetingTranscriptLine } from '@goodboy/types';
import { offsetLabelOf, speakerLabelOf } from '../../transcriptOf';
import { SpeakerName } from './SpeakerName';

type Props = {
  readonly meetingId: MeetingId;
  readonly line: MeetingTranscriptLine;
  readonly names: ReadonlyMap<string, string>;
  readonly invitees: ReadonlyArray<string>;
};

export const TranscriptLine = ({ meetingId, line, names, invitees }: Props) => (
  <li className="flex min-w-0 gap-default text-body">
    <span className="w-12 shrink-0 text-meta tabular-nums text-faint-foreground">
      {offsetLabelOf({ ms: line.startMs })}
    </span>
    <span className="flex min-w-0 flex-1 flex-col">
      {line.channel === 'call' && line.speakerKey !== null ? (
        <SpeakerName
          meetingId={meetingId}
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
);
