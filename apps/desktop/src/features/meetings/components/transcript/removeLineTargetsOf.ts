import type { MeetingSpeaker, MeetingTranscriptLine } from '@goodboy/types';
import type { LineTarget } from '../../report/reportCommands';
import { speakerNamesOf } from '../../transcriptOf';

export type RemoveLineTarget = Readonly<{
  key: string;
  name: string;
  lineCount: number;
  target: LineTarget;
}>;

type Params = {
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly speakers: ReadonlyArray<MeetingSpeaker>;
};

export const removeLineTargetsOf = ({
  lines,
  speakers,
}: Params): ReadonlyArray<RemoveLineTarget> => {
  const names = speakerNamesOf({ speakers });
  const mic = lines.filter((line) => line.channel === 'mic').length;
  const unlabelled = lines.filter(
    (line) => line.channel === 'call' && line.speakerKey === null,
  ).length;
  const keys: Array<string> = [];
  for (const line of lines) {
    if (line.channel === 'call' && line.speakerKey !== null && !keys.includes(line.speakerKey)) {
      keys.push(line.speakerKey);
    }
  }
  const targets: Array<RemoveLineTarget> = keys.map((speakerKey) => ({
    key: `speaker:${speakerKey}`,
    name: names.get(speakerKey) ?? 'Call',
    lineCount: lines.filter((line) => line.channel === 'call' && line.speakerKey === speakerKey)
      .length,
    target: { kind: 'speaker', speakerKey },
  }));
  if (unlabelled > 0) {
    targets.push({
      key: 'call',
      name: 'Call',
      lineCount: unlabelled,
      target: { kind: 'unlabelledCall' },
    });
  }
  if (mic > 0) {
    targets.push({ key: 'mic', name: 'You', lineCount: mic, target: { kind: 'mic' } });
  }
  return targets;
};
