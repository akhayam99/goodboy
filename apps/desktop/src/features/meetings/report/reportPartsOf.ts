import type { MeetingTranscriptLine } from '@goodboy/types';
import { reportWordsOf } from './reportWordsOf';

export const REPORT_WORDS_PER_CALL = 24_000;

type Params = {
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly maxWords?: number;
};

export const reportPartsOf = ({
  lines,
  maxWords = REPORT_WORDS_PER_CALL,
}: Params): ReadonlyArray<ReadonlyArray<MeetingTranscriptLine>> => {
  const ordered = [...lines].sort((left, right) => left.startMs - right.startMs);
  const parts: Array<Array<MeetingTranscriptLine>> = [];
  let current: Array<MeetingTranscriptLine> = [];
  let currentWords = 0;
  for (const line of ordered) {
    const words = reportWordsOf({ lines: [line] });
    if (current.length > 0 && currentWords + words > maxWords) {
      parts.push(current);
      current = [];
      currentWords = 0;
    }
    current.push(line);
    currentWords += words;
  }
  if (current.length > 0) {
    parts.push(current);
  }
  return parts;
};
