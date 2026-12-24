import { useState } from 'react';
import { EmptyLine } from '@goodboy/ui';
import type {
  Meeting,
  MeetingCaptureSpan,
  MeetingSpeaker,
  MeetingTranscriptLine,
} from '@goodboy/types';
import { speakerNamesOf } from '../../transcriptOf';
import { transcriptFindOf } from '../../transcriptFindOf';
import { transcriptRunsOf } from '../../transcriptRunsOf';
import { SPEAKER_COPY } from '../transcript/speakerCopy';
import { TranscriptRunHead } from '../transcript/TranscriptRunHead';
import { TranscriptTurns } from '../transcript/TranscriptTurns';
import { TranscriptFind } from '../TranscriptFind';

type Props = {
  readonly meeting: Meeting;
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly speakers: ReadonlyArray<MeetingSpeaker>;
  readonly captures: ReadonlyArray<MeetingCaptureSpan>;
  readonly invitees: ReadonlyArray<string>;
  readonly isTranscribing: boolean;
};

export const MeetingTranscript = ({
  meeting,
  lines,
  speakers,
  captures,
  invitees,
  isTranscribing,
}: Props) => {
  const [query, setQuery] = useState('');
  if (lines.length === 0) {
    return <EmptyLine>No transcript yet.</EmptyLine>;
  }
  const names = speakerNamesOf({ speakers });
  const isMatched = lines.some((line) => line.channel === 'call' && line.speakerKey !== null);
  const isFinding = query.trim() !== '';
  const found = transcriptFindOf({ lines, names, query });
  const runs = transcriptRunsOf({ captures, lines: found }).filter(
    (run) => !isFinding || run.lines.length > 0,
  );
  const isJoined = transcriptRunsOf({ captures, lines }).length > 1;
  return (
    <div className="flex min-w-0 flex-col gap-default">
      <TranscriptFind query={query} onChange={setQuery} />
      {isMatched ? (
        <p data-speakers-automatic="" className="text-meta text-muted-foreground">
          {SPEAKER_COPY.autoNote}
        </p>
      ) : null}
      {isFinding && found.length === 0 ? (
        <EmptyLine>{`No line says "${query.trim()}".`}</EmptyLine>
      ) : null}
      {isJoined
        ? runs.map((run) => (
            <section key={run.startedAt} className="flex min-w-0 flex-col gap-default">
              <TranscriptRunHead run={run} />
              <TranscriptTurns
                meetingId={meeting.id}
                lines={run.lines}
                names={names}
                invitees={invitees}
                isTranscribing={isTranscribing}
              />
            </section>
          ))
        : null}
      {!isJoined && found.length > 0 ? (
        <TranscriptTurns
          meetingId={meeting.id}
          lines={found}
          names={names}
          invitees={invitees}
          isTranscribing={isTranscribing}
        />
      ) : null}
    </div>
  );
};
