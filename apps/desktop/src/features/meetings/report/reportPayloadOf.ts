import type { MeetingTranscriptLine } from '@goodboy/types';
import { offsetLabelOf, speakerLabelOf } from '../transcriptOf';

type Params = {
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly names: ReadonlyMap<string, string>;
};

export const reportPayloadOf = ({ lines, names }: Params): string =>
  lines
    .filter((line) => line.text.trim() !== '')
    .map(
      (line) =>
        `[${offsetLabelOf({ ms: line.startMs })}] ${speakerLabelOf({ line, names })}: ${line.text.trim()}`,
    )
    .join('\n');
