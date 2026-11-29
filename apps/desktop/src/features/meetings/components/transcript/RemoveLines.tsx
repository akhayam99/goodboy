import type { MeetingId, MeetingSpeaker, MeetingTranscriptLine } from '@goodboy/types';
import { SectionLabel } from '@goodboy/ui';
import { RemoveLinesRow } from './RemoveLinesRow';
import { removeLineTargetsOf } from './removeLineTargetsOf';

type Props = {
  readonly meetingId: MeetingId;
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly speakers: ReadonlyArray<MeetingSpeaker>;
  readonly isLive: boolean;
};

export const RemoveLines = ({ meetingId, lines, speakers, isLive }: Props) => {
  const targets = removeLineTargetsOf({ lines, speakers });
  if (isLive || targets.length === 0) {
    return null;
  }
  return (
    <section data-remove-lines-list="" className="flex min-w-0 flex-col gap-1">
      <SectionLabel label="Remove lines" headingLevel={3} />
      <ul className="flex min-w-0 flex-col gap-1">
        {targets.map((entry) => (
          <RemoveLinesRow key={entry.key} meetingId={meetingId} entry={entry} />
        ))}
      </ul>
    </section>
  );
};
