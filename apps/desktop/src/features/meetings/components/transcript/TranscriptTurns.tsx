import type { MeetingId, MeetingTranscriptLine } from '@goodboy/types';
import { transcriptTurnsOf } from '../../transcriptTurnsOf';
import { TranscriptTurn } from './TranscriptTurn';

type Props = {
  readonly meetingId: MeetingId;
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly names: ReadonlyMap<string, string>;
  readonly invitees: ReadonlyArray<string>;
  readonly isTranscribing: boolean;
};

export const TranscriptTurns = ({ meetingId, lines, names, invitees, isTranscribing }: Props) => (
  <ul data-meeting-transcript="" className="flex min-w-0 flex-col gap-default">
    {transcriptTurnsOf({ lines, names }).map((turn) => (
      <TranscriptTurn
        key={turn.key}
        meetingId={meetingId}
        turn={turn}
        names={names}
        invitees={invitees}
        isTranscribing={isTranscribing}
      />
    ))}
  </ul>
);
