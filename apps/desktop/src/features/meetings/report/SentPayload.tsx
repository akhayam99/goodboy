import { ScrollFade } from '@goodboy/ui';
import type { MeetingSpeaker, MeetingTranscriptLine } from '@goodboy/types';
import { speakerNamesOf } from '../transcriptOf';
import { REPORT_COPY } from './reportCopy';
import { reportPayloadOf } from './reportPayloadOf';

type Props = {
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly speakers: ReadonlyArray<MeetingSpeaker>;
};

export const SentPayload = ({ lines, speakers }: Props) => (
  <ScrollFade className="max-h-64" viewportClassName="min-w-0">
    <pre
      aria-label={REPORT_COPY.sentLabel}
      className="min-w-0 whitespace-pre-wrap text-meta text-foreground"
    >
      {reportPayloadOf({ lines, names: speakerNamesOf({ speakers }) })}
    </pre>
  </ScrollFade>
);
