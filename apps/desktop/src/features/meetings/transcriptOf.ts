import type { MeetingSpeaker, MeetingTranscriptLine } from '@goodboy/types';

const SELF_LABEL = 'You';
const CALL_LABEL = 'Call';
const ROOM_LABEL = 'Room';
const ROOM_SPEAKER_KEY = 'room';

type NamesParams = {
  readonly speakers: ReadonlyArray<MeetingSpeaker>;
};

export const speakerNamesOf = ({ speakers }: NamesParams): ReadonlyMap<string, string> =>
  new Map(speakers.map((speaker) => [speaker.speakerKey, speaker.name]));

type LabelParams = {
  readonly line: MeetingTranscriptLine;
  readonly names: ReadonlyMap<string, string>;
};

export const speakerLabelOf = ({ line, names }: LabelParams): string => {
  if (line.channel === 'mic') {
    return line.speakerKey === ROOM_SPEAKER_KEY ? ROOM_LABEL : SELF_LABEL;
  }
  if (line.speakerKey === null) {
    return CALL_LABEL;
  }
  return names.get(line.speakerKey) ?? `Speaker ${line.speakerKey}`;
};

type LinesParams = {
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
};

export const wordCountOf = ({ lines }: LinesParams): number =>
  lines.reduce((total, line) => {
    const words = line.text.trim();
    return words === '' ? total : total + words.split(/\s+/).length;
  }, 0);

type ClockParams = {
  readonly ms: number;
};

export const offsetLabelOf = ({ ms }: ClockParams): string => {
  const totalSeconds = Math.max(0, Math.floor(ms / 1_000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};
