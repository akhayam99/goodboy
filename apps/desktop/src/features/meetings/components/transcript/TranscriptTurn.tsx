import type { MeetingId } from '@goodboy/types';
import type { TranscriptTurn as Turn } from '../../transcriptTurnsOf';
import { SpeakerName } from './SpeakerName';
import { TranscriptLine } from './TranscriptLine';

type Props = {
  readonly meetingId: MeetingId;
  readonly turn: Turn;
  readonly names: ReadonlyMap<string, string>;
  readonly invitees: ReadonlyArray<string>;
  readonly isTranscribing: boolean;
};

export const TranscriptTurn = ({ meetingId, turn, names, invitees, isTranscribing }: Props) => (
  <li
    data-transcript-turn=""
    className="flex min-w-0 flex-col [contain-intrinsic-size:auto_96px] [content-visibility:auto]"
  >
    {turn.channel === 'call' && turn.speakerKey !== null ? (
      <SpeakerName
        meetingId={meetingId}
        speakerKey={turn.speakerKey}
        label={turn.label}
        previousName={names.get(turn.speakerKey) ?? null}
        invitees={invitees}
      />
    ) : (
      <span className="px-2 text-meta text-muted-foreground">{turn.label}</span>
    )}
    <ul className="flex min-w-0 flex-col">
      {turn.lines.map((line) => (
        <TranscriptLine
          key={line.id}
          meetingId={meetingId}
          line={line}
          runIds={turn.lines.map((entry) => entry.id)}
          isTranscribing={isTranscribing}
        />
      ))}
    </ul>
  </li>
);
