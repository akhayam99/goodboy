import type { MeetingTranscriptLine } from '@goodboy/types';
import { speakerLabelOf } from './transcriptOf';

type Params = {
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly names: ReadonlyMap<string, string>;
  readonly query: string;
};

export const transcriptFindOf = ({
  lines,
  names,
  query,
}: Params): ReadonlyArray<MeetingTranscriptLine> => {
  const needle = query.trim().toLowerCase();
  if (needle === '') {
    return lines;
  }
  return lines.filter(
    (line) =>
      line.text.toLowerCase().includes(needle) ||
      speakerLabelOf({ line, names }).toLowerCase().includes(needle),
  );
};
