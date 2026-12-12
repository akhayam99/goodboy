import type { MeetingTranscriptLine } from '@goodboy/types';
import { speakerLabelOf } from './transcriptOf';

export type TranscriptTurn = Readonly<{
  key: string;
  label: string;
  channel: MeetingTranscriptLine['channel'];
  speakerKey: string | null;
  lines: ReadonlyArray<MeetingTranscriptLine>;
}>;

type Params = {
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly names: ReadonlyMap<string, string>;
};

export const transcriptTurnsOf = ({ lines, names }: Params): ReadonlyArray<TranscriptTurn> => {
  const turns: Array<TranscriptTurn> = [];
  for (const line of lines) {
    const last = turns[turns.length - 1];
    if (
      last !== undefined &&
      last.channel === line.channel &&
      last.speakerKey === line.speakerKey
    ) {
      turns[turns.length - 1] = { ...last, lines: [...last.lines, line] };
      continue;
    }
    turns.push({
      key: line.id,
      label: speakerLabelOf({ line, names }),
      channel: line.channel,
      speakerKey: line.speakerKey,
      lines: [line],
    });
  }
  return turns;
};
